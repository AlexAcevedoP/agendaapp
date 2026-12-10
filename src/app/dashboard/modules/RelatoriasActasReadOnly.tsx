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
import { FileText, X, ExternalLink } from "lucide-react";

export default function RelatoriasActasReadOnly() {
  const [year, setYear] = useEstadoSesion<number>("actas:anio", () => new Date().getFullYear());
  const pageSize = 20;
  const [page, setPage] = useEstadoSesion<number>("actas:pagina", 1);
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
      const abortTimer = setTimeout(() => ctrl.abort(), 3000);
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
          const lower = (first.name || first.url).toLowerCase();
          if (/\.(png|jpe?g|gif|webp|bmp|tiff|svg)$/.test(lower)) setFilesPreviewType('image');
          else if (/\.pdf$/.test(lower)) setFilesPreviewType('pdf');
          else if (/\.(doc|docx)$/.test(lower)) setFilesPreviewType('docx');
          else setFilesPreviewType('other');
          setFilesPreviewUrl(first.url);
          clearTimeout(safetyTimer);
          return;
        }
      }
      try {
        const folder = `Reports/${cotId}/`;
        const folderRef = storageRef(storage, folder);
        const listing = await Promise.race([
          listAll(folderRef),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
        ]) as any;
        const re = /preacta/i;
        const urls = await Promise.all(listing.items.filter((it: any) => re.test(it.name)).map(async (it: any) => {
          try {
            const url = await Promise.race([
              getDownloadURL(it),
              new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
            ]);
            return { name: it.name, url };
          } catch { return null; }
        }));
        const mapped = urls.filter(Boolean) as Array<{ name: string; url: string }>;
        setFilesModalItems(mapped);
        if (mapped.length > 0) {
          const first = mapped[0];
          const lower = (first.name || first.url).toLowerCase();
          if (/\.(png|jpe?g|gif|webp|bmp|tiff|svg)$/.test(lower)) setFilesPreviewType('image');
          else if (/\.pdf$/.test(lower)) setFilesPreviewType('pdf');
          else if (/\.(doc|docx)$/.test(lower)) setFilesPreviewType('docx');
          else setFilesPreviewType('other');
          setFilesPreviewUrl(first.url);
        }
      } catch {}
    } finally {
      clearTimeout(safetyTimer);
      setFilesModalLoading(false);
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

  React.useEffect(() => {
    const loadEstados = async () => {
      try {
        const res = await fetch('/api/relatorias?year=' + year + '&pageSize=1000');
        if (res.ok) {
          const json = await res.json();
          const events: any[] = json?.events || [];
          const allEstados = Array.from(new Set(events.map((a: any) => String(a.estado || "")).filter(Boolean)));
        }
      } catch (err) {
        console.error('Error cargando estados:', err);
      }
    };
    loadEstados();
  }, [year]);

  const allBase: any[] = rowsApi.length > 0 ? rowsApi : (actasData as any);
  const estados = Array.from(new Set(allBase.map(a => String(a.estado || "")).filter(Boolean)));
  const prestadores = Array.from(new Set(allBase.map(a => String(a.prestador || "")).filter(Boolean)));

  const filtrosAntes = React.useRef<string | null>(null);
  React.useEffect(() => {
    const ahora = JSON.stringify([year, cotSearch, estadoFilter, prestadorFilter]);
    if (filtrosAntes.current !== null && filtrosAntes.current !== ahora) { setPage(1); }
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
          Object.assign(batchData, json?.data || {});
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
    const lower = (target.name || target.url).toLowerCase();
    if (/\.(png|jpe?g|gif|webp|bmp|tiff|svg)$/.test(lower)) setFilesPreviewType('image');
    else if (/\.pdf$/.test(lower)) setFilesPreviewType('pdf');
    else if (/\.(doc|docx)$/.test(lower)) setFilesPreviewType('docx');
    else setFilesPreviewType('other');
    setFilesPreviewUrl(target.url);
    setPendingSelectFileName("");
  }, [filesModalOpen, filesModalItems, pendingSelectFileName]);

  React.useEffect(() => {
    if (!filesModalOpen) return;
    if (typeof document === 'undefined') return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [filesModalOpen]);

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
      </section>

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
                      const isImg = /\.(png|jpe?g|gif|webp|bmp|tiff|svg)$/i.test(f.name || f.url);
                      const isPdf = /\.pdf$/i.test(f.name || f.url);
                      const isDoc = /\.(doc|docx)$/i.test(f.name || f.url);
                      return (
                        <li key={idx} className={`flex items-center justify-between gap-3 p-2 border rounded cursor-pointer hover:bg-muted/50 ${filesPreviewUrl===f.url ? 'ring-1 ring-primary' : ''}`}
                          onClick={() => {
                            setFilesPreviewUrl(f.url);
                            setArchivoEnUrl(f.name);
                            if (isImg) setFilesPreviewType('image');
                            else if (isPdf) setFilesPreviewType('pdf');
                            else if (isDoc) setFilesPreviewType('docx');
                            else setFilesPreviewType('other');
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {isImg ? (
                              <img src={f.url} alt={f.name} className="w-14 h-14 object-cover rounded border" />
                            ) : (
                              <div className="w-14 h-14 rounded border flex items-center justify-center text-xs text-muted-foreground bg-muted/30">
                                {isPdf ? 'PDF' : isDoc ? 'DOCX' : 'FILE'}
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
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="p-6 text-center text-muted-foreground" colSpan={11}>Cargando actas...</td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td className="p-6 text-center text-muted-foreground" colSpan={11}>No hay actas para {year}</td>
                </tr>
              ) : (
                pageRows.map((acta) => {
                const cotId = normalizeCotId(String(acta.cotizacion || acta.id));
                const isHighlighted = highlightCotId === cotId;
                return (
                <tr key={acta.id} className={`border-b border-border hover:bg-muted/50 ${isHighlighted ? 'ring-2 ring-primary/60 animate-pulse' : ''}`}>
                  <td className="p-4 font-medium break-words movil-md:text-base movil-md:font-semibold">
                    {String(acta.cotizacion || '').replace(/^COT-/i, '')}
                  </td>
                  <td data-label="" className="p-4 min-w-[320px] whitespace-normal break-words overflow-hidden movil-md:min-w-0" title={acta.nombre}>{acta.nombre}</td>
                  <td data-label="Fecha de asamblea" className="p-4 break-words">{formatFechaLargaEs(acta.fechaAsamblea)}</td>
                  <td data-label="Se manda hacer" className="p-4 break-words">{formatFechaLargaEs(acta.fechaMandaHacer)}</td>
                  <td data-label="Duración del audio" className="p-4 break-words">{acta.duracionAudio || ''}</td>
                  <td data-label="Prestador" className="p-4 break-words">{acta.prestador || ''}</td>
                  <td data-label="Entrega estimada (calculada)" className="p-4 break-words" title="Calculado automáticamente según duración y fecha manda hacer">
                    {formatFechaLargaEs(acta.fechaEntregaEstimada)}
                  </td>
                  <td data-label="Entrega del prestador" className="p-4 break-words">
                    {(() => {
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
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${statusClass(acta.estado)}`}>
                      {acta.estado || ''}
                    </span>
                  </td>
                  <td data-label="Subida al drive" className="p-4 break-words">{formatFechaLargaEs(acta.fechaSubidaDrive)}</td>
                  <td data-label="Archivos" className="p-4">
                    <button
                      className="inline-flex items-center gap-1 px-2 py-1 text-sm rounded border border-border hover:bg-muted/50 pointer-coarse:min-h-11 pointer-coarse:px-3"
                      onClick={() => openFilesModal(cotId)}
                      title="Ver archivos"
                    >
                      <FileText className="w-4 h-4" /> Ver
                    </button>
                  </td>
                </tr>
                );
                })
              )}
            </tbody>
          </table>
          
          {!loading && !error && (
            <div className="flex items-center justify-between p-4 border-t border-border movil:flex-wrap movil:gap-2">
              <div className="text-sm text-muted-foreground">
                Mostrando {showingStart} a {showingEnd} de {total} resultados
              </div>
              <div className="flex items-center gap-2 movil:flex-wrap">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="px-3 py-1 text-sm border rounded hover:bg-muted/50 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11"
                >
                  Anterior
                </button>
                <span className="text-sm text-muted-foreground">
                  Página {currentPage} de {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="px-3 py-1 text-sm border rounded hover:bg-muted/50 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
