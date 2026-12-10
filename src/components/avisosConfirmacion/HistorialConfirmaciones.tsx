"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  ExternalLink,
  History,
  Loader2,
  MessageSquareText,
  MousePointerClick,
  RefreshCw,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { diaColombia } from "@/lib/hora-colombia";
import type { EstadoAvisosConfirmacion } from "@/hooks/useAvisosConfirmacion";
import {
  AREAS_AVISO,
  type AperturaArea,
  type AvisoHistorial,
  type FiltroHistorial,
  type OrigenClic,
  type RespuestaHistorial,
} from "@/lib/avisos-confirmacion/tipos";
import { capitalizar, diaCortoTexto, fechaHoraTexto, horaTexto } from "@/lib/avisos-confirmacion/formato";

const ORIGEN_TEXTO: Record<OrigenClic, string> = {
  toast: "desde el aviso emergente",
  campana: "desde la campana",
  historial: "desde el historial",
  calendario: "desde el calendario",
};

function momentoTexto(iso: string, referencia: string, conSegundos = false): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "—";
  const hora = horaTexto(fecha, conSegundos);
  if (diaColombia(fecha) === diaColombia(new Date(referencia))) return hora;
  const dia = fecha.toLocaleDateString("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "2-digit" });
  return `${dia} ${hora}`;
}

function CeldaArea({ apertura, referencia, etiqueta }: { apertura?: AperturaArea; referencia: string; etiqueta: string }) {
  if (!apertura) {
    return (
      <td className="px-3 py-3 align-top" data-label={etiqueta}>
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-zinc-300 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          <CircleDashed className="h-3 w-3" />
          Sin abrir
        </span>
      </td>
    );
  }
  return (
    <td className="px-3 py-3 align-top" data-label={etiqueta}>
      <div className="flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-400 movil-md:ml-auto">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span className="max-w-[130px] truncate pointer-coarse:max-w-none pointer-coarse:whitespace-normal" title={apertura.nombre ?? undefined}>
          {apertura.mia ? "Tú" : apertura.nombre ?? "—"}
        </span>
      </div>
      <div className="pl-[18px] text-[11px] text-muted-foreground movil-md:pl-0">{momentoTexto(apertura.en, referencia)}</div>
    </td>
  );
}

