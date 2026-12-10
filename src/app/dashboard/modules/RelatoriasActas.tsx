"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import { reemplazarParametroUrl } from "@/lib/parametro-url";
import { actasData } from "@/lib/actas-data";
import { expandWanted, normalizeLabel } from "./calendarioComun/utils/tags";
import { storage } from "@/lib/firebase";
import { ref as storageRef, listAll, getMetadata, getDownloadURL } from "firebase/storage";
import { FileText, X, ExternalLink, MessageSquare, MessageCircle, Clipboard, Plus, PencilLine } from "lucide-react";
import GestionPlantillaWhatsApp from "./calendarioComun/components/GestionPlantillaWhatsApp";
import { almacenPlantillaActas, usePlantillaWhatsAppActas } from "./calendarioComun/hooks/usePlantillaWhatsApp";
import { aplicarPlantilla } from "@/lib/plantilla-whatsapp";
import { PLANTILLA_ACTAS, type VariablePlantillaActas } from "@/lib/plantilla-whatsapp-actas";

const detectFileType = (nameOrUrl: string): 'image' | 'pdf' | 'docx' | 'other' => {
  const lower = nameOrUrl.toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|tiff|svg)$/.test(lower)) return 'image';
  if (/\.pdf$/.test(lower)) return 'pdf';
  if (/\.(doc|docx)$/.test(lower)) return 'docx';
  return 'other';
};

