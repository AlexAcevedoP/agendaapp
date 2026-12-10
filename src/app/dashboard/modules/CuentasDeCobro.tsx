"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileArchive, X, ShieldCheck, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";
import CuentaCobroTemplate from "./CuentaCobroTemplate";
import ExportarCuentasLotes from "./ExportarCuentasLotes";
import { useCortes } from "@/hooks/useCortes";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import CorteModal from "@/components/CorteModal";
import { usePermissions } from "@/contexts/PermissionsContext";

type CuentaCobro = {
  id: string;
  createdByName: string;
  dateCreated: string;
  c_total: number | string;
  c_total_pagar?: number | string;
  c_cc_status: 0 | 1 | boolean | string;
  c_pay_status: 0 | 1 | boolean | string;
  corte_id: number | null;
  corte_name: string | null;
};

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
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const get = (type: string) => parts.find(p => p.type === type)?.value || "";
  const weekday = cap(get("weekday"));
  const day = get("day");
  const month = cap(get("month"));
  const year = get("year");
  let hour = get("hour");
  const minute = get("minute");
  const dayPeriod = get("dayPeriod");
  const ampm = dayPeriod ? (dayPeriod.toLowerCase().includes("p") ? " Pm" : " Am") : "";
  return `${weekday}, ${day} de ${month} del ${year} a las ${hour}:${minute}${ampm ? ampm : ""}`;
}

function asBool(v: any) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v === 1;
  if (typeof v === "string") return v.toLowerCase() === "true" || v === "1";
  return false;
}

