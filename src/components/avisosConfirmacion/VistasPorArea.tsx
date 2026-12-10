"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, ChevronRight, Eye, History, MousePointerClick } from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { fechaHoraTexto } from "@/lib/avisos-confirmacion/formato";
import { useVistasCotizacion } from "@/lib/avisos-confirmacion/vistas";
import { AREAS_AVISO, type AreaAviso, type OrigenClic, type VistasCotizacion } from "@/lib/avisos-confirmacion/tipos";

const SIGLA: Record<AreaAviso, string> = {
  "agendas-asesorias": "AS",
  "agenda-rh": "RH",
  "calendario-contabilidad": "CO",
  "agendas-lectura": "LE",
  "agenda-logistica": "LO",
};

const ORIGEN: Record<OrigenClic, string> = {
  toast: "aviso emergente",
  campana: "campana",
  historial: "historial",
  calendario: "calendario",
};

const TOTAL = AREAS_AVISO.length;

function cuantas(vista: VistasCotizacion): number {
  return AREAS_AVISO.filter((a) => vista.areas[a]).length;
}

const fecha = fechaHoraTexto;

function useNombreArea() {
  const { getNombreMenu } = usePermissions();
  return useCallback((area: AreaAviso) => getNombreMenu(area), [getNombreMenu]);
}