function DetalleClics({ aviso, etiqueta }: { aviso: AvisoHistorial; etiqueta: (area: AvisoHistorial["clics"][number]["area"]) => string }) {
  const vistas = new Set<string>();
  return (
    <div className="rounded-lg border border-border bg-card p-3 movil-md:min-w-0 movil-md:flex-1">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold">
          <MousePointerClick className="h-4 w-4" />
          Todos los clics ({aviso.clics.length})
        </span>
        {aviso.comentario && (
          <span className="inline-flex max-w-[620px] items-start gap-1 text-[11px] text-muted-foreground">
            <MessageSquareText className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>Comentario de la confirmación: {aviso.comentario}</span>
          </span>
        )}
      </div>
      {aviso.clics.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">Nadie le ha dado clic todavía.</p>
      ) : (
        <div className="grid grid-cols-[150px_180px_130px_1fr] gap-x-3 gap-y-1 text-[12px] movil-md:grid-cols-[auto_minmax(0,1fr)]">
          {aviso.clics.map((clic, indice) => {
            const primero = !vistas.has(clic.area);
            vistas.add(clic.area);
            return (
              <React.Fragment key={`${clic.en}-${indice}`}>
                <span className="tabular-nums text-muted-foreground">{momentoTexto(clic.en, aviso.confirmadoEn, true)}</span>
                <span className="truncate font-medium">{clic.mio ? "Tú" : clic.nombre ?? "—"}</span>
                <span className="truncate">{etiqueta(clic.area)}</span>
                <span className="text-muted-foreground movil-md:mb-1.5">
                  {ORIGEN_TEXTO[clic.origen]}
                  {primero && (
                    <span className="ml-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-px text-[10px] font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                      primero de {etiqueta(clic.area)}
                    </span>
                  )}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ModalHistorial({ onCerrar, onAbrir }: { onCerrar: () => void; onAbrir: (aviso: AvisoHistorial) => void }) {
  const { getNombreMenu } = usePermissions();
  const idTitulo = useId();
  const [busqueda, setBusqueda] = useState("");
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<FiltroHistorial>("todas");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);
  const [datos, setDatos] = useState<RespuestaHistorial | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandidos, setExpandidos] = useState<Set<number>>(() => new Set());
  const pedido = useRef(0);
  const [enfoqueAutomatico] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setQ(busqueda.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(temporizador);
  }, [busqueda]);

  useEffect(() => {
    const n = ++pedido.current;
    setCargando(true);
    setError(null);
    const params = new URLSearchParams({ filtro, pagina: String(pagina) });
    if (q) params.set("q", q);
    if (desde) params.set("desde", desde);
    if (hasta) params.set("hasta", hasta);
    fetchPanel(`/api/avisos-confirmacion/historial?${params.toString()}`, { cache: "no-store" })
      .then((res) => jsonOError<RespuestaHistorial>(res, "No se pudo cargar el historial"))
      .then((json) => {
        if (n === pedido.current) setDatos(json);
      })
      .catch((err: Error) => {
        if (n === pedido.current) setError(err.message || "No se pudo cargar el historial");
      })
      .finally(() => {
        if (n === pedido.current) setCargando(false);
      });
  }, [q, filtro, desde, hasta, pagina, recarga]);

  useEffect(() => {
    const alTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", alTecla);
    return () => document.removeEventListener("keydown", alTecla);
  }, [onCerrar]);

  const alternar = (id: number) =>
    setExpandidos((previos) => {
      const siguientes = new Set(previos);
      if (siguientes.has(id)) siguientes.delete(id);
      else siguientes.add(id);
      return siguientes;
    });

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.porPagina)) : 1;
  const columnas = 3 + AREAS_AVISO.length;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 sm:p-8 hoja:p-0">
      <div className="absolute inset-0 bg-black/50" onClick={onCerrar} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className="relative flex max-h-full w-full max-w-[1200px] flex-col rounded-xl border border-border bg-card text-card-foreground shadow-2xl hoja:h-dvh hoja:rounded-none hoja:border-0"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4 hoja:px-4 hoja:py-3">
          <div>
            <h2 id={idTitulo} className="flex items-center gap-2 text-lg font-semibold">
              <History className="h-5 w-5" />
              Historial de confirmaciones
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Quién abrió cada aviso, por área. Queda guardado aunque el aviso ya no esté en la campana.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar historial"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer area-tactil hoja:inline-flex hoja:size-11 hoja:shrink-0 hoja:items-center hoja:justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2.5 border-b border-border px-6 py-3 hoja:px-4">
          <label className="flex min-w-[260px] flex-1 flex-col gap-1 text-xs text-muted-foreground movil:min-w-0 movil:basis-full">
            Buscar
            <span className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
              <input
                type="search"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="COT, cliente o persona…"
                autoFocus={enfoqueAutomatico}
                className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 pointer-coarse:h-11"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground movil:basis-full">
            Mostrar
            <select
              value={filtro}
              onChange={(evento) => {
                setFiltro(evento.target.value as FiltroHistorial);
                setPagina(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground cursor-pointer pointer-coarse:h-11"
            >
              <option value="todas">Todas las confirmaciones</option>
              <option value="sin-abrir">Sin abrir en alguna área</option>
              {AREAS_AVISO.map((area) => (
                <option key={area} value={`sin-abrir:${area}`}>
                  Sin abrir en {getNombreMenu(area)}
                </option>
              ))}
              <option value="deshechas">Confirmaciones deshechas</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground movil:min-w-0 movil:flex-1">
            Desde
            <input
              type="date"
              value={desde}
              max={hasta || undefined}
              onChange={(evento) => {
                setDesde(evento.target.value);
                setPagina(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground pointer-coarse:h-11"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground movil:min-w-0 movil:flex-1">
            Hasta
            <input
              type="date"
              value={hasta}
              min={desde || undefined}
              onChange={(evento) => {
                setHasta(evento.target.value);
                setPagina(1);
              }}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground pointer-coarse:h-11"
            />
          </label>
          <button
            type="button"
            onClick={() => setRecarga((n) => n + 1)}
            title="Actualizar"
            aria-label="Actualizar historial"
            className="flex h-9 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm hover:bg-muted cursor-pointer area-tactil pointer-coarse:h-11"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="min-h-[200px] flex-1 overflow-auto px-3">
          {error ? (
            <div className="px-3 py-8 text-center text-sm text-red-600 dark:text-red-400">{error}</div>
          ) : !datos ? (
            <div className="flex items-center justify-center gap-2 px-3 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando historial…
            </div>
          ) : datos.avisos.length === 0 ? (
            <div className="px-3 py-10 text-center text-sm text-muted-foreground">
              No hay confirmaciones que coincidan con la búsqueda.
            </div>
          ) : (
            <table className={`w-full text-left ${cargando ? "opacity-60" : ""} tabla-tarjetas`}>
              <thead className="sticky top-0 z-10 bg-card">
                <tr className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2.5 font-medium">Confirmación</th>
                  <th className="px-3 py-2.5 font-medium">Cotización</th>
                  {AREAS_AVISO.map((area) => (
                    <th key={area} className="px-3 py-2.5 font-medium whitespace-nowrap">
                      {getNombreMenu(area)}
                    </th>
                  ))}
                  <th className="w-px px-2 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {datos.avisos.map((aviso) => {
                  const abierta = expandidos.has(aviso.id);
                  const deshecha = !!aviso.deshechoEn;
                  const detalleServicio = [capitalizar(aviso.servicio), diaCortoTexto(aviso.fechaServicio)].filter(Boolean).join(" · ");
                  return (
                    <React.Fragment key={aviso.id}>
                      <tr className={`border-t border-border ${abierta ? "bg-muted/40" : ""}`}>
                        <td className="whitespace-nowrap px-3 py-3 align-top movil-md:relative movil-md:flex-col movil-md:before:absolute movil-md:before:left-0 movil-md:before:top-0" data-label="Confirmación">
                          <div className="text-[12px] font-medium movil-md:max-w-[60%] movil-md:self-end">{fechaHoraTexto(aviso.confirmadoEn)}</div>
                          <div className="text-[11px] text-muted-foreground movil-md:-mt-2.5 movil-md:max-w-[60%] movil-md:self-end">por {aviso.confirmadoPor ?? "—"}</div>
                        </td>
                        <td className="px-3 py-3 align-top movil-md:relative movil-md:order-first movil-md:flex-col movil-md:before:absolute movil-md:before:left-0 movil-md:before:top-0" data-label="Cotización">
                          <div className={`text-[13px] font-semibold movil-md:max-w-[60%] movil-md:self-end ${deshecha ? "line-through decoration-red-500/70" : ""}`}>
                            {aviso.cotizacion}
                          </div>
                          <div className={`text-[12px] leading-snug movil-md:-mt-2.5 movil-md:max-w-[60%] movil-md:self-end ${deshecha ? "text-muted-foreground" : ""}`}>
                            {aviso.cliente ?? "—"}
                          </div>
                          {detalleServicio && <div className="text-[11px] text-muted-foreground movil-md:-mt-2.5 movil-md:max-w-[60%] movil-md:self-end">{detalleServicio}</div>}
                        </td>
                        {deshecha ? (
                          <td colSpan={AREAS_AVISO.length} className="px-3 py-3 align-top movil-md:relative movil-md:flex-col movil-md:before:absolute movil-md:before:left-0 movil-md:before:top-0" data-label="Estado">
                            <div className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[12px] font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 movil-md:max-w-[60%] movil-md:self-end">
                              <Undo2 className="h-3.5 w-3.5" />
                              Confirmación deshecha{aviso.deshechoPor ? ` por ${aviso.deshechoPor}` : ""} ·{" "}
                              {fechaHoraTexto(aviso.deshechoEn)}
                            </div>
                            <div className="mt-1 text-[11px] text-muted-foreground movil-md:-mt-2.5 movil-md:max-w-[60%] movil-md:self-end">
                              Se retiró de todas las campanas.
                              {aviso.clics.length > 0 ? " Despliega la fila para ver quién la abrió antes." : ""}
                            </div>
                          </td>
                        ) : (
                          AREAS_AVISO.map((area) => (
                            <CeldaArea key={area} apertura={aviso.aperturas[area]} referencia={aviso.confirmadoEn} etiqueta={getNombreMenu(area)} />
                          ))
                        )}
                        <td className="whitespace-nowrap px-2 py-3 text-right align-top" data-label="Acciones">
                          <button
                            type="button"
                            onClick={() => onAbrir(aviso)}
                            title="Abrir la cotización en tu área"
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium hover:bg-muted cursor-pointer area-tactil movil-md:ml-auto"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Abrir
                          </button>
                          <button
                            type="button"
                            onClick={() => alternar(aviso.id)}
                            title={abierta ? "Ocultar los clics" : "Ver todos los clics"}
                            aria-label={abierta ? "Ocultar los clics" : "Ver todos los clics"}
                            aria-expanded={abierta}
                            className="ml-1 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer area-tactil"
                          >
                            {abierta ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </button>
                        </td>
                      </tr>
                      {abierta && (
                        <tr className="bg-muted/40">
                          <td colSpan={columnas} className="px-3 pb-4 pt-0">
                            <DetalleClics aviso={aviso} etiqueta={(area) => getNombreMenu(area)} />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-3 text-sm text-muted-foreground hoja:px-4">
          <span>
            {datos ? `${datos.total} ${datos.total === 1 ? "confirmación" : "confirmaciones"}` : ""}
            {datos && paginas > 1 ? ` · página ${datos.pagina} de ${paginas}` : ""}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!datos || datos.pagina <= 1 || cargando}
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              className="rounded-md border border-border px-3 py-1 text-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer area-tactil"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={!datos || datos.pagina >= paginas || cargando}
              onClick={() => setPagina((p) => p + 1)}
              className="rounded-md border border-border px-3 py-1 text-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer area-tactil"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HistorialConfirmaciones({ estado }: { estado: EstadoAvisosConfirmacion }) {
  const { historialAbierto, setHistorialAbierto, abrir, area } = estado;
  if (!historialAbierto || !area) return null;
  return (
    <ModalHistorial
      onCerrar={() => setHistorialAbierto(false)}
      onAbrir={(aviso) => {
        setHistorialAbierto(false);
        abrir(aviso, "historial");
      }}
    />
  );
}