export default function CuentasDeCobro() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasModuleAccess } = usePermissions();
  const fullAccess = hasModuleAccess('cuentas-cobro');
  const canApprove = fullAccess || hasModuleAccess('cuentas-cobro-aprobacion');
  const canPay = fullAccess || hasModuleAccess('cuentas-cobro-pagos');
  const actionMode = canApprove && canPay
    ? 'full'
    : canApprove
      ? 'approval'
      : canPay
        ? 'payments'
        : 'readonly';
  const [items, setItems] = useState<CuentaCobro[]>([]);
  const [page, setPage] = useEstadoSesion("cuentas:pagina", 1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useEstadoSesion("cuentas:busqueda", "");
  const [ccStatus, setCcStatus] = useEstadoSesion<"all" | "true" | "false">("cuentas:estadoCuenta", "all");
  const [payStatus, setPayStatus] = useEstadoSesion<"all" | "true" | "false">("cuentas:estadoPago", "all");
  const [dateFrom, setDateFrom] = useEstadoSesion<string>("cuentas:desde", "");
  const [dateTo, setDateTo] = useEstadoSesion<string>("cuentas:hasta", "");
  const [controlFilter, setControlFilter] = useEstadoSesion<"all" | "in" | "out">("cuentas:control", "all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CuentaCobro | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const cortesHook = useCortes();
  const {
    cortes, corteFilter, setCorteFilter,
    corteMode, setCorteMode,
    selectedForCorte, setSelectedForCorte, toggleSelectForCorte,
    corteModal, setCorteModal,
    newCorteName, setNewCorteName,
    selectedCorteId, setSelectedCorteId,
    createCorte, deleteCorte, assignCorteToItems,
  } = cortesHook;
  const [confirmState, setConfirmState] = useState<{ open: boolean; title?: string; message?: React.ReactNode; onConfirm?: () => void }>({ open: false });
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditItems, setAuditItems] = useState<any[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditAdding, setAuditAdding] = useState<Set<string>>(new Set());
  const auditSentinelRef = useRef<HTMLDivElement>(null);
  const auditScrollRef = useRef<HTMLDivElement>(null);
  const [resumenOpen, setResumenOpen] = useEstadoSesion("cuentas:resumenAbierto", false);
  const [resumenData, setResumenData] = useState<{ cortes: any[]; sinCorte: any } | null>(null);
  const [resumenLoading, setResumenLoading] = useState(false);
  const [resumenSearch, setResumenSearch] = useEstadoSesion("cuentas:resumenBusqueda", "");
  const pageSize = 20;

  const debouncedQ = useDebounced(q, 300);

  const fetchResumen = useCallback(async () => {
    setResumenLoading(true);
    try {
      const res = await fetch('/api/cuentas-cobro/resumen-cortes', { cache: 'no-store' });
      if (res.ok) setResumenData(await res.json());
    } catch (e) {
      console.error(e);
    } finally {
      setResumenLoading(false);
    }
  }, []);

  useEffect(() => {
    if (resumenOpen && !resumenData) fetchResumen();
  }, [resumenOpen, resumenData, fetchResumen]);

  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("pageSize", String(pageSize));
        if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
        if (ccStatus !== "all") params.set("c_cc_status", ccStatus);
        if (payStatus !== "all") params.set("c_pay_status", payStatus);
        if (dateFrom) params.set("dateFrom", dateFrom);
        if (dateTo) params.set("dateTo", dateTo);
        if (corteFilter !== "all") params.set("corte_id", corteFilter);
        if (controlFilter !== "all") params.set("control_status", controlFilter);
        const res = await fetch(`/api/cuentas-cobro?${params.toString()}`, { cache: "no-store", signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          setItems(Array.isArray(data.items) ? data.items : []);
          setTotalPages(data.totalPages || 1);
          setTotalItems(data.total || 0);
        }
      } catch (e: any) {
        if (e.name === 'AbortError') return;
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    run();
    return () => controller.abort();
  }, [page, debouncedQ, ccStatus, payStatus, dateFrom, dateTo, corteFilter, controlFilter, refreshTick]);

  const assignCorteToSelected = async (corteId: number | null) => {
    const ids = Array.from(selectedForCorte);
    if (ids.length === 0) return;
    const corteName = corteId ? cortes.find(c => c.id === corteId)?.name || null : null;
    const successIds: string[] = [];
    await assignCorteToItems(ids, corteId, async (id, cId) => {
      const res = await fetch(`/api/cuentas-cobro/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ corte_id: cId })
      });
      if (res.ok) successIds.push(id);
    });
    if (successIds.length > 0) {
      setItems(prev => prev.map(item =>
        successIds.includes(item.id)
          ? { ...item, corte_id: corteId, corte_name: corteName }
          : item
      ));
    }
  };

  const handleDeleteCorte = async (corteId: number) => {
    setConfirmState({
      open: true,
      title: "Eliminar corte",
      message: (
        <div>
          Se eliminará el corte: <span className="font-medium">{cortes.find(c => c.id === corteId)?.name}</span>. Los registros asociados quedarán sin corte.
        </div>
      ),
      onConfirm: async () => {
        await deleteCorte(corteId);
        setItems(prev => prev.map(item =>
          item.corte_id === corteId ? { ...item, corte_id: null, corte_name: null } : item
        ));
        setConfirmState({ open: false });
      }
    });
  };

  const fetchAuditPage = useCallback(async (pageNum: number, append: boolean) => {
    setAuditLoading(true);
    try {
      const res = await fetch(`/api/control-pagos/auditoria?section=missing&page=${pageNum}&pageSize=20`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const newItems = data.items || [];
        setAuditItems(prev => append ? [...prev, ...newItems] : newItems);
        setAuditTotal(data.total || 0);
        setAuditPage(data.page || 1);
        setAuditTotalPages(data.totalPages || 1);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  const loadAuditFresh = useCallback(() => {
    setAuditItems([]);
    setAuditTotal(0);
    setAuditPage(1);
    setAuditTotalPages(1);
    fetchAuditPage(1, false);
  }, [fetchAuditPage]);

  useEffect(() => {
    if (!auditOpen) return;
    const sentinel = auditSentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !auditLoading && auditPage < auditTotalPages) {
          fetchAuditPage(auditPage + 1, true);
        }
      },
      { root: auditScrollRef.current, threshold: 0.1 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [auditOpen, auditLoading, auditPage, auditTotalPages, fetchAuditPage]);

  const addToPayments = async (ids: string[]) => {
    setAuditAdding(prev => new Set([...prev, ...ids]));
    try {
      const res = await fetch('/api/control-pagos/auditoria', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      if (res.ok) {
        const data = await res.json();
        const addedIds = new Set(data.results?.filter((r: any) => r.ok).map((r: any) => r.id) || []);
        setAuditItems(prev => prev.filter(item => !addedIds.has(item.id)));
        setAuditTotal(prev => prev - addedIds.size);
        const failedItems = data.results?.filter((r: any) => !r.ok) || [];
        if (failedItems.length > 0) {
          alert(`Algunos no se pudieron agregar:\n${failedItems.map((r: any) => `${r.id}: ${r.error}`).join('\n')}`);
        }
      }
    } catch (e: any) {
      alert('Error: ' + (e?.message || String(e)));
    } finally {
      setAuditAdding(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.delete(id));
        return next;
      });
    }
  };

  const cc = useMemo(() => items || [], [items]);

  useEffect(() => {
    const id = searchParams.get("ccId");
    setSelectedId(id);
  }, [searchParams]);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      if (!selectedId) { setDetail(null); return; }
      setLoadingDetail(true);
      const res = await fetch(`/api/cuentas-cobro/${encodeURIComponent(selectedId)}`, { cache: "no-store" });
      if (!ignore) {
        if (res.ok) {
          const data = await res.json();
          setDetail(data as any);
        } else {
          setDetail(null);
        }
        setLoadingDetail(false);
      }
    };
    load();
    return () => { ignore = true; };
  }, [selectedId]);

  if (selectedId) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 movil-md:w-full movil-md:flex-wrap">
            <Button
              className="cursor-pointer"
              variant="outline"
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.delete("ccId");
                setRefreshTick((x) => x + 1);
                router.push(`/dashboard?${params.toString()}`, { scroll: false });
              }}
            >
              Volver
            </Button>
            <div className="text-sm text-muted-foreground movil-md:min-w-0 movil-md:flex-1">Detalle de cuenta {selectedId} de {detail?.createdByName}</div>
            <div className="flex items-center gap-2 ml-2 movil-md:ml-0 movil-md:basis-full movil-md:flex-wrap">
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${asBool((detail as any)?.c_cc_status) ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
                Cuenta de Cobro: {asBool((detail as any)?.c_cc_status) ? "Aprobado" : "Pendiente"}
              </span>
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${asBool((detail as any)?.c_pay_status) ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-red-500/15 text-red-600 dark:text-red-400"}`}>
                Estado del pago: {asBool((detail as any)?.c_pay_status) ? "Aprobado" : "Pendiente"}
              </span>
              {asBool((detail as any)?.c_cc_status) && !asBool((detail as any)?.c_pay_status) && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400 ml-1">Aprobada, Pendiente de Pago.</span>
              )}
            </div>
          </div>
        </div>
        {loadingDetail && (
          <div className="text-sm text-muted-foreground">Cargando...</div>
        )}
        {!loadingDetail && detail && (
          <div className="-mx-2 md:mx-0">
            <CuentaCobroTemplate
              id={detail.id as any}
              createdByName={detail.createdByName as any}
              dateCreated={detail.dateCreated as any}
              c_total={detail.c_total as any}
              c_id_alegra={(detail as any).c_id_alegra}
              c_documento={(detail as any).c_documento}
              c_direccion={(detail as any).c_direccion}
              c_email={(detail as any).c_email}
              c_observations={(detail as any).c_observations}
              c_signature={(detail as any).c_signature}
              c_bank_name={(detail as any).c_bank_name}
              c_account_type={(detail as any).c_account_type}
              c_account_number={(detail as any).c_account_number}
              c_cc={(detail as any).c_cc}
              services={(detail as any).services}
              c_extra_hour={(detail as any).c_extra_hour_value}
              c_adjust={(detail as any).c_adjust}
              c_withhold={(detail as any).c_withhold}
              c_devolver={(detail as any).c_devolver}
              c_cc_status={(detail as any).c_cc_status}
              c_pay_status={(detail as any).c_pay_status}
              c_link_alegra={(detail as any).link_alegra}
              actionMode={actionMode as any}
              onStatusChange={({ approved, paid }) => {
                setDetail((prev) => {
                  if (!prev) return prev as any;
                  return { ...(prev as any), c_cc_status: approved, c_pay_status: paid } as any;
                });
              }}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 movil:grid-cols-2">
        <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-2 movil:col-span-2">
          <label className="text-xs text-muted-foreground">Buscador</label>
          <Input
            placeholder="Buscar..."
            value={q}
            onChange={(e) => { setPage(1); setQ(e.target.value); }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Cuenta de Cobro</label>
          <select
            className="h-9 px-3 border border-border rounded-md bg-background text-foreground pointer-coarse:h-11"
            value={ccStatus}
            onChange={(e) => { setPage(1); setCcStatus(e.target.value as any); }}
          >
            <option value="all">Todos</option>
            <option value="true">Aprobado</option>
            <option value="false">Pendiente</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Estado del pago</label>
          <select
            className="h-9 px-3 border border-border rounded-md bg-background text-foreground pointer-coarse:h-11"
            value={payStatus}
            onChange={(e) => { setPage(1); setPayStatus(e.target.value as any); }}
          >
            <option value="all">Todos</option>
            <option value="true">Aprobado</option>
            <option value="false">Pendiente</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Desde</label>
          <Input type="date" value={dateFrom} onChange={(e) => { setPage(1); setDateFrom(e.target.value); }} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-muted-foreground">Hasta</label>
          <Input type="date" value={dateTo} onChange={(e) => { setPage(1); setDateTo(e.target.value); }} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-col gap-1 movil-md:basis-full">
          <label className="text-xs text-muted-foreground">Corte</label>
          <select
            className="h-9 px-3 border border-border rounded-md bg-background text-foreground pointer-coarse:h-11"
            value={corteFilter}
            onChange={(e) => { setPage(1); setCorteFilter(e.target.value); }}
          >
            <option value="all">Todos</option>
            <option value="none">Sin corte</option>
            {cortes.map(c => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2 movil-md:basis-full movil-md:flex-wrap pointer-coarse:flex-wrap">
          <Button
            variant="outline"
            className="cursor-pointer gap-2 pointer-coarse:h-11 movil-md:grow"
            onClick={() => {
              setRefreshTick((x) => x + 1);
            }}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Recargar
          </Button>
          <Button
            variant="outline"
            className="cursor-pointer pointer-coarse:h-11 movil-md:grow"
            onClick={() => {
              setQ("");
              setCcStatus("all");
              setPayStatus("all");
              setCorteFilter("all");
              setControlFilter("all");
              setDateFrom("");
              setDateTo("");
              setPage(1);
            }}
          >
            Limpiar filtros
          </Button>
          <Button
            variant="default"
            className="cursor-pointer gap-2 pointer-coarse:h-11 movil-md:grow"
            onClick={() => setExportModalOpen(true)}
          >
            <FileArchive className="w-4 h-4" />
            Exportar/Descargar por lotes
          </Button>
          <Button
            variant={corteMode ? "default" : "outline"}
            className={`cursor-pointer ${corteMode ? 'bg-indigo-700 hover:bg-indigo-800' : ''} pointer-coarse:h-11 movil-md:grow`}
            onClick={() => {
              setCorteMode(!corteMode);
              setSelectedForCorte(new Set());
            }}
          >
            {corteMode ? 'Salir de cortes' : 'Asignar corte'}
          </Button>
          {corteMode && selectedForCorte.size > 0 && (
            <Button
              className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 pointer-coarse:h-11 movil-md:grow"
              onClick={() => setCorteModal({ open: true, mode: 'assign' })}
            >
              Asignar corte ({selectedForCorte.size})
            </Button>
          )}
          <Button
            variant="outline"
            className="cursor-pointer pointer-coarse:h-11 movil-md:grow"
            onClick={() => setCorteModal({ open: true, mode: 'manage' })}
          >
            Gestionar cortes
          </Button>
          <Button
            variant="outline"
            className="cursor-pointer gap-2 pointer-coarse:h-11 movil-md:grow"
            onClick={() => { setAuditOpen(true); loadAuditFresh(); }}
          >
            <ShieldCheck className="w-4 h-4" />
            Auditoría pagos
          </Button>
        </div>
      </div>

      <div className="border border-border rounded-[16px] bg-card overflow-hidden">
        <button
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/50 cursor-pointer transition-colors"
          onClick={() => {
            setResumenOpen((v) => !v);
            if (!resumenData) fetchResumen();
          }}
        >
          <span>Resumen por corte</span>
          {resumenOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {resumenOpen && (
          <div className="border-t border-border">
            {resumenLoading && !resumenData && (
              <div className="text-center text-sm text-muted-foreground py-4">Cargando...</div>
            )}
            {resumenData && (
              <div>
                <div className="px-4 py-2 border-b border-border">
                  <Input
                    placeholder="Buscar corte..."
                    value={resumenSearch}
                    onChange={(e) => setResumenSearch(e.target.value)}
                    className="max-w-xs h-8 text-sm"
                  />
                </div>
                <div className="overflow-auto max-h-[320px] movil-md:max-h-[60dvh] movil-md:p-3">
                <table className="w-full text-sm tabla-tarjetas">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-muted/30">
                      <th className="px-4 py-2 text-left font-medium">Corte</th>
                      <th className="px-4 py-2 text-center font-medium">Total</th>
                      <th className="px-4 py-2 text-center font-medium">Aprobadas</th>
                      <th className="px-4 py-2 text-center font-medium">Pagadas</th>
                      <th className="px-4 py-2 text-right font-medium">Valor total</th>
                      <th className="px-4 py-2 text-center font-medium">En Fopagos</th>
                      <th className="px-4 py-2 text-center font-medium">Faltan Fopagos</th>
                      <th className="px-4 py-2 text-center font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumenData.cortes.filter((c: any) =>
                      !resumenSearch.trim() || c.corte_name?.toLowerCase().includes(resumenSearch.trim().toLowerCase())
                    ).map((c: any) => {
                      const isSelected = corteFilter === String(c.corte_id);
                      return (
                        <tr
                          key={c.corte_id}
                          className={`border-t border-border cursor-pointer transition-colors ${isSelected ? "bg-indigo-500/10 dark:bg-indigo-500/20" : "hover:bg-muted/20"}`}
                          onClick={() => {
                            if (isSelected) { setCorteFilter("all"); } else { setCorteFilter(String(c.corte_id)); }
                            setControlFilter("all");
                            setPage(1);
                          }}
                        >
                          <td className="px-4 py-2 font-medium movil-md:text-base movil-md:font-semibold">
                            <span className="flex items-center gap-2">
                              {isSelected && <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />}
                              {c.corte_name}
                            </span>
                          </td>
                          <td data-label="Total" className="px-4 py-2 text-center">{Number(c.total)}</td>
                          <td data-label="Aprobadas" className="px-4 py-2 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/15 text-green-600 dark:text-green-400">
                              {Number(c.aprobadas)}
                            </span>
                          </td>
                          <td data-label="Pagadas" className="px-4 py-2 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/15 text-blue-600 dark:text-blue-400">
                              {Number(c.pagadas)}
                            </span>
                          </td>
                          <td data-label="Valor total" className="px-4 py-2 text-right">{formatCOP(c.valor_total)}</td>
                          <td data-label="En Fopagos" className="px-4 py-2 text-center pointer-coarse:py-3!" onClick={(e) => e.stopPropagation()}>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${corteFilter === String(c.corte_id) && controlFilter === 'in' ? 'bg-emerald-500 text-white' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/30'} area-tactil`}
                              onClick={() => {
                                if (corteFilter === String(c.corte_id) && controlFilter === 'in') {
                                  setControlFilter('all');
                                } else {
                                  setCorteFilter(String(c.corte_id));
                                  setControlFilter('in');
                                  setPage(1);
                                }
                              }}
                            >
                              {Number(c.en_control)}
                            </span>
                          </td>
                          <td data-label="Faltan Fopagos" className="px-4 py-2 text-center pointer-coarse:py-3!" onClick={(e) => e.stopPropagation()}>
                            {Number(c.sin_control) > 0 ? (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${corteFilter === String(c.corte_id) && controlFilter === 'out' ? 'bg-red-500 text-white' : 'bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/30'} area-tactil`}
                                onClick={() => {
                                  if (corteFilter === String(c.corte_id) && controlFilter === 'out') {
                                    setControlFilter('all');
                                  } else {
                                    setCorteFilter(String(c.corte_id));
                                    setControlFilter('out');
                                    setPage(1);
                                  }
                                }}
                              >
                                {Number(c.sin_control)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                0
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-center">
                            {isSelected
                              ? <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Seleccionado</span>
                              : <span className="text-xs text-muted-foreground">Click para filtrar</span>}
                          </td>
                        </tr>
                      );
                    })}
                    {resumenData.sinCorte && Number(resumenData.sinCorte.total) > 0 && (!resumenSearch.trim() || "sin corte".includes(resumenSearch.trim().toLowerCase())) && (() => {
                      const isSelected = corteFilter === "none";
                      return (
                        <tr
                          className={`border-t border-border cursor-pointer transition-colors ${isSelected ? "bg-indigo-500/10 dark:bg-indigo-500/20" : "hover:bg-muted/20"}`}
                          onClick={() => {
                            if (isSelected) { setCorteFilter("all"); } else { setCorteFilter("none"); }
                            setControlFilter("all");
                            setPage(1);
                          }}
                        >
                          <td className="px-4 py-2 font-medium text-muted-foreground italic movil-md:text-base movil-md:font-semibold">
                            <span className="flex items-center gap-2">
                              {isSelected && <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />}
                              Sin corte
                            </span>
                          </td>
                          <td data-label="Total" className="px-4 py-2 text-center">{Number(resumenData.sinCorte.total)}</td>
                          <td data-label="Aprobadas" className="px-4 py-2 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/15 text-green-600 dark:text-green-400">
                              {Number(resumenData.sinCorte.aprobadas)}
                            </span>
                          </td>
                          <td data-label="Pagadas" className="px-4 py-2 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/15 text-blue-600 dark:text-blue-400">
                              {Number(resumenData.sinCorte.pagadas)}
                            </span>
                          </td>
                          <td data-label="Valor total" className="px-4 py-2 text-right">{formatCOP(resumenData.sinCorte.valor_total)}</td>
                          <td data-label="En Fopagos" className="px-4 py-2 text-center pointer-coarse:py-3!" onClick={(e) => e.stopPropagation()}>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${corteFilter === 'none' && controlFilter === 'in' ? 'bg-emerald-500 text-white' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/30'} area-tactil`}
                              onClick={() => {
                                if (corteFilter === 'none' && controlFilter === 'in') {
                                  setControlFilter('all');
                                } else {
                                  setCorteFilter('none');
                                  setControlFilter('in');
                                  setPage(1);
                                }
                              }}
                            >
                              {Number(resumenData.sinCorte.en_control || 0)}
                            </span>
                          </td>
                          <td data-label="Faltan Fopagos" className="px-4 py-2 text-center pointer-coarse:py-3!" onClick={(e) => e.stopPropagation()}>
                            {Number(resumenData.sinCorte.sin_control || 0) > 0 ? (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${corteFilter === 'none' && controlFilter === 'out' ? 'bg-red-500 text-white' : 'bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/30'} area-tactil`}
                                onClick={() => {
                                  if (corteFilter === 'none' && controlFilter === 'out') {
                                    setControlFilter('all');
                                  } else {
                                    setCorteFilter('none');
                                    setControlFilter('out');
                                    setPage(1);
                                  }
                                }}
                              >
                                {Number(resumenData.sinCorte.sin_control || 0)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                0
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-center">
                            {isSelected
                              ? <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Seleccionado</span>
                              : <span className="text-xs text-muted-foreground">Click para filtrar</span>}
                          </td>
                        </tr>
                      );
                    })()}
                  </tbody>
                </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border border-border rounded-[16px] bg-card overflow-hidden movil-md:rounded-none movil-md:border-0 movil-md:bg-transparent">
        {corteMode && (
          <label className="hidden movil-md:flex min-h-11 cursor-pointer items-center gap-3 px-1 pb-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={cc.length > 0 && cc.every(r => selectedForCorte.has(r.id))}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedForCorte(new Set(cc.map(r => r.id)));
                } else {
                  setSelectedForCorte(new Set());
                }
              }}
              className="cursor-pointer pointer-coarse:size-5"
            />
            Seleccionar todo
          </label>
        )}
        <Table className="tabla-tarjetas">
          <TableHeader>
            <TableRow>
              {corteMode && (
                <TableHead className="w-10 text-center">
                  <input
                    type="checkbox"
                    checked={cc.length > 0 && cc.every(r => selectedForCorte.has(r.id))}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedForCorte(new Set(cc.map(r => r.id)));
                      } else {
                        setSelectedForCorte(new Set());
                      }
                    }}
                    className="cursor-pointer pointer-coarse:size-5"
                  />
                </TableHead>
              )}
              <TableHead># CUENTA DE COBRO</TableHead>
              <TableHead>Prestador de Servicio</TableHead>
              <TableHead>Fecha de Creación</TableHead>
              <TableHead className="text-right">Valor Total</TableHead>
              <TableHead className="text-center">Cuenta de Cobro</TableHead>
              <TableHead className="text-center">Estado del pago</TableHead>
              <TableHead className="text-center">Corte</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cc.map((row) => {
              const approved = asBool(row.c_cc_status);
              const paid = asBool(row.c_pay_status);
              return (
                <TableRow
                  key={row.id}
                  className="cursor-pointer movil-md:relative"
                  onClick={() => {
                    const params = new URLSearchParams(searchParams.toString());
                    params.set("ccId", row.id);
                    router.push(`/dashboard?${params.toString()}`, { scroll: false });
                  }}
                >
                  {corteMode && (
                    <TableCell className="text-center movil-md:absolute movil-md:right-1 movil-md:top-1 movil-md:p-3!" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedForCorte.has(row.id)}
                        onChange={() => toggleSelectForCorte(row.id)}
                        className="cursor-pointer pointer-coarse:size-5"
                      />
                    </TableCell>
                  )}
                  <TableCell className="font-medium movil-md:text-base movil-md:font-semibold">{row.id}</TableCell>
                  <TableCell data-label="Prestador" className="max-w-[260px] truncate movil-md:max-w-none">{row.createdByName || ""}</TableCell>
                  <TableCell data-label="Fecha de creación">{formatDate(row.dateCreated)}</TableCell>
                  <TableCell data-label="Valor total" className="text-right">{formatCOP(row.c_total_pagar ?? row.c_total)}</TableCell>
                  <TableCell data-label="Cuenta de cobro" className="text-center">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${approved ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
                      {approved ? "Aprobado" : "Pendiente"}
                    </span>
                  </TableCell>
                  <TableCell data-label="Estado del pago" className="text-center">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${paid ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-red-500/15 text-red-600 dark:text-red-400"}`}>
                      {paid ? "Aprobado" : "Pendiente"}
                    </span>
                  </TableCell>
                  <TableCell data-label="Corte" className="text-center" onClick={(e) => e.stopPropagation()}>
                    <select
                      className="h-7 px-2 border border-border rounded text-xs bg-background text-foreground pointer-coarse:h-11 movil-md:min-w-0"
                      value={row.corte_id ? String(row.corte_id) : ""}
                      onChange={async (e) => {
                        const newCorteId = e.target.value ? Number(e.target.value) : null;
                        const prevCorteId = row.corte_id;
                        const prevCorteName = row.corte_name;
                        const newCorteName = cortes.find(c => c.id === newCorteId)?.name || null;
                        setItems(prev => prev.map(item =>
                          item.id === row.id
                            ? { ...item, corte_id: newCorteId, corte_name: newCorteName }
                            : item
                        ));
                        try {
                          const res = await fetch(`/api/cuentas-cobro/${encodeURIComponent(row.id)}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ corte_id: newCorteId })
                          });
                          if (!res.ok) throw new Error('Error al actualizar');
                        } catch {
                          setItems(prev => prev.map(item =>
                            item.id === row.id
                              ? { ...item, corte_id: prevCorteId, corte_name: prevCorteName }
                              : item
                          ));
                        }
                      }}
                    >
                      <option value="">Sin corte</option>
                      {cortes.map(c => (
                        <option key={c.id} value={String(c.id)}>{c.name}</option>
                      ))}
                    </select>
                  </TableCell>
                </TableRow>
              );
            })}
            {!loading && cc.length === 0 && (
              <TableRow>
                <TableCell colSpan={corteMode ? 8 : 7} className="text-center text-muted-foreground py-8">Sin registros</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between gap-3 movil:flex-wrap">
        <div className="text-sm text-muted-foreground">
          {totalItems > 0
            ? `${totalItems} resultado${totalItems === 1 ? "" : "s"}`
            : "Sin resultados"}
          {" "}
          · Página {page} de {totalPages}
        </div>
        <div className="flex items-center gap-2 movil:w-full">
          <Button className="cursor-pointer pointer-coarse:h-11 movil:flex-1" variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>Anterior</Button>
          <Button className="cursor-pointer pointer-coarse:h-11 movil:flex-1" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Siguiente</Button>
        </div>
      </div>

      <ExportarCuentasLotes
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
      />

      {confirmState.open && (
        <div className="fixed inset-0 z-[12100] grid place-items-center bg-black/40 p-4 hoja:p-0">
          <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg shadow-lg pointer-events-auto hoja:flex hoja:h-dvh hoja:max-w-none hoja:flex-col hoja:rounded-none hoja:border-0">
            <div className="px-5 py-4 border-b border-gray-200">
              <h3 className="text-sm font-semibold text-gray-900">{confirmState.title}</h3>
            </div>
            <div className="px-5 py-4 text-sm text-gray-700 hoja:flex-1 hoja:overflow-y-auto">
              {confirmState.message}
            </div>
            <div className="px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
              <button
                onClick={() => setConfirmState({ open: false })}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 cursor-pointer pointer-coarse:min-h-11 movil:flex-1"
              >
                Cancelar
              </button>
              <button
                onClick={() => confirmState.onConfirm?.()}
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer pointer-coarse:min-h-11 movil:flex-1"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      <CorteModal
        open={corteModal.open}
        mode={corteModal.mode}
        cortes={cortes}
        selectedCorteId={selectedCorteId}
        setSelectedCorteId={setSelectedCorteId}
        newCorteName={newCorteName}
        setNewCorteName={setNewCorteName}
        onAssign={async (corteId) => {
          await assignCorteToSelected(corteId);
          setCorteModal({ open: false, mode: 'assign' });
          setSelectedCorteId("");
        }}
        onRemoveCorte={async () => {
          await assignCorteToSelected(null);
          setCorteModal({ open: false, mode: 'assign' });
        }}
        onCreateAndAssign={async (name) => {
          const created = await createCorte(name);
          if (created) {
            await assignCorteToSelected(created.id);
            setCorteModal({ open: false, mode: 'assign' });
            setNewCorteName("");
          }
        }}
        onCreate={async (name) => {
          await createCorte(name);
          setNewCorteName("");
        }}
        onDelete={(corteId) => handleDeleteCorte(corteId)}
        onClose={() => { setCorteModal({ open: false, mode: 'assign' }); setNewCorteName(""); setSelectedCorteId(""); }}
      />

      {auditOpen && (
        <div className="fixed inset-0 z-[12000] grid place-items-center bg-black/40 p-4 hoja:p-0">
          <div className="w-full max-w-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg pointer-events-auto max-h-[85vh] flex flex-col hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between shrink-0 movil:px-4 movil:py-3">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                Auditoría pagos
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => loadAuditFresh()}
                  disabled={auditLoading}
                  className="px-3 py-1.5 text-xs border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer disabled:opacity-50 pointer-coarse:min-h-11"
                >
                  {auditLoading && auditItems.length === 0 ? 'Cargando...' : 'Recargar'}
                </button>
                <button
                  onClick={() => setAuditOpen(false)}
                  aria-label="Cerrar"
                  className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded cursor-pointer pointer-coarse:grid pointer-coarse:size-11 pointer-coarse:place-items-center"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {auditItems.length > 0 && (
              <div className="px-5 py-2 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between shrink-0 movil:flex-wrap movil:gap-2 movil:px-4">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Cuentas enviadas a Alegra sin registro en control de pagos.
                </p>
                <button
                  onClick={() => addToPayments(auditItems.map(m => m.id))}
                  disabled={auditAdding.size > 0}
                  className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700 cursor-pointer disabled:opacity-50 pointer-coarse:min-h-11"
                >
                  Agregar visibles ({auditItems.length})
                </button>
              </div>
            )}

            <div ref={auditScrollRef} className="flex-1 overflow-y-auto text-sm movil-md:p-3">
              {auditLoading && auditItems.length === 0 && (
                <div className="text-center text-gray-500 py-8">Analizando registros...</div>
              )}

              {!auditLoading && auditItems.length === 0 && (
                <div className="text-center py-8">
                  <div className="text-xs text-green-600 dark:text-green-400">
                    Todo en orden. Todas las cuentas enviadas a Alegra tienen su registro en control de pagos.
                  </div>
                </div>
              )}

              {auditItems.length > 0 && (
                <table className="w-full text-xs tabla-tarjetas">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-gray-50 dark:bg-gray-800">
                      <th className="px-3 py-2 text-left font-medium">#</th>
                      <th className="px-3 py-2 text-left font-medium">Prestador</th>
                      <th className="px-3 py-2 text-right font-medium">Total</th>
                      <th className="px-3 py-2 text-center font-medium">Alegra</th>
                      <th className="px-3 py-2 text-center font-medium">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditItems.map((item) => (
                      <tr key={item.id} className="border-t border-gray-100 dark:border-gray-800">
                        <td className="px-3 py-2 font-mono movil-md:text-sm movil-md:font-semibold">{item.id}</td>
                        <td data-label="Prestador" className="px-3 py-2 max-w-[200px] truncate movil-md:max-w-none">{item.createdByName || '—'}</td>
                        <td data-label="Total" className="px-3 py-2 text-right">{formatCOP(item.c_total_pagar ?? item.c_total)}</td>
                        <td data-label="Alegra" className="px-3 py-2 text-center">
                          <a href={item.link_alegra} target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center">
                            Ver
                          </a>
                        </td>
                        <td data-label="Acción" className="px-3 py-2 text-center">
                          <button
                            onClick={() => addToPayments([item.id])}
                            disabled={auditAdding.has(item.id)}
                            className="px-2 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 cursor-pointer disabled:opacity-50 text-xs pointer-coarse:min-h-11 pointer-coarse:px-4"
                          >
                            {auditAdding.has(item.id) ? '...' : 'Agregar'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div ref={auditSentinelRef} className="h-8 flex items-center justify-center">
                {auditLoading && auditItems.length > 0 && (
                  <span className="text-xs text-gray-400">Cargando más...</span>
                )}
                {!auditLoading && auditPage >= auditTotalPages && auditItems.length > 0 && (
                  <span className="text-xs text-gray-400 py-2">
                    {auditItems.length} registros
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function useDebounced(value: string, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}