const useLockBodyScroll = (isOpen: boolean) => {
  React.useEffect(() => {
    if (!isOpen) return;
    if (typeof document === 'undefined') return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);
};

export default function AgendamientoActas() {
  const [year, setYear] = useEstadoSesion<number>("actas:anio", () => new Date().getFullYear());
  const pageSize = 20;
  const [page, setPage] = useEstadoSesion<number>("actas:pagina", 1);
  const [pageInput, setPageInput] = React.useState("");
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [rowsApi, setRowsApi] = React.useState<ActaRow[]>([]);
  const [cotSearch, setCotSearch] = useEstadoSesion<string>("actas:cotizacion", "");
  const [estadoFilter, setEstadoFilter] = useEstadoSesion<string>("actas:estado", "");
  const [prestadorFilter, setPrestadorFilter] = useEstadoSesion<string>("actas:prestador", "");
  const syncedRef = React.useRef(false);
  const [preactaUploadDates, setPreactaUploadDates] = React.useState<Record<string, Date>>({});
  const [filesModalOpen, setFilesModalOpen] = React.useState(false);
  const [filesModalTitle, setFilesModalTitle] = React.useState<string>("");
  const [filesModalLoading, setFilesModalLoading] = React.useState(false);
  const [filesModalItems, setFilesModalItems] = React.useState<Array<{ name: string; url: string }>>([]);
  const [filesPreviewUrl, setFilesPreviewUrl] = React.useState<string>("");
  const [filesPreviewType, setFilesPreviewType] = React.useState<'image'|'pdf'|'docx'|'other'>("other");
  const [docxViewer, setDocxViewer] = React.useState<'google'|'office'>("office");
  const [highlightCotId, setHighlightCotId] = React.useState<string>("");
  const [pendingSelectFileName, setPendingSelectFileName] = React.useState<string>("");
  const [archivosEnUrl, setArchivosEnUrl] = useRegistroUrl("archivos");
  const [archivoEnUrl, setArchivoEnUrl] = useRegistroUrl("archivo");
  const cerrarArchivos = () => {
    setFilesModalOpen(false);
    setArchivosEnUrl(null);
    setArchivoEnUrl(null);
  };

  const [whatsModalOpen, setWhatsModalOpen] = React.useState(false);
  const [whatsModalTitle, setWhatsModalTitle] = React.useState<string>("");
  const [whatsMessage, setWhatsMessage] = React.useState<string>("");
  const [whatsActa, setWhatsActa] = React.useState<ActaRow | null>(null);
  const [whatsEditado, setWhatsEditado] = React.useState(false);
  const { texto: plantillaWhats } = usePlantillaWhatsAppActas();
  const [copyFeedback, setCopyFeedback] = React.useState<"idle"|"ok"|"error">("idle");

  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [addForm, setAddForm] = React.useState({ cot_id: '', nombre: '', start_dt: '' });
  const [addError, setAddError] = React.useState<string | null>(null);
  const [addLoading, setAddLoading] = React.useState(false);
  const [addSearchQuery, setAddSearchQuery] = React.useState('');
  const [addSearchResults, setAddSearchResults] = React.useState<Array<{ cot_id: string; nombre: string; fechaPrimera: string | null }>>([]);
  const [addSearchLoading, setAddSearchLoading] = React.useState(false);
  const addSearchTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (addSearchTimerRef.current) clearTimeout(addSearchTimerRef.current);
    if (addSearchQuery.trim().length < 2) {
      setAddSearchResults([]);
      return;
    }
    setAddSearchLoading(true);
    addSearchTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/relatorias?mode=search-cots&q=${encodeURIComponent(addSearchQuery.trim())}`);
        if (res.ok) {
          const json = await res.json();
          setAddSearchResults(json.results || []);
        }
      } catch {} finally {
        setAddSearchLoading(false);
      }
    }, 300);
    return () => { if (addSearchTimerRef.current) clearTimeout(addSearchTimerRef.current); };
  }, [addSearchQuery]);

  const handleAddManual = async () => {
    setAddError(null);
    const cotId = addForm.cot_id.trim();
    const nombre = addForm.nombre.trim();
    if (!cotId || !nombre) {
      setAddError('Identificador y nombre son obligatorios');
      return;
    }
    if (!addForm.start_dt) {
      setAddError('La fecha de asamblea es obligatoria');
      return;
    }
    setAddLoading(true);
    try {
      const res = await fetch('/api/relatorias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cot_id: cotId.toUpperCase().startsWith('COT-') ? cotId.toUpperCase() : `COT-${cotId.toUpperCase()}`,
          nombre,
          start_dt: addForm.start_dt || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAddError(json?.message || 'Error al crear');
        return;
      }
      setAddModalOpen(false);
      setAddForm({ cot_id: '', nombre: '', start_dt: '' });
      setAddSearchQuery('');
      setAddSearchResults([]);
      setPage((p) => p);
      syncedRef.current = false;
      setCotSearch((prev) => prev + ' ');
      setTimeout(() => setCotSearch((prev) => prev.trim()), 50);
    } catch (e: any) {
      setAddError(e?.message || 'Error de red');
    } finally {
      setAddLoading(false);
    }
  };
  const buildWhatsappMessage = (acta: ActaRow) => {
    const duracion = acta.duracionAudio ? String(acta.duracionAudio) : "[precargar segun la duracion de audio si existe]";
    const plazo = acta.fechaEntregaEstimada ? formatFechaLargaEs(acta.fechaEntregaEstimada) : "[precargar segun el plazo maximo que existe]";
    const cotNum = String(acta.cotizacion || acta.id).replace(/^COT-/i, '');
    const unidad = acta.nombre ? normalizeLabel(acta.nombre).toUpperCase() : 'NOMBRE DE LA UNIDAD';
    const valores: Record<VariablePlantillaActas, string> = {
      duracion,
      plazo,
      cot: cotNum,
      unidad,
      prestador: acta.prestador ? String(acta.prestador) : '—',
      fecha_asamblea: formatFechaLargaEs(acta.fechaAsamblea) || '—',
    };
    return aplicarPlantilla(plantillaWhats, valores, PLANTILLA_ACTAS.variables);
  };

  const FETCH_TIMEOUT_MS = 3000;
  const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout')), ms);
      p.then((v) => { clearTimeout(t); resolve(v); })
       .catch((e) => { clearTimeout(t); reject(e); });
    });
  };
  const openWhatsappModal = (acta: ActaRow) => {
    setWhatsModalTitle(`Mensaje para ${acta.nombre}`);
    setWhatsActa(acta);
    setWhatsEditado(false);
    setWhatsMessage(buildWhatsappMessage(acta));
    setCopyFeedback('idle');
    setWhatsModalOpen(true);
  };

  React.useEffect(() => {
    if (!whatsModalOpen || !whatsActa || whatsEditado) return;
    setWhatsMessage(buildWhatsappMessage(whatsActa));
  }, [plantillaWhats]);

  const STATUS_OPTS = [
    'FINALIZADA',
    'EN PROCESO',
    'PENDIENTE',
    'CANCELADA',
    'DEVOLUCIÓN',
  ] as const;
  type EstadoType = typeof STATUS_OPTS[number];
  const statusClass = (s?: string | null) => {
    switch (String(s || '').toUpperCase()) {
      case 'FINALIZADA':
        return 'bg-green-100 text-green-800';
      case 'EN PROCESO':
        return 'bg-yellow-100 text-yellow-800';
      case 'PENDIENTE':
        return 'bg-orange-100 text-orange-800';
      case 'CANCELADA':
        return 'bg-red-100 text-red-800';
      case 'DEVOLUCIÓN':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-muted/50 text-muted-foreground';
    }
  };

  const openFilesModal = async (cotIdRaw: string) => {
    const cotId = normalizeCotId(cotIdRaw);
    if (!cotId) return;
    setArchivosEnUrl(cotId);
    setFilesModalTitle(`Archivos de ${cotId.replace(/^COT-/i, '')}`);
    setFilesModalItems([]);
    setFilesPreviewUrl("");
    setFilesPreviewType("other");
    setDocxViewer("office");
    setFilesModalLoading(true);
    setFilesModalOpen(true);
    const safetyTimer = setTimeout(() => {
      setFilesModalLoading(false);
    }, 8000);
    try {
      const url = `/api/candelario/reportes?id=${encodeURIComponent(cotId)}`;
      const ctrl = new AbortController();
      const abortTimer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal }).finally(() => clearTimeout(abortTimer));
      if (res.ok) {
        const json = await res.json();
        const raw = json?.data?.c_reports;
        let items: any[] = [];
        if (Array.isArray(raw)) items = raw;
        else if (typeof raw === 'string') { try { items = JSON.parse(raw); } catch {} }
        const re = /preacta/i;
        const mapped = items
          .map((r: any) => ({ name: String(r?.name || ''), url: String(r?.url || '') }))
          .filter((r) => r.url && (re.test(r.name) || re.test(r.url)));
        if (mapped.length > 0) {
          setFilesModalItems(mapped);
          const first = mapped[0];
          setFilesPreviewType(detectFileType(first.name || first.url));
          setFilesPreviewUrl(first.url);
          clearTimeout(safetyTimer);
          return;
        }
      }
      try {
        const folder = `Reports/${cotId}/`;
        const folderRef = storageRef(storage, folder);
        const listing = await withTimeout(listAll(folderRef), FETCH_TIMEOUT_MS);
        const re = /preacta/i;
        const urls = await Promise.all(listing.items.filter(it => re.test(it.name)).map(async (it) => {
          try {
            const url = await withTimeout(getDownloadURL(it), FETCH_TIMEOUT_MS);
            return { name: it.name, url };
          } catch { return null; }
        }));
        const mapped = urls.filter(Boolean) as Array<{ name: string; url: string }>;
        setFilesModalItems(mapped);
        if (mapped.length > 0) {
          const first = mapped[0];
          setFilesPreviewType(detectFileType(first.name || first.url));
          setFilesPreviewUrl(first.url);
        }
      } catch {}
    } finally {
      clearTimeout(safetyTimer);
      setFilesModalLoading(false);
    }
  };
  const [updatingEstadoId, setUpdatingEstadoId] = React.useState<string | null>(null);
  const [editingField, setEditingField] = React.useState<{ id: string; field: string } | null>(null);

  const updateField = async (cot_id: string, field: string, value: any) => {
    const payload: any = { cot_id };
    payload[field] = value;
    
    setRowsApi((prev) => prev.map((r) => {
      if (String(r.id) !== String(cot_id)) return r;
      let v = value;
      if (field === 'fechaMandaHacer' || field === 'fechaEntregaEstimada' || field === 'fechaEntregaPrestador' || field === 'fechaAsamblea' || field === 'fechaSubidaDrive') {
        const d = parseMaybeYmdLocal(value);
        v = d ?? value;
      }
      return { ...r, [field]: v };
    }));
    setEditingField({ id: cot_id, field });
    
    try {
      const res = await fetch('/api/relatorias', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (field === 'estado' && String(value ?? '').trim().toUpperCase().startsWith('FINALIZAD')) {
        try {
          window.dispatchEvent(new CustomEvent('relatoria:finalizada', { detail: { cotId: cot_id } }));
        } catch {}
      }
    } catch (e) {
      try {
        const qs = new URLSearchParams();
        qs.set('year', String(year));
        qs.set('pageSize', String(pageSize));
        qs.set('page', String(page));
        const res = await fetch(`/api/relatorias?${qs.toString()}`);
        if (res.ok) {
          const json = await res.json();
          const events: any[] = json?.events || [];
          const mapped: ActaRow[] = events.map((ev: any) => ({
            id: String(ev.id),
            cotizacion: String(ev.cot || ev.id),
            nombre: String(ev.title || ''),
            fechaAsamblea: ev.start ? new Date(ev.start) : null,
            fechaMandaHacer: ev.fechaMandaHacer ? new Date(ev.fechaMandaHacer) : null,
            duracionAudio: ev.duracionAudio ?? null,
            prestador: ev.prestador ?? null,
            fechaEntregaEstimada: ev.fechaEntregaEstimada ? new Date(ev.fechaEntregaEstimada) : null,
            fechaEntregaPrestador: ev.fechaEntregaPrestador ? new Date(ev.fechaEntregaPrestador) : null,
            estado: ev.estado ?? null,
            subidoDrive: typeof ev.subidoDrive === 'boolean' ? ev.subidoDrive : null,
            fechaSubidaDrive: ev.fechaSubidaDrive ? new Date(ev.fechaSubidaDrive) : null,
            notificacion: typeof ev.notificacion === 'boolean' ? ev.notificacion : (ev.notificacion ? true : false),
          }));
          setRowsApi(mapped);
        }
      } catch {}
    } finally {
      setEditingField(null);
    }
  };

  const updateEstado = (cot_id: string, nextEstado: EstadoType) => {
    setUpdatingEstadoId(cot_id);
    updateField(cot_id, 'estado', nextEstado).finally(() => setUpdatingEstadoId(null));
  };

  const recalcFechaEntrega = (actaId: string, duracionAudio: string | null | undefined, fechaMandaHacer: any) => {
    if (!duracionAudio || !fechaMandaHacer) return;
    const hMatch = /(\d+)\s*h/i.exec(duracionAudio);
    const minMatch = /(\d+)\s*min/i.exec(duracionAudio);
    const totalHoras = (hMatch ? parseInt(hMatch[1]) : 0) + (minMatch ? parseInt(minMatch[1]) : 0) / 60;
    const dias = computeDiasFromTotalHoras(totalHoras);
    const base = parseMaybeYmdLocal(fechaMandaHacer);
    if (base) {
      base.setDate(base.getDate() + dias);
      updateField(actaId, 'fechaEntregaEstimada', toLocalYmd(base));
    }
  };

  type ActaRow = {
    id: string;
    cotizacion: string;
    nombre: string;
    fechaAsamblea: Date | null;
    fechaMandaHacer?: Date | null;
    duracionAudio?: string | null;
    prestador?: string | null;
    fechaEntregaEstimada?: Date | null;
    fechaEntregaPrestador?: Date | null;
    estado?: string | null;
    subidoDrive?: boolean | null;
    fechaSubidaDrive?: Date | null;
    notificacion?: boolean | null;
  };

  const normalizeCotId = (cotRaw: string): string => {
    if (!cotRaw) return "";
    const u = String(cotRaw).trim().toUpperCase();
    return u.startsWith("COT-") ? u : `COT-${u}`;
  };

  const urlToStoragePath = (url: string): string | null => {
    try {
      const marker = '/o/';
      const idx = url.indexOf(marker);
      if (idx >= 0) {
        const rest = url.substring(idx + marker.length);
        const pathEnc = rest.split('?')[0];
        return decodeURIComponent(pathEnc);
      }
    } catch {}
    return null;
  };

  const computeDiasFromTotalHoras = (totalHoras: number): number => {
    const h = Math.ceil(Math.max(0, totalHoras));
    switch (h) {
      case 1: return 1;
      case 2: return 1;
      case 3: return 2;
      case 4: return 2;
      case 5: return 3;
      case 6: return 4;
      case 7: return 5;
      case 8: return 6;
      case 9: return 7;
      case 10: return 8;
      case 11: return 9;
      default:
        if (h >= 12) return 10;
        return Math.max(1, h - 2);
    }
  };

  const toLocalYmd = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const parseMaybeYmdLocal = (dateLike: any): Date | null => {
    if (!dateLike) return null;
    if (dateLike instanceof Date) {
      if (isNaN(dateLike.getTime())) return null;
      return new Date(dateLike.getFullYear(), dateLike.getMonth(), dateLike.getDate());
    }
    if (typeof dateLike === 'string') {
      const s = dateLike.trim();
      let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (!m) {
        if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
          const part = s.slice(0, 10);
          m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(part);
        }
      }
      if (m) {
        const y = parseInt(m[1], 10);
        const mo = parseInt(m[2], 10) - 1;
        const d = parseInt(m[3], 10);
        return new Date(y, mo, d);
      }
      const d = new Date(dateLike);
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(dateLike);
    return isNaN(d.getTime()) ? null : d;
  };

  const formatFechaLargaEs = (dateLike: Date | string | number | null | undefined) => {
    const d = parseMaybeYmdLocal(dateLike as any);
    if (!d) return '';
    return d.toLocaleDateString('es-ES', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  };

  const extractCotizacion = (e: any): string => {
    const fromMeta = e?.meta?.cot || e?.meta?.cotizacion || e?.meta?.codigo || e?.meta?.quoteId;
    if (fromMeta) return String(fromMeta);
    const m = /#?COT[-\s]?([A-Za-z0-9]+)/i.exec(String(e?.title || ""));
    return m ? `${m[1]}` : "";
  };

  const extractCliente = (e: any): string => String(e?.meta?.empresa || "");

  React.useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        setLoading(true); setError(null);
        if (!syncedRef.current) {
          try {
            await fetch('/api/admin/sync-relatorias', { method: 'POST' });
          } catch (_e) {} finally {
            syncedRef.current = true;
          }
        }
        const qs = new URLSearchParams();
        qs.set("year", String(year));
        qs.set("pageSize", String(pageSize));
        qs.set("page", String(page));
        if (cotSearch) qs.set("cotSearch", cotSearch);
        if (estadoFilter) qs.set("estado", estadoFilter);
        if (prestadorFilter) qs.set("prestador", prestadorFilter);
        const res = await fetch(`/api/relatorias?${qs.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const events: any[] = json?.events || [];
        const totalFromApi = Number(json?.total ?? events.length);
        const mapped: ActaRow[] = events.map((ev: any) => ({
          id: String(ev.id),
          cotizacion: String(ev.cot || ev.id),
          nombre: String(ev.title || ''),
          fechaAsamblea: ev.start ? parseMaybeYmdLocal(ev.start) : null,
          fechaMandaHacer: ev.fechaMandaHacer ? parseMaybeYmdLocal(ev.fechaMandaHacer) : null,
          duracionAudio: ev.duracionAudio ?? null,
          prestador: ev.prestador ?? null,
          fechaEntregaEstimada: ev.fechaEntregaEstimada ? parseMaybeYmdLocal(ev.fechaEntregaEstimada) : null,
          fechaEntregaPrestador: ev.fechaEntregaPrestador ? parseMaybeYmdLocal(ev.fechaEntregaPrestador) : null,
          estado: ev.estado ?? null,
          subidoDrive: typeof ev.subidoDrive === 'boolean' ? ev.subidoDrive : null,
          fechaSubidaDrive: ev.fechaSubidaDrive ? parseMaybeYmdLocal(ev.fechaSubidaDrive) : null,
          notificacion: typeof ev.notificacion === 'boolean' ? ev.notificacion : (ev.notificacion ? true : false),
        }));
        if (!ignore) setRowsApi(mapped);
        if (!ignore) setTotal(totalFromApi);
      } catch (e: any) {
        if (!ignore) setError(e?.message || "Error al cargar actas");
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => { ignore = true; };
  }, [year, page, cotSearch, estadoFilter, prestadorFilter]);

  const sorted = rowsApi;

  const currentPage = page;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageRows = sorted;
  const showingStart = pageRows.length > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const showingEnd = (currentPage - 1) * pageSize + pageRows.length;

  const allBase: any[] = rowsApi.length > 0 ? rowsApi : (actasData as any);
  const estados = Array.from(new Set(allBase.map(a => String(a.estado || "")).filter(Boolean)));
  const prestadores = Array.from(new Set(allBase.map(a => String(a.prestador || "")).filter(Boolean)));

  const filtrosAntes = React.useRef<string | null>(null);
  React.useEffect(() => {
    const ahora = JSON.stringify([year, cotSearch, estadoFilter, prestadorFilter]);
    if (filtrosAntes.current !== null && filtrosAntes.current !== ahora) { setPage(1); setPageInput(""); }
    filtrosAntes.current = ahora;
  }, [year, cotSearch, estadoFilter, prestadorFilter]);

  React.useEffect(() => {
    let cancelled = false;
    async function batchProbeForPreActa() {
      const pending: string[] = [];
      for (const row of pageRows) {
        const cotId = normalizeCotId(String(row.cotizacion || row.id));
        if (cotId && !preactaUploadDates[cotId]) pending.push(cotId);
      }
      if (pending.length === 0) return;

      const batchData: Record<string, any> = {};
      try {
        const res = await fetch('/api/candelario/reportes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: pending }),
        });
        if (res.ok) {
          const json = await res.json();
          const dataMap = json?.data || {};
          Object.assign(batchData, dataMap);
        }
      } catch {}

      if (cancelled) return;

      const newDates: Record<string, Date> = {};

      const processOneCot = async (cotId: string) => {
        const data = batchData[cotId] || null;
        const rawReports = data?.c_reports;
        let items: Array<{ name: string; url: string }> = [];
        if (Array.isArray(rawReports)) items = rawReports;
        else if (typeof rawReports === 'string') {
          try { items = JSON.parse(rawReports); } catch {}
        }
        const matches = Array.isArray(items)
          ? items.filter((r: any) => {
              const n = String(r?.name || '');
              const u = String(r?.url || '');
              return /PREACTA/i.test(n) || /PREACTA/i.test(u);
            })
          : [];
        if (matches.length > 0) {
          const toMs = async (u: string): Promise<number | null> => {
            try { const meta = await getMetadata(storageRef(storage, u)); return meta?.updated ? new Date(meta.updated).getTime() : (meta?.timeCreated ? new Date(meta.timeCreated).getTime() : null); } catch {}
            try {
              const marker = '/o/';
              const idx = u.indexOf(marker);
              if (idx >= 0) {
                const rest = u.substring(idx + marker.length);
                const path = decodeURIComponent(rest.split('?')[0]);
                const meta = await getMetadata(storageRef(storage, path));
                return meta?.updated ? new Date(meta.updated).getTime() : (meta?.timeCreated ? new Date(meta.timeCreated).getTime() : null);
              }
            } catch {}
            return null;
          };
          const times = await Promise.all(matches.map((m: any) => toMs(String(m?.url || ''))));
          const valid = times.filter((t): t is number => typeof t === 'number' && isFinite(t));
          if (valid.length > 0) {
            newDates[cotId] = new Date(Math.max(...valid));
            return;
          }
        }
        try {
          const folder = `Reports/${cotId}/`;
          const folderRef = storageRef(storage, folder);
          const listing = await listAll(folderRef);
          const match = listing.items.find((it) => /PREACTA/i.test(it.name));
          if (match) {
            const meta = await getMetadata(match);
            const created = meta.timeCreated ? new Date(meta.timeCreated) : null;
            if (created && !isNaN(created.getTime())) {
              newDates[cotId] = created;
            }
          }
        } catch {}
      };

      await Promise.all(pending.map(processOneCot));

      if (!cancelled && Object.keys(newDates).length > 0) {
        setPreactaUploadDates((prev) => ({ ...prev, ...newDates }));
      }
    }
    batchProbeForPreActa();
    return () => { cancelled = true; };
  }, [pageRows, preactaUploadDates]);

  const searchParams = useSearchParams();
  React.useEffect(() => {
    const cotParam = searchParams.get('cot');
    const fileParam = searchParams.get('file');
    if (!cotParam) return;
    const cotId = normalizeCotId(cotParam);
    setHighlightCotId(cotId);
    reemplazarParametroUrl('cot', null);
    reemplazarParametroUrl('file', null);
    if (fileParam) {
      setPendingSelectFileName(String(fileParam));
      setArchivoEnUrl(String(fileParam));
    }
    openFilesModal(cotId);
    const t = setTimeout(() => setHighlightCotId(""), 6000);
    return () => clearTimeout(t);
  }, [searchParams]);

  React.useEffect(() => {
    if (!archivosEnUrl) return;
    if (archivoEnUrl) setPendingSelectFileName(archivoEnUrl);
    openFilesModal(archivosEnUrl);
  }, []);

  React.useEffect(() => {
    if (!filesModalOpen || !pendingSelectFileName) return;
    const target = filesModalItems.find((f) => String(f.name) === String(pendingSelectFileName));
    if (!target) return;
    setFilesPreviewType(detectFileType(target.name || target.url));
    setFilesPreviewUrl(target.url);
    setPendingSelectFileName("");
  }, [filesModalOpen, filesModalItems, pendingSelectFileName]);

  useLockBodyScroll(filesModalOpen);
  useLockBodyScroll(whatsModalOpen);

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-border bg-card p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-sm text-muted-foreground">Año</label>
            <select 
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value, 10))}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm pointer-coarse:h-11"
            >
              {[-1,0,1].map(off => {
                const y = new Date().getFullYear() + off;
                return <option key={y} value={y}>{y}</option>;
              })}
            </select>
          </div>
      {filesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={cerrarArchivos} />
          <div className="relative w-[80vw] max-w-[80vw] max-h-[80vh] bg-card text-foreground border rounded-xl shadow-2xl p-5 hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto movil-md:p-4">
            <div className="flex items-center justify-between mb-3 movil-md:gap-2">
              <h4 className="text-lg font-semibold movil-md:min-w-0 movil-md:break-words movil-md:text-base">{filesModalTitle}</h4>
              <button className="text-sm px-2 py-1 rounded bg-muted hover:bg-muted/70 pointer-coarse:grid pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:shrink-0 pointer-coarse:place-items-center" onClick={cerrarArchivos}>
                <X className="w-4 h-4" />
              </button>
            </div>
            {filesModalLoading ? (
              <div className="text-sm text-muted-foreground">Cargando archivos...</div>
            ) : filesModalItems.length === 0 ? (
              <div className="text-sm text-muted-foreground">No hay archivos de PREACTA o están mal nombrados.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-1 max-h-[75vh] overflow-y-auto hoja:max-h-[35dvh]">
                  <ul className="space-y-2">
                    {filesModalItems.map((f, idx) => {
                      const fType = detectFileType(f.name || f.url);
                      return (
                        <li key={idx} className={`flex items-center justify-between gap-3 p-2 border rounded cursor-pointer hover:bg-muted/50 ${filesPreviewUrl===f.url ? 'ring-1 ring-primary' : ''}`}
                          onClick={() => {
                            setFilesPreviewUrl(f.url);
                            setArchivoEnUrl(f.name);
                            setFilesPreviewType(fType);
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {fType === 'image' ? (
                              <img src={f.url} alt={f.name} className="w-14 h-14 object-cover rounded border" />
                            ) : (
                              <div className="w-14 h-14 rounded border flex items-center justify-center text-xs text-muted-foreground bg-muted/30">
                                {fType === 'pdf' ? 'PDF' : fType === 'docx' ? 'DOCX' : 'FILE'}
                              </div>
                            )}
                            <span className="truncate" title={f.name}>{f.name}</span>
                          </div>
                          <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border hover:bg-muted/50 pointer-coarse:min-h-11 pointer-coarse:px-3" onClick={(e)=> e.stopPropagation()}>
                            <ExternalLink className="w-3.5 h-3.5" /> Abrir
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="md:col-span-2 min-h-[300px] max-h-[75vh] overflow-hidden border rounded flex flex-col bg-background hoja:max-h-none">
                  {filesPreviewUrl ? (
                    filesPreviewType === 'pdf' ? (
                      <iframe src={`${filesPreviewUrl}#toolbar=1`} className="w-full h-[75vh] hoja:h-[70dvh]" />
                    ) : (
                      <div className="flex-1 flex items-center justify-center">
                        <div className="text-center p-6">
                          <FileText className="w-14 h-14 mx-auto mb-3 text-muted-foreground" />
                          <div className="text-sm text-muted-foreground mb-3">
                            Vista previa no disponible. Usa "Abrir" para verlo en una nueva pestaña.
                          </div>
                          <a href={filesPreviewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded border hover:bg-muted/50 pointer-coarse:min-h-11">
                            Abrir
                          </a>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="text-sm text-muted-foreground p-4">Selecciona un archivo para visualizarlo.</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-muted-foreground">Buscar por cotización o nombre</label>
            <input
              type="text"
              value={cotSearch}
              onChange={(e)=> setCotSearch(e.target.value)}
              placeholder="Ej: 112047 o REDITOS"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm pointer-coarse:h-11"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-muted-foreground">Estado</label>
            <select
              value={estadoFilter}
              onChange={(e)=> setEstadoFilter(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm pointer-coarse:h-11"
            >
              <option value="">Todos</option>
              {estados.map((es: string) => <option key={es} value={es}>{es}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm text-muted-foreground">Prestador</label>
            <input
              type="text"
              list="prestadores-list"
              value={prestadorFilter}
              onChange={(e)=> setPrestadorFilter(e.target.value)}
              placeholder="Escribe para buscar o selecciona"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm pointer-coarse:h-11"
            />
            <datalist id="prestadores-list">
              {prestadores.map((pr: string) => (
                <option key={pr} value={pr} />
              ))}
            </datalist>
          </div>
        </div>
        <div className="mt-3 flex justify-end gap-2 movil:flex-wrap">
          <button
            type="button"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-input bg-background hover:bg-muted/50 pointer-coarse:min-h-11"
            onClick={() => almacenPlantillaActas.abrirGestion()}
            title="Cambiar el mensaje de WhatsApp para prestadores en todas las actas"
          >
            <MessageCircle className="w-4 h-4" /> Plantilla WhatsApp
          </button>
          <button
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md border border-input bg-background hover:bg-muted/50 pointer-coarse:min-h-11"
            onClick={() => { setAddError(null); setAddModalOpen(true); }}
          >
            <Plus className="w-4 h-4" /> Agregar manualmente
          </button>
        </div>
      </section>
      <GestionPlantillaWhatsApp tipo="actas" />

      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setAddModalOpen(false)} />
          <div className="relative w-[90vw] max-w-[500px] bg-card text-foreground border rounded-xl shadow-2xl p-5 hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto movil-md:p-4">
            <div className="flex items-center justify-between mb-4 movil-md:gap-2">
              <h4 className="text-lg font-semibold movil-md:min-w-0 movil-md:break-words movil-md:text-base">Agregar Relatoría Manualmente</h4>
              <button className="text-sm px-2 py-1 rounded bg-muted hover:bg-muted/70 pointer-coarse:grid pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:shrink-0 pointer-coarse:place-items-center" onClick={() => setAddModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="flex flex-col gap-1 relative">
                <label className="text-sm font-medium">Buscar cotización con Relatoría Acta <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="Buscar por número de COT o nombre..."
                  value={addSearchQuery}
                  onChange={(e) => {
                    setAddSearchQuery(e.target.value);
                    if (!e.target.value.trim()) {
                      setAddForm({ cot_id: '', nombre: '', start_dt: '' });
                    }
                  }}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm pointer-coarse:h-11"
                />
                {addSearchLoading && (
                  <div className="text-xs text-muted-foreground mt-1">Buscando...</div>
                )}
                {addSearchResults.length > 0 && !addForm.cot_id && (
                  <div className="absolute top-full left-0 right-0 z-10 mt-1 max-h-48 overflow-y-auto rounded-md border border-input bg-card shadow-lg">
                    {addSearchResults.map((r) => (
                      <button
                        key={r.cot_id}
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 border-b border-border last:border-0 pointer-coarse:min-h-11"
                        onClick={() => {
                          const cotId = r.cot_id.toUpperCase().startsWith('COT-') ? r.cot_id.toUpperCase() : `COT-${r.cot_id.toUpperCase()}`;
                          let startDt = '';
                          if (r.fechaPrimera) {
                            const raw = r.fechaPrimera.trim();
                            const m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(raw);
                            if (m) {
                              const dd = m[1].padStart(2, '0');
                              const mm = m[2].padStart(2, '0');
                              startDt = `${m[3]}-${mm}-${dd}`;
                            }
                          }
                          setAddForm({ cot_id: cotId, nombre: r.nombre, start_dt: startDt });
                          setAddSearchQuery(`${r.cot_id} - ${r.nombre}`);
                          setAddSearchResults([]);
                        }}
                      >
                        <span className="font-medium">{r.cot_id}</span>
                        <span className="text-muted-foreground ml-2">— {r.nombre}</span>
                      </button>
                    ))}
                  </div>
                )}
                {addForm.cot_id && (
                  <div className="flex items-center gap-2 mt-1 text-sm text-green-700 bg-green-50 border border-green-200 rounded p-2">
                    <span className="font-medium">{addForm.cot_id}</span> — {addForm.nombre}
                    <button
                      type="button"
                      className="ml-auto text-xs text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:px-2"
                      onClick={() => {
                        setAddForm({ cot_id: '', nombre: '', start_dt: '' });
                        setAddSearchQuery('');
                      }}
                    >
                      Cambiar
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-medium">Fecha de Asamblea <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  value={addForm.start_dt}
                  onChange={(e) => setAddForm((f) => ({ ...f, start_dt: e.target.value }))}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm pointer-coarse:h-11"
                />
              </div>
              {addError && (
                <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{addError}</div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  className="px-4 py-2 text-sm rounded-md border border-input bg-background hover:bg-muted/50 pointer-coarse:min-h-11"
                  onClick={() => setAddModalOpen(false)}
                  disabled={addLoading}
                >
                  Cancelar
                </button>
                <button
                  className="px-4 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 pointer-coarse:min-h-11"
                  onClick={handleAddManual}
                  disabled={addLoading}
                >
                  {addLoading ? 'Guardando...' : 'Agregar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-card rounded-lg border border-border">
        <div className="w-full overflow-x-auto">
          {loading && (<div className="p-3 text-sm text-muted-foreground">Cargando actas...</div>)}
          {error && (<div className="p-3 text-sm text-red-600">{error}</div>)}
          <table className="w-full table-auto border-collapse min-w-[1400px] tabla-tarjetas movil-md:min-w-0! movil-md:p-3" aria-busy={loading}>
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-4 font-semibold break-words">COTIZACIÓN</th>
                <th className="text-left p-4 font-semibold min-w-[320px] whitespace-normal break-words">Nombre</th>
                <th className="text-left p-4 font-semibold">
                  <span className="leading-tight">Fecha de<br/>Asamblea</span>
                </th>
                <th className="text-left p-4 font-semibold">
                  <span className="leading-tight">Fecha en que se<br/>manda hacer</span>
                </th>
                <th className="text-left p-4 font-semibold">Duración del audio</th>
                <th className="text-left p-4 font-semibold">Prestador</th>
                <th className="text-left p-4 font-semibold">Fecha de<br/>entrega<br/>estimada</th>
                <th className="text-left p-4 font-semibold">Fecha de<br/>entrega<br/>del prestador</th>
                <th className="text-left p-4 font-semibold">Estado</th>
                <th className="text-left p-4 font-semibold">Fecha que<br/>se sube<br/>al drive</th>
                <th className="text-left p-4 font-semibold">Archivos</th>
                <th className="text-left p-4 font-semibold">WhatsApp</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="p-6 text-center text-muted-foreground" colSpan={12}>Cargando actas...</td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td className="p-6 text-center text-muted-foreground" colSpan={12}>No hay actas para {year}</td>
                </tr>
              ) : (
                pageRows.map((acta: any) => (
                <tr key={acta.id} className={`border-b border-border hover:bg-muted/50 ${(() => { const rowCotId = normalizeCotId(String(acta.cotizacion || acta.id)); return rowCotId === highlightCotId ? 'ring-2 ring-primary/60 animate-pulse' : ''; })()}`}>
                  <td className="p-4 font-medium break-words movil-md:text-base movil-md:font-semibold">
                    {String(acta.cotizacion || '').replace(/^COT-/i, '')}
                  </td>
                  <td data-label="" className="p-4 min-w-[320px] whitespace-normal break-words overflow-hidden movil-md:min-w-0" title={acta.nombre}>{acta.nombre}</td>
                  <td data-label="Fecha de asamblea" className="p-4 break-words">{formatFechaLargaEs(acta.fechaAsamblea)}</td>
                  <td data-label="Se manda hacer" className="p-4 break-words movil-md:flex-wrap">
                    <input
                      type="date"
                      className="px-2 py-1 text-sm border rounded w-full disabled:opacity-60 pointer-coarse:min-h-11 movil-md:w-auto movil-md:min-w-0 movil-md:flex-1"
                      value={(() => { const d = parseMaybeYmdLocal(acta.fechaMandaHacer as any); return d ? toLocalYmd(d) : ''; })()}
                      onChange={(e) => {
                        const nuevaFecha = e.target.value || null;
                        updateField(String(acta.id), 'fechaMandaHacer', nuevaFecha);
                        recalcFechaEntrega(String(acta.id), acta.duracionAudio, nuevaFecha);
                      }}
                      disabled={editingField?.id === String(acta.id) && editingField?.field === 'fechaMandaHacer'}
                    />
                    <div className="text-xs text-muted-foreground mt-1 movil-md:basis-full movil-md:mt-0">{formatFechaLargaEs(acta.fechaMandaHacer)}</div>
                  </td>
                  <td data-label="Duración del audio" className="p-4 break-words">
                    <div className="flex gap-1 items-center">
                      <select
                        className="px-2 py-1 text-sm border rounded disabled:opacity-60 pointer-coarse:min-h-11"
                        value={(() => {
                          const match = /(\d+)\s*h/i.exec(acta.duracionAudio || '');
                          return match ? match[1] : '0';
                        })()}
                        onChange={(e) => {
                          const horas = e.target.value;
                          const minMatch = /(\d+)\s*min/i.exec(acta.duracionAudio || '');
                          const minutos = minMatch ? minMatch[1] : '0';
                          const newVal = `${horas}h ${minutos}min`;
                          updateField(String(acta.id), 'duracionAudio', newVal);
                          recalcFechaEntrega(String(acta.id), newVal, acta.fechaMandaHacer);
                        }}
                        disabled={editingField?.id === String(acta.id) && editingField?.field === 'duracionAudio'}
                      >
                        {Array.from({ length: 24 }, (_, i) => (
                          <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                        ))}
                      </select>
                      <span className="text-sm">h</span>
                      <select
                        className="px-2 py-1 text-sm border rounded disabled:opacity-60 pointer-coarse:min-h-11"
                        value={(() => {
                          const match = /(\d+)\s*min/i.exec(acta.duracionAudio || '');
                          return match ? match[1] : '0';
                        })()}
                        onChange={(e) => {
                          const minutos = e.target.value;
                          const hMatch = /(\d+)\s*h/i.exec(acta.duracionAudio || '');
                          const horas = hMatch ? hMatch[1] : '0';
                          const newVal = `${horas}h ${minutos}min`;
                          updateField(String(acta.id), 'duracionAudio', newVal);
                          recalcFechaEntrega(String(acta.id), newVal, acta.fechaMandaHacer);
                        }}
                        disabled={editingField?.id === String(acta.id) && editingField?.field === 'duracionAudio'}
                      >
                        {Array.from({ length: 60 }, (_, i) => (
                          <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                        ))}
                      </select>
                      <span className="text-sm">min</span>
                    </div>
                  </td>
                  <td data-label="Prestador" className="p-4 break-words">{acta.prestador || ''}</td>
                  <td data-label="Entrega estimada (calculada)" className="p-4 break-words" title="Calculado automáticamente según duración y fecha manda hacer">
                    {formatFechaLargaEs(acta.fechaEntregaEstimada)}
                  </td>
                  <td data-label="Entrega del prestador" className="p-4 break-words">
                    {(() => {
                      const cotId = normalizeCotId(String(acta.cotizacion || acta.id));
                      const d = preactaUploadDates[cotId] || (acta.fechaEntregaPrestador ? new Date(acta.fechaEntregaPrestador) : null);
                      if (d) return formatFechaLargaEs(d);
                      return (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
                          Sin PREACTA
                        </span>
                      );
                    })()}
                  </td>
                  <td data-label="Estado" className="p-4 break-words">
                    <select
                      className={`px-2 py-1 rounded-full text-xs font-medium border ${statusClass(acta.estado)} disabled:opacity-60 pointer-coarse:min-h-11`}
                      value={String(acta.estado || '')}
                      onChange={(e) => updateEstado(String(acta.id), e.target.value as EstadoType)}
                      disabled={updatingEstadoId === String(acta.id)}
                    >
                      <option value="">—</option>
                      {STATUS_OPTS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </td>
                  <td data-label="Subida al drive" className="p-4 break-words movil-md:flex-wrap">
                    <input
                      type="date"
                      className="px-2 py-1 text-sm border rounded w-full disabled:opacity-60 pointer-coarse:min-h-11 movil-md:w-auto movil-md:min-w-0 movil-md:flex-1"
                      value={(() => { const d = parseMaybeYmdLocal(acta.fechaSubidaDrive as any); return d ? toLocalYmd(d) : ''; })()}
                      onChange={(e) => {
                        const nuevaFecha = e.target.value || null;
                        updateField(String(acta.id), 'fechaSubidaDrive', nuevaFecha);
                      }}
                      disabled={editingField?.id === String(acta.id) && editingField?.field === 'fechaSubidaDrive'}
                    />
                    <div className="text-xs text-muted-foreground mt-1 movil-md:basis-full movil-md:mt-0">{formatFechaLargaEs(acta.fechaSubidaDrive as any)}</div>
                  </td>
                  <td data-label="Archivos" className="p-4">
                    <button
                      className="inline-flex items-center gap-1 px-2 py-1 text-sm rounded border border-border hover:bg-muted/50 pointer-coarse:min-h-11 pointer-coarse:px-3"
                      onClick={() => openFilesModal(String(acta.cotizacion || acta.id))}
                      title="Ver archivos"
                    >
                      <FileText className="w-4 h-4" /> Ver
                    </button>
                  </td>
                  <td data-label="WhatsApp" className="p-4">
                    <button
                      className="inline-flex items-center gap-1 px-2 py-1 text-sm rounded border border-border hover:bg-muted/50 pointer-coarse:min-h-11 pointer-coarse:px-3"
                      onClick={() => openWhatsappModal(acta)}
                      title="Abrir mensaje de WhatsApp"
                    >
                      <MessageSquare className="w-4 h-4" /> WhatsApp
                    </button>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {whatsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setWhatsModalOpen(false)} />
            <div className="relative w-[90vw] max-w-[800px] max-h-[85vh] bg-card text-foreground border rounded-xl shadow-2xl p-5 hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto movil-md:p-4">
              <div className="flex items-center justify-between mb-3 movil-md:gap-2">
                <h4 className="text-lg font-semibold movil-md:min-w-0 movil-md:break-words movil-md:text-base">{whatsModalTitle}</h4>
                <button className="text-sm px-2 py-1 rounded bg-muted hover:bg-muted/70 pointer-coarse:grid pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:shrink-0 pointer-coarse:place-items-center" onClick={() => setWhatsModalOpen(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <label className="text-sm text-muted-foreground">Mensaje (editable)</label>
                <textarea
                  className="w-full h-[300px] text-sm border rounded p-3 bg-background hoja:h-[45dvh]"
                  value={whatsMessage}
                  onChange={(e) => { setWhatsMessage(e.target.value); setWhatsEditado(true); }}
                />
                <div className="flex items-center gap-3 movil:flex-wrap">
                  <button
                    className={`inline-flex items-center gap-2 px-3 py-2 text-sm rounded border hover:bg-muted/50 ${copyFeedback === 'ok' ? 'bg-green-100 text-green-800' : ''} ${copyFeedback === 'error' ? 'bg-red-100 text-red-800' : ''} pointer-coarse:min-h-11`}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(whatsMessage);
                        setCopyFeedback('ok');
                        setTimeout(() => setCopyFeedback('idle'), 2000);
                      } catch {
                        setCopyFeedback('error');
                        setTimeout(() => setCopyFeedback('idle'), 2500);
                      }
                    }}
                    disabled={copyFeedback === 'ok'}
                    title={copyFeedback === 'ok' ? 'Copiado' : (copyFeedback === 'error' ? 'Error' : 'Copiar al portapapeles')}
                  >
                    <Clipboard className="w-4 h-4" /> {copyFeedback === 'ok' ? 'Copiado' : (copyFeedback === 'error' ? 'Error' : 'Copiar')}
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded border hover:bg-muted/50 pointer-coarse:min-h-11"
                    onClick={() => almacenPlantillaActas.abrirGestion()}
                    title="Cambiar el texto base de este mensaje para todas las actas"
                  >
                    <PencilLine className="w-4 h-4" /> Editar plantilla
                  </button>
                </div>
                <div className="text-xs text-muted-foreground">Puedes pegar el mensaje en WhatsApp Web o móvil. Recuerda agregar el link al final del mensaje.</div>
              </div>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between p-3 border-t border-border text-sm movil:flex-wrap movil:gap-2">
          <div>
            Mostrando {showingStart}–{showingEnd} de {total}
          </div>
          <div className="flex items-center gap-2 movil:flex-wrap">
            <button
              className="h-9 px-3 rounded-md border border-input bg-background disabled:opacity-50 pointer-coarse:h-11"
              disabled={currentPage <= 1 || loading}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                setPageInput("");
              }}
            >
              Anterior
            </button>
            <div className="flex items-center gap-1">
              <span>Página</span>
              <input
                type="number"
                min="1"
                max={totalPages}
                value={pageInput || currentPage}
                onChange={(e) => setPageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const newPage = parseInt((e.target as HTMLInputElement).value, 10);
                    if (newPage >= 1 && newPage <= totalPages) {
                      setPage(newPage);
                      setPageInput("");
                    }
                  }
                }}
                onBlur={(e) => {
                  const newPage = parseInt((e.target as HTMLInputElement).value, 10);
                  if (newPage >= 1 && newPage <= totalPages) {
                    setPage(newPage);
                  }
                  setPageInput("");
                }}
                className="w-16 h-9 px-2 text-center border border-input rounded-md bg-background pointer-coarse:h-11"
                disabled={loading}
              />
              <span>de {totalPages}</span>
            </div>
            <button
              className="h-9 px-3 rounded-md border border-input bg-background disabled:opacity-50 pointer-coarse:h-11"
              disabled={currentPage >= totalPages || loading}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                setPageInput("");
              }}
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}