function esTactil(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

export function FichasAreas({ vista, tamano = "md" }: { vista: VistasCotizacion; tamano?: "sm" | "md" }) {
  const nombre = useNombreArea();
  const medida = tamano === "sm" ? "h-4 min-w-5 px-0.5 text-[8px] movil-md:h-6 movil-md:min-w-7 movil-md:text-[10px]" : "h-5 min-w-6 px-1 text-[9px]";
  return (
    <span className="inline-flex flex-wrap gap-0.5">
      {AREAS_AVISO.map((area) => {
        const vio = vista.areas[area];
        return (
          <span
            key={area}
            title={`${nombre(area)}: ${vio ? `vista por ${vio.mia ? "ti" : vio.nombre ?? "—"}` : "sin ver"}`}
            className={`inline-flex ${medida} items-center justify-center rounded-full font-bold leading-none ${vio ? "bg-emerald-600 text-white" : "border border-dashed border-foreground/30 bg-white/60 text-foreground/45 dark:bg-black/20"}`}
          >
            {SIGLA[area]}
          </span>
        );
      })}
    </span>
  );
}

export function DetalleVistas({ vista }: { vista: VistasCotizacion }) {
  const nombre = useNombreArea();
  return (
    <div className="divide-y divide-border">
      {AREAS_AVISO.map((area) => {
        const vio = vista.areas[area];
        return (
          <div key={area} className="flex items-start gap-2 py-1.5">
            <span
              className={`mt-0.5 inline-flex h-5 min-w-6 shrink-0 items-center justify-center rounded-full px-1 text-[9px] font-bold ${vio ? "bg-emerald-600 text-white" : "border border-dashed border-foreground/30 text-foreground/45"}`}
            >
              {SIGLA[area]}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium">{nombre(area)}</div>
              {vio ? (
                <div className="text-[11px] text-muted-foreground">
                  {vio.mia ? "Tú" : vio.nombre ?? "—"} · {fecha(vio.en)}
                  {vio.origen ? ` · desde ${ORIGEN[vio.origen]}` : ""}
                </div>
              ) : (
                <div className="text-[11px] text-amber-700 dark:text-amber-400">Aún nadie de esta área la ha visto</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EncabezadoDetalle({ vista }: { vista: VistasCotizacion }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Eye className="h-4 w-4" aria-hidden="true" />
        Vistas tras la confirmación
      </div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">
        {vista.cotizacion} · confirmada por {vista.confirmadoPor ?? "—"} · {fecha(vista.confirmadoEn)}
      </div>
    </div>
  );
}

function PiePagina() {
  return (
    <div className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
      <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Mismo registro que el historial de la campana · sin vencimiento
    </div>
  );
}

function Flotante({ vista, ancla, onEntrar, onSalir }: { vista: VistasCotizacion; ancla: DOMRect; onEntrar: () => void; onSalir: () => void }) {
  const ancho = 330;
  const izquierda = Math.max(8, Math.min(ancla.left, window.innerWidth - ancho - 8));
  const abajo = ancla.bottom + 6;
  const arriba = window.innerHeight - abajo < 300;
  const estilo: React.CSSProperties = arriba
    ? { left: izquierda, bottom: window.innerHeight - ancla.top + 6, width: ancho }
    : { left: izquierda, top: abajo, width: ancho };
  return createPortal(
    <div
      role="tooltip"
      style={estilo}
      onMouseEnter={onEntrar}
      onMouseLeave={onSalir}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-[90] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-xl animate-in fade-in zoom-in-95 duration-150"
    >
      <EncabezadoDetalle vista={vista} />
      <div className="mt-2">
        <DetalleVistas vista={vista} />
      </div>
      <PiePagina />
    </div>,
    document.body
  );
}

function Hoja({ vista, onCerrar }: { vista: VistasCotizacion; onCerrar: () => void }) {
  useEffect(() => {
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", alTecla);
    return () => document.removeEventListener("keydown", alTecla);
  }, [onCerrar]);
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 animate-in fade-in duration-150"
      onClick={(e) => {
        e.stopPropagation();
        onCerrar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vistas tras la confirmación"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-card p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom duration-200"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted-foreground/30" />
        <EncabezadoDetalle vista={vista} />
        <div className="mt-2">
          <DetalleVistas vista={vista} />
        </div>
        <PiePagina />
        <button
          type="button"
          onClick={onCerrar}
          className="mt-3 w-full rounded-lg border border-border py-2.5 text-sm font-medium hover:bg-muted cursor-pointer"
        >
          Cerrar
        </button>
      </div>
    </div>,
    document.body
  );
}

function ConDetalle({ vista, children, className = "" }: { vista: VistasCotizacion; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ancla, setAncla] = useState<DOMRect | null>(null);
  const [hoja, setHoja] = useState(false);
  const salida = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelarSalida = () => {
    if (salida.current) clearTimeout(salida.current);
    salida.current = null;
  };
  const entrar = () => {
    cancelarSalida();
    if (esTactil() || !ref.current) return;
    setAncla(ref.current.getBoundingClientRect());
  };
  const salir = () => {
    cancelarSalida();
    salida.current = setTimeout(() => setAncla(null), 150);
  };
  useEffect(() => cancelarSalida, []);
  useEffect(() => {
    if (!ancla) return;
    const cerrar = () => setAncla(null);
    window.addEventListener("scroll", cerrar, true);
    return () => window.removeEventListener("scroll", cerrar, true);
  }, [ancla]);
  const cerrarHoja = useCallback(() => setHoja(false), []);
  return (
    <>
      <div
        ref={ref}
        className={className}
        onMouseEnter={entrar}
        onMouseLeave={salir}
        onClick={(e) => {
          if (!esTactil()) return;
          e.stopPropagation();
          setHoja(true);
        }}
      >
        {children}
      </div>
      {ancla && <Flotante vista={vista} ancla={ancla} onEntrar={cancelarSalida} onSalir={salir} />}
      {hoja && <Hoja vista={vista} onCerrar={cerrarHoja} />}
    </>
  );
}

function Contador({ vista, className = "" }: { vista: VistasCotizacion; className?: string }) {
  const n = cuantas(vista);
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${n === TOTAL ? "text-emerald-700 dark:text-emerald-400" : "text-foreground/70"} ${className}`}>
      <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Vista {n}/{TOTAL}
    </span>
  );
}

export function VistasEnTarjeta({ cotizacion, compacta = false }: { cotizacion: unknown; compacta?: boolean }) {
  const vista = useVistasCotizacion(cotizacion);
  if (!vista) return null;
  if (compacta) {
    return (
      <ConDetalle vista={vista} className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md bg-white/70 px-1 py-0.5 dark:bg-black/20 movil-md:py-1.5 movil-md:px-2">
        <Contador vista={vista} className="text-[10px] movil-md:text-xs" />
        <FichasAreas vista={vista} tamano="sm" />
      </ConDetalle>
    );
  }
  return (
    <ConDetalle vista={vista} className="mt-1.5 rounded-md bg-white/70 px-1.5 py-1 dark:bg-black/20 movil-md:px-2.5 movil-md:py-2">
      <div className="flex items-center justify-between gap-1">
        <Contador vista={vista} className="text-[10px] movil-md:text-xs" />
        <ChevronRight className="hidden h-4 w-4 opacity-60 pointer-coarse:block" aria-hidden="true" />
      </div>
      <div className="mt-1">
        <FichasAreas vista={vista} tamano="sm" />
      </div>
    </ConDetalle>
  );
}

export function VistasEnCelda({ cotizacion }: { cotizacion: unknown }) {
  const vista = useVistasCotizacion(cotizacion);
  const nombre = useNombreArea();
  if (vista === undefined) return <span className="text-muted-foreground text-xs">Cargando...</span>;
  if (!vista) return <span className="text-muted-foreground">—</span>;
  const n = cuantas(vista);
  const faltan = AREAS_AVISO.filter((a) => !vista.areas[a]);
  return (
    <ConDetalle vista={vista} className="flex min-w-[200px] flex-col gap-1 movil-md:min-w-0 movil-md:items-end">
      <div className="flex items-center gap-1.5">
        <FichasAreas vista={vista} />
        <span className={`text-[11px] font-semibold ${n === TOTAL ? "text-emerald-700 dark:text-emerald-400" : "text-foreground/70"}`}>
          {n}/{TOTAL}
        </span>
      </div>
      {n === TOTAL ? (
        <span className="text-[11px] text-emerald-700 dark:text-emerald-400">Vista por todas las áreas</span>
      ) : n === 0 ? (
        <span className="text-[11px] text-amber-700 dark:text-amber-400">Ninguna área la ha visto</span>
      ) : (
        <span className="text-[11px] leading-snug text-muted-foreground movil-md:text-right">Falta: {faltan.map(nombre).join(", ")}</span>
      )}
    </ConDetalle>
  );
}

export function PestanaVistasPorArea({ cotizacion }: { cotizacion: unknown }) {
  const vista = useVistasCotizacion(cotizacion);
  const nombre = useNombreArea();
  if (vista === undefined) return <p className="text-sm text-muted-foreground">Cargando vistas por área...</p>;
  if (!vista) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        No hay una confirmación de Asesorías registrada para esta cotización. Las vistas por área aparecen cuando Asesorías la confirma.
      </div>
    );
  }
  const n = cuantas(vista);
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <EncabezadoDetalle vista={vista} />
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${n === TOTAL ? "bg-emerald-600 text-white" : "border border-border bg-muted text-foreground/80"}`}
          >
            {n === TOTAL ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            {n} de {TOTAL} áreas
          </span>
        </div>
        <div className="mt-3">
          <DetalleVistas vista={vista} />
        </div>
        <PiePagina />
      </div>
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
          <MousePointerClick className="h-4 w-4" aria-hidden="true" />
          Todas las aperturas ({vista.clics.length})
        </div>
        {vista.clics.length === 0 ? (
          <p className="text-[12px] text-muted-foreground">Nadie la ha abierto todavía.</p>
        ) : (
          <div className="grid grid-cols-[150px_200px_160px_1fr] gap-x-3 gap-y-1 text-[12px] movil-md:grid-cols-[auto_minmax(0,1fr)]">
            {vista.clics.map((clic, i) => (
              <React.Fragment key={`${clic.en}-${i}`}>
                <span className="tabular-nums text-muted-foreground">{fecha(clic.en)}</span>
                <span className="truncate font-medium">{clic.mio ? "Tú" : clic.nombre ?? "—"}</span>
                <span className="truncate">{nombre(clic.area)}</span>
                <span className="text-muted-foreground movil-md:mb-1.5">desde {ORIGEN[clic.origen]}</span>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

