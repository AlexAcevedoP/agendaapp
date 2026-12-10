"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CheckCircle, XCircle, Download, BadgeCheck, ReceiptText, Trash2, Undo2, ExternalLink, Plus, ArrowRight, Link2, Pencil } from "lucide-react";

// Lo de dotación se carga solo cuando hace falta: la vista pública de la cuenta no lo usa.
const NotaDotacionCuenta = React.lazy(() => import("./dotacion/components/NotaDotacionCuenta"));

/** Guarda con la sesión del panel, para que quede quién aprobó o cambió lo retenido. */
async function fetchConSesion(input: string, init: RequestInit): Promise<Response> {
  const { fetchPanel } = await import("@/lib/fetch-panel");
  return fetchPanel(input, init);
}

function formatCOP(v: any) {
  const n = Number(v) || 0;
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
}

function cap(s: string) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function formatDate(str: string) {
  if (!str) return "";
  let dateStr = str.replace(/ /g, "T");
  if (!/Z|[+-]\d{2}:\d{2}/.test(dateStr)) {
    dateStr += "-05:00";
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return str;
  const parts = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatToParts(d);
  const get = (type: string) => parts.find(p => p.type === type)?.value || "";
  const weekday = cap(get("weekday"));
  const day = get("day");
  const month = cap(get("month"));
  const year = get("year");
  const dateInBogota = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
  return `${weekday}, ${day} de ${month} del ${year} - ${dateInBogota}`;
}

export default function CuentaCobroTemplate(props: {
  id: string;
  createdByName: string;
  dateCreated: string;
  c_total: any;
  c_id_alegra?: string | number | null;
  c_documento?: string | number | null;
  c_direccion?: string | null;
  c_email?: string | null;
  c_observations?: string | null;
  c_signature?: string | null;
  c_bank_name?: string | null;
  c_account_type?: string | null;
  c_account_number?: string | null;
  c_cc?: string | number | null;
  services?: Array<any> | null;
  c_extra_hour?: number | string | null;
  c_adjust?: number | string | null;
  c_withhold?: number | string | null;
  c_devolver?: number | string | null;
  c_cc_status?: 0 | 1 | boolean | string | null;
  c_pay_status?: 0 | 1 | boolean | string | null;
  c_link_alegra?: string | null;
  actionMode?: 'full' | 'approval' | 'payments' | 'readonly';
  onStatusChange?: (p: { approved: boolean; paid: boolean }) => void;
}) {
  const router = useRouter();
  const fechaHumana = formatDate(props.dateCreated);
  const [servicesState, setServicesState] = React.useState<Array<any>>(Array.isArray(props.services) ? props.services : []);
  const [baseTotal, setBaseTotal] = React.useState<number>(Number(props.c_total ?? 0));
  React.useEffect(() => {
    setServicesState(Array.isArray(props.services) ? props.services : []);
    setBaseTotal(Number(props.c_total ?? 0));
    setApproved(asBool(props.c_cc_status));
    setPaid(asBool(props.c_pay_status));
    setDevolverDisplay(props.c_devolver != null && props.c_devolver !== '' ? formatCOP(props.c_devolver) : "—");
    setDevolverStr(props.c_devolver != null ? String(props.c_devolver) : "");
  }, [props.services, props.c_total, props.c_cc_status, props.c_pay_status, props.c_devolver]);
  const total = formatCOP(baseTotal);
  const asBool = (v: any) => {
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v === 1;
    if (typeof v === 'string') return v.toLowerCase() === 'true' || v === '1' || v.toLowerCase() === 'si' || v.toLowerCase() === 'sí';
    return false;
  };
  const [approved, setApproved] = React.useState<boolean>(asBool(props.c_cc_status));
  const [paid, setPaid] = React.useState<boolean>(asBool(props.c_pay_status));
  const [linkAlegra, setLinkAlegra] = React.useState<string | null>(props.c_link_alegra ?? null);
  React.useEffect(() => { setLinkAlegra(props.c_link_alegra ?? null); }, [props.c_link_alegra]);
  const actionMode = props.actionMode || 'full';
  const readOnly = actionMode === 'readonly';
  const canApprove = !readOnly && actionMode !== 'payments';
  const canPay = !readOnly && actionMode !== 'approval';
  const [paidWarning, setPaidWarning] = useState<boolean>(false);
  const showPaidLockMessage = () => {
    setPaidWarning(true);
  };
  const blockIfPaid = (fn?: () => void) => {
    if (paid) {
      showPaidLockMessage();
      return;
    }
    if (fn) fn();
  };
  const toNumberSafe = (v: any) => {
    if (v === null || v === undefined) return 0;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v === 'string') {
      const digits = v.replace(/[^0-9\-\.]/g, '');
      if (!digits) return 0;
      const n = Number(digits);
      return Number.isFinite(n) ? n : 0;
    }
    return 0;
  };

  async function handlePrintFit() {
    try {
      if (editingId != null) {
        await saveServiceEdit();
      }

      const prevTitle = document.title;
      const safeName = `${String(props.id || '').trim()} - ${String(props.createdByName || '').trim()}`
        .replace(/\s+/g, ' ')
        .replace(/[\\/:*?"<>|]/g, '-');
      document.title = safeName;
      setTimeout(() => {
        window.print();
        setTimeout(() => {
          document.title = prevTitle;
        }, 300);
      }, 50);
    } catch {
      window.print();
    }
  }

  const [linkCopiado, setLinkCopiado] = React.useState(false);
  async function copiarLinkPublico() {
    const url = `${window.location.origin}/cc/${encodeURIComponent(props.id)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copia el link público:", url);
      return;
    }
    setLinkCopiado(true);
    setTimeout(() => setLinkCopiado(false), 2000);
  }

  const [editingId, setEditingId] = React.useState<string | number | null>(null);
  const [editServiceValue, setEditServiceValue] = React.useState<string>("");
  const [editExtraHours, setEditExtraHours] = React.useState<string>("");
  const [editOtros, setEditOtros] = React.useState<string>("");
  const toNumber = (v: any) => {
    if (v === null || v === undefined) return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const digits = String(v).replace(/[^0-9\-.]/g, '');
    if (!digits) return null;
    const n = Number(digits);
    return Number.isFinite(n) ? n : null;
  };
  function startEdit(s: any) {
    if (readOnly) return;
    if (paid) {
      showPaidLockMessage();
      return;
    }
    const id = s.id ?? "";
    if (editingId != null && String(editingId) === String(id)) return;

    if (editingId != null && String(editingId) !== String(id)) {
      saveServiceEdit().then(() => {
        setEditingId(id);
        setEditServiceValue(s.c_service_value != null ? String(s.c_service_value) : "");
        setEditExtraHours(s.c_extra_hours != null ? String(s.c_extra_hours) : "");
        setEditOtros(s.c_descripcion_servicio != null ? String(s.c_descripcion_servicio) : "");
      });
      return;
    }

    setEditingId(id);
    setEditServiceValue(s.c_service_value != null ? String(s.c_service_value) : "");
    setEditExtraHours(s.c_extra_hours != null ? String(s.c_extra_hours) : "");
    setEditOtros(s.c_descripcion_servicio != null ? String(s.c_descripcion_servicio) : "");
  }
  function cancelEdit() {
    setEditingId(null);
    setEditServiceValue("");
    setEditExtraHours("");
    setEditOtros("");
  }
  async function saveServiceEdit() {
    if (paid) {
      showPaidLockMessage();
      cancelEdit();
      return;
    }
    if (editingId == null) return;
    try {
      setRowSaving(true);
      setRowMsg("Guardando...");
      await fetch(`/api/cuentas-cobro/services/${encodeURIComponent(String(editingId))}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          c_service_value: editServiceValue,
          c_extra_hours: editExtraHours,
          c_descripcion_servicio: editOtros,
        })
      });
      const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: 'no-store' });
      if (r.ok) {
        const data = await r.json();
        if (Array.isArray(data?.services)) setServicesState(data.services);
        setBaseTotal(Number(data?.c_total ?? 0));
      }
      setRowMsg("Guardado");
      setTimeout(() => setRowMsg(""), 1500);
      cancelEdit();
    } finally {
      setRowSaving(false);
    }
  }

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addingService, setAddingService] = useState(false);
  const [availableServices, setAvailableServices] = useState<any[]>([]);
  const [availableLoading, setAvailableLoading] = useState(false);
  const [availableSearch, setAvailableSearch] = useState("");
  const [selectedTemporals, setSelectedTemporals] = useState<Set<string>>(new Set());

  async function openAddModal() {
    if (paid) { showPaidLockMessage(); return; }
    if (editingId != null) await saveServiceEdit();
    setAddModalOpen(true);
    setSelectedTemporals(new Set());
    setAvailableSearch("");
    fetchAvailable("");
  }

  async function fetchAvailable(q: string) {
    if (!props.c_id_alegra) return;
    setAvailableLoading(true);
    try {
      const params = new URLSearchParams({
        c_id_alegra: String(props.c_id_alegra),
        cuenta_id: props.id,
      });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/cuentas-cobro/services/available?${params}`);
      if (res.ok) {
        const data = await res.json();
        setAvailableServices(Array.isArray(data.items) ? data.items : []);
      }
    } catch { }
    setAvailableLoading(false);
  }

  function toggleTemporal(id: string) {
    setSelectedTemporals(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function addSelectedServices() {
    if (selectedTemporals.size === 0) return;
    setAddingService(true);
    try {
      const toAdd = availableServices.filter(s => selectedTemporals.has(s.temporal_id));
      for (const s of toAdd) {
        await fetch('/api/cuentas-cobro/services', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            c_fk: props.id,
            c_cot_number: s.c_cot_number || null,
            c_nombre_ph_empresa: s.c_nombre_ph_empresa || null,
            c_funcion: s.c_funcion || null,
            c_fecha: s.c_fecha || null,
          }),
        });
      }
      const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: 'no-store' });
      if (r.ok) {
        const data = await r.json();
        if (Array.isArray(data?.services)) setServicesState(data.services);
        setBaseTotal(Number(data?.c_total ?? 0));
      }
      setAddModalOpen(false);
    } catch (error) {
      console.error("Error adding services:", error);
    } finally {
      setAddingService(false);
    }
  }

  React.useEffect(() => {
    if (!addModalOpen) return;
    const t = setTimeout(() => fetchAvailable(availableSearch), 300);
    return () => clearTimeout(t);
  }, [availableSearch, addModalOpen]);

  React.useEffect(() => {
    if (addModalOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
    return () => { document.body.style.overflow = ''; };
  }, [addModalOpen]);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<string | number | null>(null);

  React.useEffect(() => {
    if (deleteModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [deleteModalOpen]);

  function handleDeleteService(serviceId: string | number) {
    if (paid) {
      showPaidLockMessage();
      return;
    }
    setServiceToDelete(serviceId);
    setDeleteModalOpen(true);
  }

  async function confirmDeleteService() {
    if (!serviceToDelete) return;

    try {
      setRowSaving(true);
      const res = await fetch(`/api/cuentas-cobro/services/${encodeURIComponent(String(serviceToDelete))}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: 'no-store' });
        if (r.ok) {
          const data = await r.json();
          if (Array.isArray(data?.services)) setServicesState(data.services);
          setBaseTotal(Number(data?.c_total ?? 0));
        }
        setDeleteModalOpen(false);
        setServiceToDelete(null);
      } else {
        alert("Error al eliminar el servicio");
      }
    } catch (error) {
      console.error("Error deleting service:", error);
      alert("Error al eliminar el servicio");
    } finally {
      setRowSaving(false);
    }
  }

  const [editingCobro, setEditingCobro] = useState(false);
  const [extraHourStr, setExtraHourStr] = useState<string>(props.c_extra_hour != null ? String(props.c_extra_hour) : "");
  const [adjustStr, setAdjustStr] = useState<string>(props.c_adjust != null ? String(props.c_adjust) : "");
  const [withholdStr, setWithholdStr] = useState<string>(props.c_withhold != null ? String(props.c_withhold) : "");
  const [devolverStr, setDevolverStr] = useState<string>(props.c_devolver != null ? String(props.c_devolver) : "");
  const [cobroSaving, setCobroSaving] = useState(false);
  const [cobroRefreshing, setCobroRefreshing] = useState(false);
  const [cobroMsg, setCobroMsg] = useState<string>("");
  const [extraHourDisplay, setExtraHourDisplay] = useState<string>(props.c_extra_hour != null && props.c_extra_hour !== '' ? formatCOP(props.c_extra_hour) : "—");
  const [adjustDisplay, setAdjustDisplay] = useState<string>(props.c_adjust != null && props.c_adjust !== '' ? formatCOP(props.c_adjust) : "—");
  const [withholdDisplay, setWithholdDisplay] = useState<string>(props.c_withhold != null && props.c_withhold !== '' ? `-${formatCOP(props.c_withhold).replace(/^-/, "")}` : "—");
  const [devolverDisplay, setDevolverDisplay] = useState<string>(props.c_devolver != null && props.c_devolver !== '' ? formatCOP(props.c_devolver) : "—");

  // Dotación del prestador: al aprobar, lo que esté en «Retener / Descontar» se le abona
  // (src/lib/dotacion-cuentas.ts). Cada guardado vuelve a consultar cómo quedó.
  const [dotacionVersion, setDotacionVersion] = useState(0);
  const [dotacionAviso, setDotacionAviso] = useState<string | null>(null);
  const alGuardarCuenta = async (res: Response) => {
    try {
      const json = await res.clone().json();
      setDotacionAviso(typeof json?.dotacion?.error === "string" ? json.dotacion.error : null);
    } catch {}
    setDotacionVersion((v) => v + 1);
  };

  const previewBaseTotal: number = React.useMemo(() => {
    if (editingId == null) return baseTotal;
    const row = servicesState.find((r: any) => String(r.id) === String(editingId));
    if (!row) return baseTotal;
    const current = toNumberSafe(row.c_service_value) + toNumberSafe(row.c_descripcion_servicio);
    const edited = toNumberSafe(editServiceValue) + toNumberSafe(editOtros);
    return baseTotal - current + edited;
  }, [editingId, servicesState, baseTotal, editServiceValue, editOtros]);

  const totalHorasExtras = React.useMemo(() => {
    return servicesState.reduce((sum, s) => {
      return sum + toNumberSafe(s.c_extra_hours);
    }, 0);
  }, [servicesState]);

  const totalOtros = React.useMemo(() => {
    return servicesState.reduce((sum, s) => {
      return sum + toNumberSafe(s.c_descripcion_servicio);
    }, 0);
  }, [servicesState]);

  React.useEffect(() => {
    if (!readOnly && !paid && totalOtros !== toNumberSafe(props.c_adjust)) {
      fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ c_adjust: totalOtros })
      }).then(() => {
        fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: "no-store" })
          .then(r => r.json())
          .then(data => {
            if (data.c_adjust != null) {
              setAdjustStr(String(data.c_adjust));
              setAdjustDisplay(formatCOP(data.c_adjust));
            }
          });
      });
    }
  }, [readOnly, totalOtros, paid, props.id, props.c_adjust]);

  const baseTotalNum = previewBaseTotal;
  const valorHoraExtra = toNumberSafe(extraHourStr || props.c_extra_hour);
  const extraNum = totalHorasExtras * valorHoraExtra;
  const adjustNum = totalOtros;
  const withholdNum = toNumberSafe(withholdStr || props.c_withhold);
  const devolverNum = toNumberSafe(devolverStr || props.c_devolver);
  const totalPagar = formatCOP(baseTotalNum + extraNum );
  const editServiceDisplay = editServiceValue ? formatCOP(editServiceValue) : "";
  const editOtrosDisplay = editOtros ? formatCOP(editOtros) : "";
  const withholdEditDisplay = withholdStr
    ? `-${formatCOP(withholdStr).replace(/^-/, "")}`
    : "";
  const extraHourEditDisplay = extraHourStr
    ? formatCOP(extraHourStr)
    : "";
  const adjustEditDisplay = adjustStr
    ? formatCOP(adjustStr)
    : "";
  const devolverEditDisplay = devolverStr
    ? formatCOP(devolverStr)
    : "";
  const [rowSaving, setRowSaving] = React.useState(false);
  const [rowMsg, setRowMsg] = React.useState<string>("");
  const [editingObs, setEditingObs] = useState(false);
  const [obs, setObs] = useState<string>(props.c_observations || "");
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string>("");
  const [sendingToAlegra, setSendingToAlegra] = useState(false);
  const [undoingPay, setUndoingPay] = useState(false);
  const [alegraModalOpen, setAlegraModalOpen] = useState(false);
  const [alegraResult, setAlegraResult] = useState<{ success: boolean; message: string; details?: any } | null>(null);

  React.useEffect(() => {
    if (paid) {
      cancelEdit();
      setEditingObs(false);
      setEditingCobro(false);
    }
  }, [paid]);

  async function saveObservations() {
    if (paid) {
      showPaidLockMessage();
      setEditingObs(false);
      return;
    }
    try {
      setSaving(true);
      setSaveMsg("");
      const res = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ c_observations: obs }),
      });
      if (res.ok) {
        setRefreshing(true);
        const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: "no-store" });
        if (r.ok) {
          const data = await r.json();
          setObs((data?.c_observations ?? ""));
        }
        setRefreshing(false);
        setEditingObs(false);
        setSaveMsg("Guardado");
        setTimeout(() => setSaveMsg(""), 1500);
      } else {
        setSaveMsg("Error al guardar");
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveCobro() {
    if (paid) {
      showPaidLockMessage();
      setEditingCobro(false);
      return;
    }
    try {
      setCobroSaving(true);
      setCobroMsg("");
      const bodyData = { c_extra_hour_value: extraHourStr, c_adjust: totalOtros, c_withhold: withholdStr, c_devolver: devolverStr };
      const res = await fetchConSesion(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyData)
      });
      if (res.ok) {
        await alGuardarCuenta(res);
        setCobroRefreshing(true);
        const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: "no-store" });
        if (r.ok) {
          const data = await r.json();
          const eh = (data?.c_extra_hour_value ?? "");
          const adj = (data?.c_adjust ?? "");
          const wh = (data?.c_withhold ?? "");
          const dv = (data?.c_devolver ?? "");
          setExtraHourStr(eh != null ? String(eh) : "");
          setWithholdStr(wh != null ? String(wh) : "");
          setDevolverStr(dv != null ? String(dv) : "");
          setExtraHourDisplay(eh !== "" && eh != null ? formatCOP(eh) : "—");
          setDevolverDisplay(dv !== "" && dv != null ? formatCOP(dv) : "—");
          setAdjustDisplay(adj !== "" && adj != null ? formatCOP(adj) : "—");
          setWithholdDisplay(wh !== "" && wh != null ? `-${formatCOP(wh).replace(/^-/, "")}` : "—");
          setBaseTotal(Number(data?.c_total ?? baseTotal));
          if (Array.isArray(data?.services)) setServicesState(data.services);
        }
        setCobroRefreshing(false);
        setEditingCobro(false);
        setCobroMsg("Guardado");
        setTimeout(() => setCobroMsg(""), 1500);
      } else {
        setCobroMsg("Error al guardar");
      }
    } finally {
      setCobroSaving(false);
    }
  }

  async function sendToAlegra() {
    try {
      setSendingToAlegra(true);
      const res = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}/send-to-alegra`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setAlegraResult({
          success: true,
          message: data.message || 'Documento enviado exitosamente',
          details: data
        });
        setAlegraModalOpen(true);

        const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: 'no-store' });
        if (r.ok) {
          const refreshData = await r.json();
          const a = asBool(refreshData?.c_cc_status);
          const p = asBool(refreshData?.c_pay_status);
          setApproved(a);
          setPaid(p);
          setLinkAlegra(refreshData?.link_alegra ?? null);
          setBaseTotal(Number(refreshData?.c_total ?? baseTotal));
          if (Array.isArray(refreshData?.services)) setServicesState(refreshData.services);
          props.onStatusChange?.({ approved: a, paid: p });
        }
      } else {
        setAlegraResult({
          success: false,
          message: data.error || 'Error al enviar a Alegra',
          details: data.details
        });
        setAlegraModalOpen(true);
      }
    } catch (error: any) {
      setAlegraResult({
        success: false,
        message: 'Error de conexión al enviar a Alegra',
        details: error.message
      });
      setAlegraModalOpen(true);
    } finally {
      setSendingToAlegra(false);
    }
  }

  async function undoPayAndSendToAlegra() {
    try {
      setUndoingPay(true);
      const res = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ c_pay_status: false })
      });
      if (res.ok) {
        const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: 'no-store' });
        if (r.ok) {
          const data = await r.json();
          const a = asBool(data?.c_cc_status);
          const p = asBool(data?.c_pay_status);
          setApproved(a);
          setPaid(p);
          setLinkAlegra(data?.link_alegra ?? null);
          setBaseTotal(Number(data?.c_total ?? baseTotal));
          if (Array.isArray(data?.services)) setServicesState(data.services);
          props.onStatusChange?.({ approved: a, paid: p });
        }
      }
    } catch {} finally {
      setUndoingPay(false);
    }
  }

  return (
    <div className={`page-wrapper${readOnly ? " public-view" : ""}`}>
      {!readOnly && (
      <div className="page-actions">
        {canApprove && !approved && (
          <div className="action-item">
            <button className="icon-btn approve cursor-pointer" aria-label="Aprobar" title="Aprobar" onClick={async () => {
              try {
                const res = await fetchConSesion(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ c_cc_status: true })
                });
                if (res.ok) {
                  await alGuardarCuenta(res);
                  const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: 'no-store' });
                  if (r.ok) {
                    const data = await r.json();
                    const a = asBool(data?.c_cc_status);
                    const p = asBool(data?.c_pay_status);
                    setApproved(a);
                    setPaid(p);
                    setBaseTotal(Number(data?.c_total ?? baseTotal));
                    if (Array.isArray(data?.services)) setServicesState(data.services);
                    props.onStatusChange?.({ approved: a, paid: p });
                  }
                }
              } catch { }
            }}>
              <CheckCircle className="icon" size={32} strokeWidth={1.75} />
              <span className="texto-accion hidden">Aprobar</span>
            </button>
            <span className="action-label">Aprobar</span>
          </div>
        )}
        {!readOnly && approved && paid && (
          <>
            <div className="action-item movil-md:col-span-2 pointer-coarse:movil-lg:col-span-2">
              <div className="inline-flex flex-col items-center gap-1 text-green-600 dark:text-green-400">
                <BadgeCheck className="icon" size={28} strokeWidth={1.75} />
                <span className="action-label">Ha sido pagada y enviada a Alegra</span>
                {linkAlegra && (
                  <a
                    href={linkAlegra}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="alegra-open-link mt-1"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#6d28d9', fontWeight: 600, textDecoration: 'none', fontSize: 13 }}
                  >
                    <ExternalLink size={16} strokeWidth={2} />
                    Abrir en Alegra
                  </a>
                )}
              </div>
            </div>
            {canPay && (
              <div className="action-item">
                <button
                  className="icon-btn cursor-pointer"
                  aria-label="Deshacer para volver a enviar"
                  title="Deshacer para volver a enviar a Alegra"
                  onClick={undoPayAndSendToAlegra}
                  disabled={undoingPay}
                  style={{ backgroundColor: 'rgba(234, 179, 8, 0.15)', color: '#b45309' }}
                >
                  <Undo2 className="icon" size={32} strokeWidth={1.75} />
                  <span className="texto-accion hidden">{undoingPay ? 'Deshaciendo...' : 'Deshacer'}</span>
                </button>
                <span className="action-label cursor-pointer" style={{ color: '#b45309' }}>
                  {undoingPay ? 'Deshaciendo...' : 'Deshacer y volver a enviar'}
                </span>
              </div>
            )}
            <div className="action-item">
              <button
                className="icon-btn cursor-pointer"
                aria-label="Ver en Fopagos"
                title="Ver registro en Control de Pagos"
                onClick={() => {
                  const numericId = String(props.id).replace(/[^0-9]/g, '');
                  router.push(`/dashboard?module=Fopagos&search=${encodeURIComponent(numericId)}`);
                }}
                style={{ backgroundColor: 'rgba(59, 130, 246, 0.15)', color: '#1d4ed8' }}
              >
                <ArrowRight className="icon" size={32} strokeWidth={1.75} />
                <span className="texto-accion hidden">Ver en Fopagos</span>
              </button>
              <span className="action-label" style={{ color: '#1d4ed8' }}>Ver en Fopagos</span>
            </div>
          </>
        )}
        {canPay && approved && !paid && (
          <div className="action-item">
            <button
              className="icon-btn alegra cursor-pointer"
              aria-label="Alegra"
              title="Alegra"
              onClick={sendToAlegra}
              disabled={sendingToAlegra}
            >
              <ReceiptText className="icon" size={32} strokeWidth={1.75} />
              <span className="texto-accion hidden">{sendingToAlegra ? 'Enviando...' : 'Pagar y enviar'}</span>
            </button>
            <span className="action-label cursor-pointer">
              {sendingToAlegra ? 'Enviando...' : 'Pagar y Enviar a Alegra'}
            </span>
            <span className="action-label" style={{ color: '#b45309' }}>Aprobada, Pendiente de Pago</span>
          </div>
        )}
        {canApprove && !paid && (
          <div className="action-item">
            <button className="icon-btn reject cursor-pointer" aria-label="No aprobar" title="No aprobar" onClick={async () => {
              try {
                const res = await fetchConSesion(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ c_cc_status: false })
                });
                if (res.ok) {
                  await alGuardarCuenta(res);
                  const r = await fetch(`/api/cuentas-cobro/${encodeURIComponent(props.id)}`, { cache: 'no-store' });
                  if (r.ok) {
                    const data = await r.json();
                    const a = asBool(data?.c_cc_status);
                    const p = asBool(data?.c_pay_status);
                    setApproved(a);
                    setPaid(p);
                    setBaseTotal(Number(data?.c_total ?? baseTotal));
                    if (Array.isArray(data?.services)) setServicesState(data.services);
                    props.onStatusChange?.({ approved: a, paid: p });
                  }
                }
              } catch { }
            }}>
              <XCircle className="icon" size={32} strokeWidth={1.75} />
              <span className="texto-accion hidden">No aprobar</span>
            </button>
            <span className="action-label">No Aprobar</span>
          </div>
        )}
        <div className="action-item">
          <button className="icon-btn download cursor-pointer" aria-label="Descargar" title="Descargar" onClick={handlePrintFit}>
            <Download className="icon" size={32} strokeWidth={1.75} />
            <span className="texto-accion hidden">Descargar</span>
          </button>
          <span className="action-label">Descargar</span>
        </div>
        {!readOnly && (
          <div className="action-item">
            <button
              className="icon-btn link cursor-pointer"
              aria-label="Copiar link público"
              title="Copiar link público de esta cuenta de cobro"
              onClick={copiarLinkPublico}
            >
              <Link2 className="icon" size={32} strokeWidth={1.75} />
              <span className="texto-accion hidden">{linkCopiado ? "¡Link copiado!" : "Copiar link"}</span>
            </button>
            <span className="action-label">{linkCopiado ? "¡Link copiado!" : "Copiar link"}</span>
          </div>
        )}
      </div>
      )}
      <div className="preview-wrapper">
        <div id="cc-print-root" className="container">
          {paid && paidWarning && (
            <div className="paid-modal-backdrop">
              <div className="paid-modal">
                <div className="paid-modal-title">Cuenta Pagada</div>
                <div className="paid-modal-text">
                  Esta cuenta ya ha sido pagada y no se puede editar.
                </div>
                <div className="paid-modal-actions">
                  <button
                    type="button"
                    className="paid-modal-button"
                    onClick={() => setPaidWarning(false)}
                  >
                    Entendido
                  </button>
                </div>
              </div>
            </div>
          )}
          {deleteModalOpen && (
            <div className="paid-modal-backdrop">
              <div className="paid-modal">
                <div className="paid-modal-title">Eliminar Servicio</div>
                <div className="paid-modal-text">
                  ¿Estás seguro de que deseas eliminar este servicio? Esta acción no se puede deshacer.
                </div>
                <div className="paid-modal-actions" style={{ gap: '12px' }}>
                  <button
                    type="button"
                    className="btn-link cursor-pointer"
                    onClick={() => {
                      setDeleteModalOpen(false);
                      setServiceToDelete(null);
                    }}
                    disabled={rowSaving}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="paid-modal-button"
                    style={{ backgroundColor: '#ef4444', color: 'white', border: 'none' }}
                    onClick={confirmDeleteService}
                    disabled={rowSaving}
                  >
                    {rowSaving ? "Eliminando..." : "Eliminar"}
                  </button>
                </div>
              </div>
            </div>
          )}
          {addModalOpen && (
            <div className="paid-modal-backdrop">
              <div className="paid-modal hoja:m-0! hoja:flex hoja:h-dvh hoja:max-h-none! hoja:w-full! hoja:max-w-none! hoja:flex-col hoja:rounded-none! hoja:border-0!" style={{ maxWidth: '90vw', width: 900 }}>
                <div className="paid-modal-title">Agregar Servicio</div>
                <div style={{ marginBottom: 12 }}>
                  <input
                    type="text"
                    className="obs-input"
                    placeholder="Buscar por cotización, empresa o función..."
                    value={availableSearch}
                    onChange={e => setAvailableSearch(e.target.value)}
                    autoFocus
                    style={{ marginBottom: 8 }}
                  />
                </div>
                <div className="hoja:max-h-none! hoja:min-h-0 hoja:flex-1" style={{ maxHeight: 320, overflowY: 'auto' }}>
                  {availableLoading ? (
                    <div className="text-center text-gray-500" style={{ padding: 20, fontSize: 13 }}>Buscando...</div>
                  ) : availableServices.length === 0 ? (
                    <div className="text-center text-gray-500" style={{ padding: 20, fontSize: 13 }}>No se encontraron servicios disponibles</div>
                  ) : (
                    <table className="services-table" style={{ fontSize: 12 }}>
                      <thead>
                        <tr>
                          <th style={{ width: '5%' }}></th>
                          <th style={{ width: '20%' }}>Cotización</th>
                          <th style={{ width: '35%' }}>Empresa</th>
                          <th style={{ width: '20%' }}>Función</th>
                          <th style={{ width: '20%' }}>Fecha</th>
                        </tr>
                      </thead>
                      <tbody>
                        {availableServices.map((s: any) => (
                          <tr
                            key={s.temporal_id}
                            onClick={() => toggleTemporal(s.temporal_id)}
                            style={{ cursor: 'pointer' }}
                          >
                            <td style={{ textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={selectedTemporals.has(s.temporal_id)}
                                onChange={() => toggleTemporal(s.temporal_id)}
                                style={{ cursor: 'pointer' }}
                              />
                            </td>
                            <td>{s.c_cot_number ? s.c_cot_number.replace(/^COT[-\s]?/i, '') : '—'}</td>
                            <td>{s.c_nombre_ph_empresa || '—'}</td>
                            <td>{s.c_funcion ? s.c_funcion.toUpperCase() : '—'}</td>
                            <td>{s.c_fecha || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div className="paid-modal-actions" style={{ gap: 12, marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn-link cursor-pointer"
                    onClick={() => setAddModalOpen(false)}
                    disabled={addingService}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="paid-modal-button"
                    onClick={addSelectedServices}
                    disabled={addingService || selectedTemporals.size === 0}
                  >
                    {addingService ? 'Agregando...' : `Agregar (${selectedTemporals.size})`}
                  </button>
                </div>
              </div>
            </div>
          )}
          {alegraModalOpen && alegraResult && (
            <div className="paid-modal-backdrop">
              <div className="paid-modal">
                <div className="paid-modal-title" style={{ color: alegraResult.success ? '#059669' : '#dc2626' }}>
                  {alegraResult.success ? '✓ Enviado a Alegra' : '✗ Error al Enviar'}
                </div>
                <div className="paid-modal-text">
                  {alegraResult.message}
                </div>
                {alegraResult.success && alegraResult.details?.alegraDocument && (
                  <div className="alegra-details">
                    <div className="alegra-detail-item">
                      <span className="alegra-detail-label">Documento:</span>
                      <span className="alegra-detail-value">{alegraResult.details.alegraDocument.fullNumber}</span>
                    </div>
                    <div className="alegra-detail-item">
                      <span className="alegra-detail-label">ID Alegra:</span>
                      <span className="alegra-detail-value">{alegraResult.details.alegraDocument.id}</span>
                    </div>
                    <div className="alegra-detail-item" style={{ marginTop: 10 }}>
                      <a
                        href={`https://app.alegra.com/bill/view/id/${alegraResult.details.alegraDocument.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="alegra-open-link"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#6d28d9', fontWeight: 600, textDecoration: 'none', fontSize: 13 }}
                      >
                        <ExternalLink size={16} strokeWidth={2} />
                        Abrir en Alegra
                      </a>
                    </div>
                    {alegraResult.details.breakdown && (
                      <div className="alegra-breakdown">
                        <div className="alegra-breakdown-title">Desglose:</div>
                        {alegraResult.details.breakdown.jornales > 0 && (
                          <div className="alegra-breakdown-item">
                            <span>Jornales:</span>
                            <span>{formatCOP(alegraResult.details.breakdown.jornales)}</span>
                          </div>
                        )}
                        {alegraResult.details.breakdown.telefonia > 0 && (
                          <div className="alegra-breakdown-item">
                            <span>Telefonía:</span>
                            <span>{formatCOP(alegraResult.details.breakdown.telefonia)}</span>
                          </div>
                        )}
                        {alegraResult.details.breakdown.transporte > 0 && (
                          <div className="alegra-breakdown-item">
                            <span>Transporte:</span>
                            <span>{formatCOP(alegraResult.details.breakdown.transporte)}</span>
                          </div>
                        )}
                        {(alegraResult.details.breakdown as any).ajusteNovedades > 0 && (
                          <div className="alegra-breakdown-item">
                            <span>73051301 - TRANSPORTE PARA ASAMBLEAS:</span>
                            <span>{formatCOP((alegraResult.details.breakdown as any).ajusteNovedades)}</span>
                          </div>
                        )}
                        <div className="alegra-breakdown-item alegra-breakdown-total">
                          <span>Total:</span>
                          <span>{formatCOP(alegraResult.details.breakdown.total)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {!alegraResult.success && alegraResult.details && (
                  <div className="alegra-error-details">
                    <details>
                      <summary style={{ cursor: 'pointer', fontSize: '12px', color: '#6b7280' }}>Ver detalles del error</summary>
                      <pre style={{ fontSize: '11px', marginTop: '8px', padding: '8px', background: '#f3f4f6', borderRadius: '4px', overflow: 'auto' }}>
                        {JSON.stringify(alegraResult.details, null, 2)}
                      </pre>
                    </details>
                  </div>
                )}
                <div className="paid-modal-actions">
                  <button
                    type="button"
                    className="paid-modal-button"
                    onClick={() => {
                      setAlegraModalOpen(false);
                      setAlegraResult(null);
                    }}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="header">
            <div className="header-left">
              <div className="logo"><Image src="/favicon.ico" alt="Logo" width={120} height={96} /></div>
              <div className="company-info">
                <div className="company-name">Clase Alpha SAS</div>
                <div>TV 34 A SUR 32 B 29 - Envigado</div>
                <div>NIT 901153061-4</div>
                <div style={{ marginTop: 8 }}>
                  <div>WWW.CLASEALPHA.COM</div>
                  <div>+57 3245775666</div>
                  <div>info@clasealpha.com</div>
                </div>
              </div>
            </div>
            <div className="header-right">
              <span className="badge">{fechaHumana}</span>
              <div className="cuenta-numero">{props.id}</div>
              <div className="alegra-id">{props.c_id_alegra ? `Alegra: ${props.c_id_alegra}` : ''}</div>
            </div>
          </div>

          <div className="client-card">
            <div className="client-grid">
              <div className="client-field">
                <span className="field-label">Nombre</span>
                <span className="field-value">{props.createdByName || "—"}</span>
              </div>
              <div className="client-field">
                <span className="field-label">Documento</span>
                <span className="field-value">{props.c_documento ?? "—"}</span>
              </div>
              <div className="client-field">
                <span className="field-label">Dirección</span>
                <span className="field-value">{props.c_direccion || "—"}</span>
              </div>
              <div className="client-field">
                <span className="field-label">Email</span>
                <span className="field-value">{props.c_email || "—"}</span>
              </div>
            </div>
          </div>

          <div className="section-title">Servicios Prestados</div>

          {editingId != null && (
            <div className="flex justify-end mb-2">
              <button
                className="btn-primary"
                disabled={rowSaving}
                onClick={saveServiceEdit}
              >
                {rowSaving ? "Guardando..." : (rowMsg || "Guardar cambios")}
              </button>
            </div>
          )}

          <table className="services-table">
            <thead>
              <tr>
                <th style={{ width: '8%' }}># Cotización</th>
                <th style={{ width: '15%' }}>Nombre Ph/Empr</th>
                <th style={{ width: '8%' }}>Rol</th>
                <th style={{ width: '8%' }}>Fecha</th>
                <th style={{ width: '7%' }}>Horas Extras</th>
                <th style={{ width: '10%' }}>Valor</th>
                <th style={{ width: '10%' }}>Otros</th>
                <th className="proof-col" style={{ width: '8%' }}>Comprobante</th>
                {canApprove && <th className="no-print" style={{ width: '5%' }}></th>}
              </tr>
            </thead>
            <tbody>
              {Array.isArray(servicesState) && servicesState.length > 0 ? (
                servicesState.map((s: any, idx: number) => (
                  <tr key={s.id || idx}>
                    <td data-label="# Cotización">{
                      (typeof s.c_cot_number === 'string' && s.c_cot_number)
                        ? s.c_cot_number.replace(/^COT[-\s]?/i, '')
                        : (s.c_cot_number ?? '—')
                    }</td>
                    <td data-label="Nombre Ph/Empr">{s.c_nombre_ph_empresa || '—'}</td>
                    <td data-label="Rol">{typeof s.c_funcion === 'string' && s.c_funcion ? s.c_funcion.toUpperCase() : '—'}</td>
                    <td data-label="Fecha">{s.c_fecha || '—'}</td>
                    <td data-label="Horas Extras" onDoubleClick={() => startEdit(s)}>{editingId === (s.id || idx)
                      ? (
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          inputMode="decimal"
                          className="input-sm input-center"
                          value={editExtraHours}
                          onChange={e => {
                            const cleaned = e.target.value
                              .replace(/[^0-9.,]/g, '')
                              .replace(',', '.');
                            setEditExtraHours(cleaned);
                          }}
                          onBlur={saveServiceEdit}
                        />
                      ) : (
                        (s.c_extra_hours ?? s.c_extra_hours === 0) ? String(s.c_extra_hours) : '—'
                      )}
                      {!readOnly && !paid && editingId !== (s.id || idx) && (
                        <button
                          type="button"
                          className="editar-tactil hidden pointer-coarse:inline-flex print:hidden no-print"
                          aria-label="Editar horas extras"
                          onClick={() => startEdit(s)}
                        >
                          <Pencil size={16} strokeWidth={2} />
                          <span className="editar-tactil-texto">Editar</span>
                        </button>
                      )}
                    </td>
                    <td data-label="Valor" onDoubleClick={() => startEdit(s)}>{editingId === (s.id || idx)
                      ? (
                        <input
                          type="text"
                          inputMode="numeric"
                          className="input-sm input-right"
                          value={editServiceDisplay}
                          onChange={e => {
                            const digits = e.target.value.replace(/[^0-9]/g, '');
                            setEditServiceValue(digits);
                          }}
                          onBlur={saveServiceEdit}
                        />
                      ) : (
                        (s.c_service_value ?? s.c_service_value === 0) ? formatCOP(s.c_service_value) : '—'
                      )}
                      {!readOnly && !paid && editingId !== (s.id || idx) && (
                        <button
                          type="button"
                          className="editar-tactil hidden pointer-coarse:inline-flex print:hidden no-print"
                          aria-label="Editar valor"
                          onClick={() => startEdit(s)}
                        >
                          <Pencil size={16} strokeWidth={2} />
                          <span className="editar-tactil-texto">Editar</span>
                        </button>
                      )}
                    </td>
                    <td data-label="Otros" onDoubleClick={() => startEdit(s)}>{editingId === (s.id || idx)
                      ? (
                        <input
                          type="text"
                          inputMode="numeric"
                          className="input-sm input-right"
                          value={editOtrosDisplay}
                          onChange={e => {
                            const digits = e.target.value.replace(/[^0-9]/g, '');
                            setEditOtros(digits);
                          }}
                          onBlur={saveServiceEdit}
                        />
                      ) : (
                        (s.c_descripcion_servicio ?? s.c_descripcion_servicio === 0) ? formatCOP(s.c_descripcion_servicio) : '—'
                      )}
                      {!readOnly && !paid && editingId !== (s.id || idx) && (
                        <button
                          type="button"
                          className="editar-tactil hidden pointer-coarse:inline-flex print:hidden no-print"
                          aria-label="Editar otros"
                          onClick={() => startEdit(s)}
                        >
                          <Pencil size={16} strokeWidth={2} />
                          <span className="editar-tactil-texto">Editar</span>
                        </button>
                      )}
                    </td>

                    <td className="proof-cell" data-label="Comprobante">
                      {s.c_doc_status ? (
                        <a className="btn-link" href={s.c_doc_status} target="_blank" rel="noopener noreferrer">Abrir</a>
                      ) : (
                        '—'
                      )}
                    </td>
                    {canApprove && (
                    <td className="no-print">
                      <button
                        className="icon-btn delete cursor-pointer"
                        onClick={() => handleDeleteService(s.id)}
                        title="Eliminar servicio"
                        style={{ color: '#ef4444', padding: '4px' }}
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="text-center text-gray-500">Sin registros</td>
                </tr>
              )}
            </tbody>
          </table>

          {!paid && canApprove && (
            <div className="flex justify-end mb-2 no-print">
              <button
                className="btn-secondary cursor-pointer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={openAddModal}
              >
                <Plus size={14} strokeWidth={2} />
                Agregar Servicio
              </button>
            </div>
          )}

          <div className="cobro-section">
            <div className="observaciones">
              <div className="observaciones-title flex items-center justify-between ">
                <span>Observaciones</span>
                <div className="flex items-center gap-2" >
                  {!editingObs ? (
                    readOnly ? null : <button className="btn-link cursor-pointer" onClick={() => blockIfPaid(() => setEditingObs(true))}>Editar</button>
                  ) : (
                    <>
                      <button className="btn-link cursor-pointer" onClick={() => { setEditingObs(false); setObs(props.c_observations || ""); }}>Cancelar</button>
                      <button className="btn-primary cursor-pointer" disabled={saving} onClick={saveObservations}>{saving ? "Guardando..." : "Guardar"}</button>
                    </>
                  )}
                  <span className="text-xs text-gray-500">{saving ? '' : saveMsg}</span>
                  {refreshing && <span className="text-xs text-gray-400">Actualizando…</span>}
                </div>
              </div>
              {!editingObs ? (
                <div className="obs-text">{(obs || "").trim() || "—"}</div>
              ) : (
                <textarea className="obs-input" value={obs} onChange={(e) => setObs(e.target.value)} rows={4} />
              )}
            </div>
            <div className="cobro-side">
              <div className="cobro-title flex items-center justify-between">
                <span>Cobros</span>
                <div className="flex items-center gap-2">
                  {!editingCobro ? (
                    readOnly ? null : <button className="btn-link cursor-pointer" onClick={() => blockIfPaid(() => setEditingCobro(true))}>Editar</button>
                  ) : (
                    <>
                      <button className="btn-link cursor-pointer" onClick={() => { setEditingCobro(false); setExtraHourStr(props.c_extra_hour != null ? String(props.c_extra_hour) : ""); setAdjustStr(props.c_adjust != null ? String(props.c_adjust) : ""); }}>Cancelar</button>
                      <button className="btn-primary cursor-pointer" disabled={cobroSaving} onClick={saveCobro}>{cobroSaving ? "Guardando..." : "Guardar"}</button>
                    </>
                  )}
                  <span className="text-xs text-gray-500">{cobroSaving ? '' : cobroMsg}</span>
                  {cobroRefreshing && <span className="text-xs text-gray-400">Actualizando…</span>}
                </div>
              </div>
              <div className="cobro-grid">
                <div className="charge-item">
                  <span className="charge-label">
                    Valor Hora Extra {totalHorasExtras > 0 && `(${totalHorasExtras.toFixed(1)} hrs × tarifa)`}
                  </span>
                  {!editingCobro ? (
                    <div className="flex flex-col gap-1">
                      <input className="charge-input" value={extraHourDisplay} readOnly />
                      {totalHorasExtras > 0 && (
                        <span className="text-xs text-gray-600 dark:text-gray-400 text-right">
                          Total por Horas Extras: {formatCOP(extraNum)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <input
                        className="charge-input"
                        placeholder="Valor por hora"
                        value={extraHourEditDisplay}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^0-9]/g, "");
                          setExtraHourStr(digits);
                        }}
                      />
                      {totalHorasExtras > 0 && (
                        <span className="text-xs text-gray-600 dark:text-gray-400 text-right">
                          {totalHorasExtras.toFixed(1)} hrs → {formatCOP(totalHorasExtras * toNumberSafe(extraHourStr))}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="charge-item">
                  <span className="charge-label">Ajuste por Novedades / Transporte (Sumatoria Otros) </span>
                  <input className="charge-input" value={formatCOP(totalOtros)} readOnly />
                </div>
                <div className="charge-item">
                  <span className="charge-label">Retener / Descontar</span>
                  <div className="flex flex-col gap-1">
                    {!editingCobro ? (
                      <input className="charge-input" value={withholdDisplay} readOnly />
                    ) : (
                      <input
                        className="charge-input"
                        value={withholdEditDisplay}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^0-9]/g, "");
                          setWithholdStr(digits);
                        }}
                      />
                    )}
                    {!readOnly && (
                      <React.Suspense fallback={null}>
                        <NotaDotacionCuenta
                          cuentaId={String(props.id)}
                          aprobada={approved}
                          retenido={withholdNum}
                          version={dotacionVersion}
                          aviso={dotacionAviso}
                        />
                      </React.Suspense>
                    )}
                  </div>
                </div>
                <div className="charge-item">
                  <span className="charge-label">Devolver</span>
                  {!editingCobro ? (
                    <input className="charge-input" value={devolverDisplay} readOnly />
                  ) : (
                    <input
                      className="charge-input"
                      value={devolverEditDisplay}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^0-9]/g, "");
                        setDevolverStr(digits);
                      }}
                    />
                  )}
                </div>
                <div className="charge-item">
                  <span className="charge-label">Valor Servicio + Otros + Horas Extras</span>
                  <input className="charge-input" value={formatCOP(baseTotalNum + extraNum)} readOnly />
                </div>
              </div>
            </div>
          </div>

          <div className="payment-title">Información Bancaria</div>
          <div className="payment-card">
            <div className="payment-grid">
              <div className="payment-item">
                <span className="payment-label">Entidad Bancaria</span>
                <span className="payment-value">{typeof props.c_bank_name === 'string' && props.c_bank_name ? props.c_bank_name.toUpperCase() : "—"}</span>
              </div>
              <div className="payment-item">
                <span className="payment-label">Tipo de Cuenta</span>
                <span className="payment-value">{typeof props.c_account_type === 'string' && props.c_account_type ? props.c_account_type.toUpperCase() : "—"}</span>
              </div>
              <div className="payment-item">
                <span className="payment-label">Número de Cuenta</span>
                <span className="payment-value">{props.c_account_number || "—"}</span>
              </div>
              <div className="payment-item">
                <span className="payment-label">Identificación</span>
                <span className="payment-value">{(props.c_cc as any) || "—"}</span>
              </div>
            </div>
          </div>

          <div className="footer">
            <div className="firma-section">
              <div className="firma-box">
                {props.c_signature ? (
                  <div className="sig-wrapper">
                    <img src={props.c_signature} alt="Firma autorizada" className="sig-image" />
                  </div>
                ) : (
                  <div className="sig-placeholder">—</div>
                )}
                <div className="sig-underline" />
                <div className="firma-name">&nbsp;</div>
                <div className="firma-date">{props.createdByName}</div>
                <div className="firma-label">Firma Autorizada</div>
              </div>
            </div>

            <div className="totales-box">
              <div className="total-row total-row-final">
                <span>TOTAL A PAGAR</span>
                <span>{totalPagar}</span>
              </div>
            </div>
          </div>

        </div>
      </div>

      <style jsx>{`
        .page-wrapper { position: relative; }
        .page-actions { position: fixed; right: 24px; top: 240px;  display: flex; flex-direction: column; gap: 14px; align-items: center; height: fit-content; z-index: 20; }
        .preview-wrapper { max-width: 1240px; margin: 0 ; padding: 24px 16px 40px; }
        .container { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px;  padding: 20px; position: relative; width: 100%; }
        .paid-modal-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.25); display: flex; align-items: center; justify-content: center; z-index: 40; }
        .paid-modal { max-width: 420px; width: 100%; margin: 16px; border-radius: 16px; padding: 20px 18px; background: #f9fafb; border: 1px solid #e5e7eb; box-shadow: 0 20px 40px rgba(15, 23, 42, 0.18); color: #111827; }
        .paid-modal-title { font-size: 18px; font-weight: 600; margin-bottom: 8px; color: #111827; }
        .paid-modal-text { font-size: 14px; margin-bottom: 16px; color: #4b5563; }
        .paid-modal-actions { display: flex; justify-content: flex-end; }
        @media print {
          .no-print { display: none !important; }
        }
        .paid-modal-button { font-size: 14px; padding: 6px 14px; border-radius: 9999px; border: 1px solid #d1d5db; background: #111827; color: #f9fafb; cursor: pointer; }
        .header { display: grid; grid-template-columns: 1fr auto; gap: 24px; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb; }
        .header-left { display: flex; align-items: flex-start; gap: 16px; }
.logo {width: 6rem; height: 6rem; max-width: 120px; max-height: 120px; border-radius: 10px; display: flex;margin-top: 1rem;align-items: center;justify-content: center;overflow: hidden;flex-shrink: 0;}
        .company-info { font-size: 13px; line-height: 1.6; color: #374151; }
        .company-name { font-size: 18px; font-weight: 600; color: #111827; margin-bottom: 4px; }
        .header-right { text-align: right; display: flex; flex-direction: column; gap: 6px; }
        .alegra-id { font-size: 14px; color: #374151; font-weight: 300; }
        .badge { background: #f3f4f6; color: #111827; padding: 6px 12px; border-radius: 8px; font-size: 11px; font-weight: 500; display: inline-block; }
        .cuenta-numero {font-size: clamp(22px, 3.2vw, 32px);font-weight: 700;letter-spacing: 0.4px;padding: 6px 12px;border: 1px solid #e5e7eb;border-radius: 10px;background: #f9fafb;display: inline-flex;align-items: center;justify-content: center;color: #111827;}
        .action-item { display: flex; flex-direction: column; align-items: center; gap: 6px; animation: slideInRight 380ms ease both; }
        .page-actions .action-item:nth-child(1) { animation-delay: 40ms; }
        .page-actions .action-item:nth-child(2) { animation-delay: 80ms; }
        .page-actions .action-item:nth-child(3) { animation-delay: 120ms; }
        .action-label { font-size: 11px; color: #4b5563; line-height: 1; }
        .icon-btn { width: 60px; height: 60px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid #e5e7eb; border-radius: 12px; background: #f9fafb; color: #111827; transition: transform 160ms ease, box-shadow 160ms ease, background-color 160ms ease, border-color 160ms ease; }
        .icon-btn:hover { transform: translateY(-2px) scale(1.04); box-shadow: 0 6px 16px rgba(17,24,39,0.08); }
        .icon { width: 24px; height: 24px; }
        .icon-btn.approve { background: #ecfdf5; border-color: #a7f3d0; color: #059669; }
        .icon-btn.approve:hover { background: #d1fae5; border-color: #6ee7b7; }
        .icon-btn.reject { background: #fef2f2; border-color: #fecaca; color: #b91c1c; }
        .icon-btn.reject:hover { background: #fee2e2; border-color: #fca5a5; }
        .icon-btn.download { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
        .icon-btn.download:hover { background: #dbeafe; border-color: #93c5fd; }
        .icon-btn.link { background: #f5f3ff; border-color: #ddd6fe; color: #6d28d9; }
        .icon-btn.link:hover { background: #ede9fe; border-color: #c4b5fd; }
        .icon-btn.alegra { background: #f5f3ff; border-color: #ddd6fe; color: #6d28d9; }
        .icon-btn.alegra:hover { background: #ede9fe; border-color: #c4b5fd; }
        @keyframes slideInRight { from { opacity: 0; transform: translateX(10px); } to { opacity: 1; transform: translateX(0); } }
        .client-card { background: #f9fafb; border-radius: 10px; padding: 16px; margin-bottom: 20px; border: 1px solid #e5e7eb; }
        .client-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
        .client-field { display: flex; flex-direction: column; gap: 4px; }
        .field-label { font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.4px; }
        .field-value { font-size: 14px; color: #111827; font-weight: 500; }
        .section-title { font-size: 16px; font-weight: 600; color: #111827; margin: 16px 0 10px; }
        .services-table { width: 100%; border-collapse: separate; border-spacing: 0; margin-bottom: 16px; border-radius: 8px; overflow: hidden; }
        .services-table thead { background: #f3f4f6; color: #111827; }
        .services-table th { padding: 12px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; }
        .services-table th:nth-child(2), .services-table td:nth-child(2) { text-align: left; }
        .services-table th:nth-child(1), .services-table td:nth-child(1),
        .services-table th:nth-child(3), .services-table td:nth-child(3),
        .services-table th:nth-child(4), .services-table td:nth-child(4),
        .services-table th:nth-child(5), .services-table td:nth-child(5),
        .services-table th:nth-child(8), .services-table td:nth-child(8),
        .services-table th:nth-child(9), .services-table td:nth-child(9) { text-align: center; }
        .services-table th:nth-child(6), .services-table td:nth-child(6),
        .services-table th:nth-child(7), .services-table td:nth-child(7) { text-align: right; }
        .services-table td { padding: 12px; font-size: 13px; color: #111827; border-bottom: 1px solid #e5e7eb; vertical-align: middle; }
        .services-table tbody tr { background: #ffffff; }
        .services-table tbody tr:hover { background: #f3f4f6; }
        .services-table tbody tr:last-child td { border-bottom: none; }
        .tag { display: inline-block; padding: 2px 8px; background: #f3f4f6; color: #374151; border-radius: 999px; font-size: 11px; font-weight: 500; }
        .value-cell { text-align: right; font-weight: 600; font-size: 14px; color: #111827; }
        .input-sm { height: 28px; padding: 4px 8px; font-size: 13px; border: 1px solid #e5e7eb; border-radius: 6px; background: #fff; width: 100%; box-sizing: border-box; }
        .input-center { text-align: center; }
        .input-right { text-align: right; }
        .actions-cell .btn-secondary { height: 28px; padding: 0 10px; font-size: 12px; }
        .actions-cell .actions-edit { display: inline-flex; gap: 6px; }
        .observaciones { background: #f9fafb; border: 1px dashed #e5e7eb; border-radius: 8px; padding: 12px; margin: 16px 0; min-height: 72px; }
        .observaciones-title { font-weight: 600; font-size: 13px; color: #374151; margin-bottom: 6px; display: flex; align-items: center; gap: 8px; }
        .obs-text { color: #374151; font-size: 13px; white-space: pre-wrap; }
        .obs-input { width: 100%; border: 1px solid #e5e7eb; background: white; color: #111827; border-radius: 8px; padding: 10px; font-size: 13px; outline: none; }
        .obs-input:focus { border-color: #9ca3af; }
        .cobro-section { display: grid; grid-template-columns: 1fr 320px; gap: 16px; align-items: start; }
        .cobro-side { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; margin: 16px 0; }
        .cobro-title { font-size: 14px; font-weight: 600; color: #111827; margin-bottom: 10px; }
        .cobro-grid { display: grid; grid-template-columns: 1fr; gap: 10px; }
        .charge-item { display: flex; flex-direction: column; gap: 4px; }
        .charge-label { font-size: 12px; color: #6b7280; }
        .charge-input { width: 100%; background: #f3f4f6; color: #111827; border: 1px solid #e5e7eb; border-bottom: 1px solid #9ca3af; border-radius: 6px; padding: 8px 10px; font-size: 13px; outline: none; }
        .charge-input:read-only { opacity: 0.9; }
        .btn-link { font-size: 12px; color: #111827; padding: 6px 10px; border-radius: 6px; border: 1px solid #e5e7eb; background: #f9fafb; }
        .btn-link:hover { background: #f3f4f6; }
        .btn-primary { font-size: 12px; color: white; padding: 6px 12px; border-radius: 6px; background: #111827; border: 1px solid #111827; }
        .btn-primary:disabled { opacity: 0.6; }
        .btn-secondary { font-size: 12px; color: #111827; padding: 6px 12px; border-radius: 6px; background: #f9fafb; border: 1px solid #e5e7eb; }
        .btn-secondary:hover { background: #f3f4f6; }
        .payment-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px; padding: 16px; color: #111827; margin: 16px 0; }
        .payment-title { font-size: 14px; font-weight: 600; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; }
        .payment-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
        .payment-item { display: flex; flex-direction: column; gap: 4px; }
        .payment-label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.4px; }
        .payment-value { font-size: 14px; font-weight: 600; color: #111827; }
        .footer { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e7eb; }
        .firma-section { display: flex; flex-direction: column; justify-content: flex-end; }
        .firma-box { border-top: none; padding-top: 0; text-align: center; margin-top: 36px; }
        .firma-name { font-weight: 600; font-size: 14px; color: #111827; margin-bottom: 4px; min-height: 0; }
        .firma-label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.4px; }
        .sig-wrapper { display: flex; justify-content: center; align-items: flex-end; height: 120px; margin-bottom: 0; }
        .sig-image { max-height: 120px; max-width: 100%; object-fit: contain; }
        .sig-placeholder { height: 60px; display: flex; align-items: center; justify-content: center; color: #6b7280; }
        .sig-underline { height: 1px; background: #9ca3af; width: 220px; margin: 0 auto 8px; }
        .totales-box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; align-self: flex-end; }
        .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; color: #374151; }
        .total-row-final { background: transparent; color: #111827; font-weight: 700; font-size: 18px; padding: 10px 0; border-radius: 0; margin-top: 4px; }

        @media (max-width: 768px) {
          .public-view .preview-wrapper { padding: 12px 10px 28px; }
          .public-view .container { padding: 14px; }

          .public-view .header { gap: 14px; margin-bottom: 18px; }
          .public-view .header-left { gap: 12px; }
          .public-view .logo { width: 4rem; height: 4rem; margin-top: 0; }
          .public-view .company-info { font-size: 12px; line-height: 1.5; }
          .public-view .company-name { font-size: 16px; }
          .public-view .header-right { align-items: flex-start; }
          .public-view .badge { white-space: normal; }
          .public-view .cuenta-numero { font-size: 24px; }

          .public-view .header,
          .public-view .client-grid,
          .public-view .payment-grid,
          .public-view .cobro-section,
          .public-view .footer { grid-template-columns: minmax(0, 1fr); }
          .public-view .client-card,
          .public-view .observaciones,
          .public-view .cobro-side,
          .public-view .payment-card,
          .public-view .totales-box,
          .public-view .firma-section { min-width: 0; }
          .public-view .field-value,
          .public-view .payment-value,
          .public-view .obs-text,
          .public-view .charge-label { overflow-wrap: anywhere; }
          .public-view .field-value { font-size: 13px; }

          .public-view .services-table,
          .public-view .services-table tbody,
          .public-view .services-table tr,
          .public-view .services-table td { display: block; width: 100%; }
          .public-view .services-table { overflow: visible; }
          .public-view .services-table thead { display: none; }
          .public-view .services-table tbody tr {
            border: 1px solid #e5e7eb;
            border-radius: 10px;
            padding: 2px 12px;
            margin-bottom: 10px;
          }
          .public-view .services-table td {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            min-width: 0;
            padding: 9px 0;
            text-align: right !important;
            overflow-wrap: anywhere;
          }
          .public-view .services-table tbody tr td:last-child { border-bottom: none; }
          .public-view .services-table td::before {
            content: attr(data-label);
            flex: 0 0 40%;
            text-align: left;
            font-size: 11px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            color: #6b7280;
          }
          .public-view .services-table td[colspan]::before { content: none; }
          .public-view .services-table td[colspan] { justify-content: center; text-align: center !important; }

          .public-view .footer { gap: 16px; margin-top: 16px; }
          .public-view .firma-box { margin-top: 12px; }
          .public-view .sig-wrapper { height: 90px; }
          .public-view .sig-image { max-height: 90px; }
          .public-view .sig-underline { width: min(220px, 80%); }
          .public-view .totales-box { padding: 16px; }
          .public-view .total-row,
          .public-view .total-row-final { gap: 10px; }
          .public-view .total-row-final { font-size: 17px; }
        }
        .watermark { display: none; }
        
        .alegra-details { margin-top: 16px; padding: 12px; background: #f9fafb; border-radius: 8px; border: 1px solid #e5e7eb; }
        .alegra-detail-item { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
        .alegra-detail-label { color: #6b7280; font-weight: 500; }
        .alegra-detail-value { color: #111827; font-weight: 600; }
        .alegra-open-link:hover { text-decoration: underline; opacity: 0.9; }
        .alegra-breakdown { margin-top: 12px; padding-top: 12px; border-top: 1px solid #e5e7eb; }
        .alegra-breakdown-title { font-size: 12px; font-weight: 600; color: #6b7280; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px; }
        .alegra-breakdown-item { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; color: #374151; }
        .alegra-breakdown-total { font-weight: 700; color: #111827; padding-top: 8px; margin-top: 8px; border-top: 1px solid #e5e7eb; font-size: 14px; }
        .alegra-error-details { margin-top: 12px; }
        
        @media (max-width: 768px) {
          .container { padding: 16px; border-radius: 10px; }
          .header { grid-template-columns: 1fr; }
          .header-right { text-align: left; }
          .client-grid, .payment-grid { grid-template-columns: 1fr; }
          .cobro-section { grid-template-columns: 1fr; }
          .footer { grid-template-columns: 1fr; }
        }

        :global(.dark) .container { background: #17171A; border-color: #1f2937; }
        :global(.dark) .company-info,
        :global(.dark) .company-name,
        :global(.dark) .alegra-id,
        :global(.dark) .field-value,
        :global(.dark) .section-title,
        :global(.dark) .payment-value,
        :global(.dark) .total-row,
        :global(.dark) .total-row-final {
          color: #e5e7eb;
        }
        :global(.dark) .badge { background: #111827; color: #e5e7eb; }
        :global(.dark) .cuenta-numero { background: #17171A; border-color: #374151; color: #f9fafb; }
        :global(.dark) .client-card,
        :global(.dark) .observaciones,
        :global(.dark) .cobro-side,
        :global(.dark) .payment-card,
        :global(.dark) .totales-box {
          background: #17171A;
          border-color: #1f2937;
        }
        :global(.dark) .services-table thead { background: #17171A; color: #e5e7eb; }
        :global(.dark) .services-table tbody tr { background: #17171A; }
        :global(.dark) .services-table tbody tr:hover { background: #111827; }
        :global(.dark) .services-table td { color: #e5e7eb; border-color: #1f2937; }
        :global(.dark) .charge-input { background: #17171A; color: #e5e7eb; border-color: #1f2937; }
        :global(.dark) .input-sm {
          background: #17171A;
          border-color: #374151;
          color: #e5e7eb;
        }
        :global(.dark) .btn-link,
        :global(.dark) .btn-secondary {
          background: #020617;
          border-color: #374151;
          color: #e5e7eb;
        }
        :global(.dark) .btn-link:hover,
        :global(.dark) .btn-secondary:hover {
          background: #111827;
        }
        :global(.dark) .btn-primary {
          background: #f97316;
          border-color: #f97316;
          color: #0b1120;
        }
        :global(.dark) .icon-btn {
          border-color: #374151;
          background: #020617;
          color: #e5e7eb;
        }
        @page { size: A4 portrait; margin: 1mm; }
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }

          :global(html),
          :global(body),
          :global(#cc-print-root) {
            background: #ffffff !important;
          }
          :global(#cc-print-root * ) {
            color: #111827 !important;
          }
          .container,
          .header,
          .client-card,
          .services-table thead,
          .services-table tbody tr,
          .observaciones,
          .cobro-side,
          .payment-card,
          .totales-box,
          .footer,
          .charge-input,
          .badge,
          .cuenta-numero {
            background: #ffffff !important;
            color: #111827 !important;
            border-color: #9ca3af !important;
          }

          .field-label,
          .payment-label,
          .charge-label,
          .section-title,
          .observaciones-title,
          .payment-title,
          .total-row span:first-child {
            color: #111827 !important;
            font-weight: 600 !important;
          }

          .services-table td,
          .services-table th,
          .footer,
          .sig-underline {
            border-color: #9ca3af !important;
          }

          :global(body) { margin: 0 !important; padding: 0 !important; }
          :global(body *) { visibility: hidden !important; }
          :global(#cc-print-root), :global(#cc-print-root *) { visibility: visible !important; }
          :global(#cc-print-root) {
            position: relative !important;
            left: 0 !important;
            top: 0 !important;
            right: 0 !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important;
            transform: none !important;
            transform-origin: top left !important;
            overflow: visible !important;
          }
          .preview-wrapper { 
            max-width: 100% !important; 
            margin: 0 !important; 
            padding: 0 !important; 
            width: 100% !important;
          }
          .container { 
            overflow: visible !important; 
            height: auto !important; 
            width: 100% !important;
            max-width: 100% !important;
            padding: 2px !important;
            border: none !important;
            border-radius: 0 !important;
          }

          .header { 
            margin-bottom: 2px !important; 
            padding-bottom: 2px !important; 
            border-bottom-width: 1px !important;
            display: grid !important;
            grid-template-columns: 1fr auto !important;
            gap: 6px !important;
          }
          .header-left { gap: 4px !important; }
          .logo { width: 45px !important; height: 45px !important; margin-top: 0 !important; }
          .company-info { font-size: 8px !important; line-height: 1.1 !important; }
          .company-info > div { margin-bottom: 1px !important; }
          .company-name { font-size: 12px !important; margin-bottom: 0 !important; }
          .header-right { gap: 1px !important; }
          .badge { font-size: 7px !important; padding: 1px 3px !important; }
          .cuenta-numero { font-size: 16px !important; padding: 1px 3px !important; }

          .client-card { 
            margin-bottom: 2px !important; 
            padding: 4px !important; 
          }
          .client-grid { gap: 3px !important; }
          .field-label { font-size: 7px !important; }
          .field-value { font-size: 9px !important; }

          .section-title { 
            margin: 2px 0 1px !important; 
            font-size: 10px !important; 
          }
          .services-table { 
            margin-bottom: 2px !important; 
            width: 100% !important;
          }
          .services-table th { 
            padding: 2px 1px !important; 
            font-size: 7px !important; 
          }
          .services-table td { 
            padding: 2px 1px !important; 
            font-size: 8px !important; 
          }

          .cobro-section { 
            gap: 4px !important; 
            margin-bottom: 2px !important;
          }
          .observaciones { 
            margin: 2px 0 !important; 
            padding: 3px !important; 
            min-height: auto !important; 
          }
          .observaciones-title { margin-bottom: 2px !important; font-size: 9px !important; }
          .obs-text { font-size: 8px !important; }
          .cobro-side { 
            margin: 2px 0 !important; 
            padding: 3px !important; 
          }
          .cobro-title { font-size: 9px !important; margin-bottom: 2px !important; }
          .cobro-grid { gap: 2px !important; }
          .charge-label { font-size: 7px !important; }
          .charge-input { font-size: 8px !important; padding: 1px 2px !important; }

          .payment-card { 
            margin: 2px 0 !important; 
            padding: 4px !important; 
          }
          .payment-title { font-size: 9px !important; margin-bottom: 2px !important; }
          .payment-grid { gap: 3px !important; }
          .payment-label { font-size: 7px !important; }
          .payment-value { font-size: 9px !important; }

          .footer { 
            margin-top: 2px !important; 
            padding-top: 2px !important; 
            border-top-width: 1px !important;
            gap: 4px !important;
            page-break-inside: avoid !important; 
            display: grid !important; 
            grid-template-columns: 1fr 1fr !important;
            align-items: start !important;
          }
          .firma-section { 
            display: flex !important; 
            flex-direction: column !important; 
            justify-content: flex-start !important;
          }
          .firma-box { 
            margin-top: 0 !important;
            padding-top: 0 !important;
          }
          .sig-wrapper { height: 40px !important; margin-bottom: 1px !important; }
          .sig-image { max-height: 40px !important; }
          .sig-underline { width: 120px !important; margin: 0 auto 1px !important; }
          .firma-name { font-size: 9px !important; margin-bottom: 0 !important; }
          .firma-date { font-size: 8px !important; }
          .firma-label { font-size: 7px !important; }
          .totales-box { 
            padding: 3px !important;
          }
          .total-row { 
            padding: 1px 0 !important; 
            font-size: 9px !important; 
            
          }
          .total-row-final { 
            font-size: 11px !important; 
            padding: 2px 0 !important; 
            margin-top: 0 !important; 
          }

          .client-grid, .payment-grid { 
            grid-template-columns: repeat(2, 1fr) !important; 
            gap: 4px !important; 
          }

          .page-actions { display: none !important; }
          .proof-col, .proof-cell, .actions-col, .actions-cell { display: none !important; }
          .observaciones .btn-link,
          .observaciones .btn-primary,
          .cobro-title .btn-link,
          .cobro-title .btn-primary,
          .btn-primary { display: none !important; }
          .charge-item .text-xs { font-size: 6px !important; }
        }
        @media screen and (pointer: coarse) {
          .page-actions ~ .preview-wrapper .btn-link,
          .page-actions ~ .preview-wrapper .btn-primary,
          .page-actions ~ .preview-wrapper .btn-secondary,
          .page-actions ~ .preview-wrapper .paid-modal-button,
          .page-actions ~ .preview-wrapper .charge-input { min-height: 44px; }
          .page-actions ~ .preview-wrapper a.btn-link { display: inline-flex; align-items: center; }
          .page-actions .alegra-open-link,
          .page-actions ~ .preview-wrapper .alegra-open-link { min-height: 44px; }
          .page-actions ~ .preview-wrapper .alegra-error-details summary { padding: 12px 0; }
          .page-actions ~ .preview-wrapper .input-sm { height: 44px; }
          .editar-tactil {
            height: 44px;
            min-width: 44px;
            align-items: center;
            justify-content: center;
            gap: 6px;
            margin-left: 8px;
            padding: 0 12px;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            background: #ffffff;
            color: #111827;
            font-size: 14px;
            font-weight: 500;
            vertical-align: middle;
            flex-shrink: 0;
            cursor: pointer;
          }
          :global(.dark) .editar-tactil { background: #020617; border-color: #374151; color: #e5e7eb; }
        }
        @media screen and (pointer: coarse) and (min-width: 1024px) {
          .editar-tactil { padding: 0; }
          .editar-tactil-texto { display: none; }
        }
        @media screen and (max-width: 767.98px), screen and (max-width: 1023.98px) and (pointer: coarse) {
          .page-actions {
            top: auto;
            right: 0;
            bottom: 0;
            left: 0;
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
            align-items: stretch;
            padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
            background: #ffffff;
            border-top: 1px solid #e5e7eb;
            box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.08);
          }
          .page-actions .action-item { align-items: stretch; gap: 0; min-width: 0; animation: none; }
          .page-actions .icon-btn { width: 100%; height: 44px; gap: 6px; padding: 0 8px; border-radius: 10px; }
          .page-actions .icon-btn:hover { transform: none; box-shadow: none; }
          .page-actions .icon-btn :global(svg) { width: 20px; height: 20px; flex-shrink: 0; }
          .page-actions .icon-btn ~ .action-label { display: none; }
          .page-actions .texto-accion { display: inline; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 600; line-height: 1.2; }
          .page-actions .action-item > div { flex-direction: row; justify-content: center; gap: 8px; min-width: 0; }
          .page-actions .action-item > div > :global(svg) { width: 20px; height: 20px; flex-shrink: 0; }
          .page-actions .action-item > div > .action-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; line-height: 1.3; }
          .page-actions .alegra-open-link { flex-shrink: 0; margin-top: 0; min-height: 44px; }
          :global(.dark) .page-actions { background: #17171A; border-top-color: #1f2937; }

          .page-actions ~ .preview-wrapper { padding: 12px 4px calc(176px + env(safe-area-inset-bottom)); }
          .page-actions ~ .preview-wrapper .client-card,
          .page-actions ~ .preview-wrapper .observaciones,
          .page-actions ~ .preview-wrapper .cobro-side,
          .page-actions ~ .preview-wrapper .payment-card,
          .page-actions ~ .preview-wrapper .totales-box,
          .page-actions ~ .preview-wrapper .firma-section { min-width: 0; }
          .page-actions ~ .preview-wrapper .field-value,
          .page-actions ~ .preview-wrapper .payment-value,
          .page-actions ~ .preview-wrapper .obs-text,
          .page-actions ~ .preview-wrapper .charge-label { overflow-wrap: anywhere; }

          .page-actions ~ .preview-wrapper > .container > .services-table,
          .page-actions ~ .preview-wrapper > .container > .services-table tbody,
          .page-actions ~ .preview-wrapper > .container > .services-table tr,
          .page-actions ~ .preview-wrapper > .container > .services-table td { display: block; width: 100%; }
          .page-actions ~ .preview-wrapper > .container > .services-table { overflow: visible; }
          .page-actions ~ .preview-wrapper > .container > .services-table thead { display: none; }
          .page-actions ~ .preview-wrapper > .container > .services-table tbody tr {
            border: 1px solid #e5e7eb;
            border-radius: 10px;
            padding: 2px 12px;
            margin-bottom: 10px;
          }
          .page-actions ~ .preview-wrapper > .container > .services-table td {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            min-width: 0;
            padding: 9px 0;
            text-align: right;
            overflow-wrap: anywhere;
          }
          .page-actions ~ .preview-wrapper > .container > .services-table tbody tr td:last-child { border-bottom: none; }
          .page-actions ~ .preview-wrapper > .container > .services-table td::before {
            content: attr(data-label);
            flex: 0 0 36%;
            margin-right: auto;
            text-align: left;
            font-size: 11px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            color: #6b7280;
          }
          .page-actions ~ .preview-wrapper > .container > .services-table td[colspan] { justify-content: center; text-align: center; }
          .page-actions ~ .preview-wrapper > .container > .services-table td[colspan]::before { content: none; }
          .page-actions ~ .preview-wrapper > .container > .services-table .input-sm { flex: 1 1 0; width: auto; min-width: 0; }
          .page-actions ~ .preview-wrapper > .container > .services-table .editar-tactil { margin-left: 0; }
          .page-actions ~ .preview-wrapper > .container > .services-table .icon-btn.delete { width: 44px; height: 44px; }
          :global(.dark) .page-actions ~ .preview-wrapper > .container > .services-table tbody tr { border-color: #1f2937; }

          .page-actions ~ .preview-wrapper .paid-modal { max-height: calc(100dvh - 32px); overflow-y: auto; }
          .page-actions ~ .preview-wrapper .paid-modal .services-table th,
          .page-actions ~ .preview-wrapper .paid-modal .services-table td { padding: 12px 6px; }
        }
      `}</style>
    </div >
  );
}
