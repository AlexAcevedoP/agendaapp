"use client";

import React, { useEffect, useId } from "react";
import {
  AlertTriangle, ArrowRight, Ban, CheckCircle2, Eye, Loader2, Receipt, TrendingDown, TrendingUp, X, type LucideIcon,
} from "lucide-react";
import type { CandidatoContacto, RolPrestador } from "@/lib/dotacion";
import { CALIFICACIONES, ESTADOS_PLAN, type Calificacion, type EstadoPlan } from "@/lib/dotacion-disciplinario";

export const chip =
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 whitespace-nowrap";

export const TONO = {
  verde: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-400/30",
  ambar: "bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40",
  rojo: "bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-400/30",
  azul: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-400/30",
  gris: "bg-muted text-muted-foreground ring-border",
} as const;

export const TONO_PLAN: Record<EstadoPlan, string> = {
  periodo_observacion: TONO.azul,
  segundo_llamado: TONO.ambar,
  cerrado_exito: TONO.verde,
  bloqueo_definitivo: TONO.rojo,
};

const ICONO_PLAN: Record<EstadoPlan, LucideIcon> = {
  periodo_observacion: Eye,
  segundo_llamado: AlertTriangle,
  cerrado_exito: CheckCircle2,
  bloqueo_definitivo: Ban,
};

export function ChipEstadoPlan({
  estado, conIcono = true, className = "",
}: {
  estado: EstadoPlan;
  conIcono?: boolean;
  className?: string;
}) {
  const Icono = ICONO_PLAN[estado];
  return (
    <span className={`${chip} ${TONO_PLAN[estado]} ${className}`}>
      {conIcono && <Icono aria-hidden className="h-3 w-3" />}
      {ESTADOS_PLAN[estado]}
    </span>
  );
}

const TONO_CALIFICACION: Record<Calificacion, string> = {
  mejoro: TONO.verde,
  sigue_igual: TONO.ambar,
  empeoro: TONO.rojo,
};

const ICONO_CALIFICACION: Record<Calificacion, LucideIcon> = {
  mejoro: TrendingUp,
  sigue_igual: ArrowRight,
  empeoro: TrendingDown,
};

export function ChipCalificacion({ calificacion }: { calificacion: Calificacion }) {
  const Icono = ICONO_CALIFICACION[calificacion];
  return (
    <span className={`${chip} ${TONO_CALIFICACION[calificacion]}`}>
      <Icono aria-hidden className="h-3 w-3" />
      {CALIFICACIONES[calificacion]}
    </span>
  );
}

const ETIQUETA_ROL: Record<RolPrestador, string> = {
  presencial: "Presencial",
  virtual: "Virtual",
  actas: "Actas",
  bolso: "Bolso",
};

/** Los otros roles que tiene además de presencial (todos aquí lo son). */
export function OtrosRoles({ roles }: { roles: RolPrestador[] }) {
  const otros = roles.filter((r) => r !== "presencial");
  if (otros.length === 0) return null;
  return (
    <>
      {otros.map((r) => (
        <span key={r} className={`${chip} ${TONO.gris}`}>
          {ETIQUETA_ROL[r]}
        </span>
      ))}
    </>
  );
}

export function Aviso({ tono = "ambar", children }: { tono?: "ambar" | "rojo"; children: React.ReactNode }) {
  const clase =
    tono === "rojo"
      ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
      : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100";
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${clase}`} role={tono === "rojo" ? "alert" : undefined}>
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Un contacto que se puede escoger, con lo que ayuda a reconocerlo: documento y cuentas de cobro. */
export function FilaCandidato({
  candidato, etiqueta, ocupado, deshabilitado, onElegir,
}: {
  candidato: CandidatoContacto;
  etiqueta: string;
  /** Se está guardando justo este. */
  ocupado: boolean;
  deshabilitado: boolean;
  onElegir: () => void;
}) {
  const tomado = !!candidato.ocupadoPor;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-background px-3 py-2.5">
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-sm font-medium text-foreground break-words">{candidato.nombre}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
          {candidato.documento && <span className="tabular-nums">Doc. {candidato.documento}</span>}
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Receipt className="h-3 w-3" />
            {candidato.cuentas === 0
              ? "Sin cuentas de cobro"
              : `${candidato.cuentas} cuenta${candidato.cuentas === 1 ? "" : "s"} de cobro`}
          </span>
          {candidato.esPrestador && <span className={`${chip} ${TONO.azul}`}>Prestador</span>}
        </p>
        {tomado ? (
          <p className="mt-1 text-[12px] font-medium text-amber-700 dark:text-amber-300">
            Ya tiene la dotación de {candidato.ocupadoPor}
          </p>
        ) : (
          candidato.motivo && <p className="mt-1 text-[12px] text-muted-foreground">{candidato.motivo}</p>
        )}
      </div>
      <button
        type="button"
        onClick={onElegir}
        disabled={deshabilitado || tomado}
        className="inline-flex h-9 flex-shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:w-full"
      >
        {ocupado && <Loader2 className="h-4 w-4 animate-spin" />}
        {etiqueta}
      </button>
    </li>
  );
}

/** La ventana de siempre: título, cerrar con Escape o tocando afuera, y un pie con los botones. */
export function Modal({
  titulo, subtitulo, onClose, bloqueado = false, ancho = "max-w-lg", children, pie,
}: {
  titulo: string;
  subtitulo?: React.ReactNode;
  onClose: () => void;
  /** Mientras se guarda no se puede cerrar. */
  bloqueado?: boolean;
  ancho?: string;
  children: React.ReactNode;
  pie?: React.ReactNode;
}) {
  const id = useId();

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !bloqueado) onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [bloqueado, onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={bloqueado ? undefined : onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        className={`relative m-4 flex max-h-[92vh] w-full ${ancho} flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:rounded-none max-sm:border-0`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4 max-sm:px-4 max-sm:py-3">
          <div className="min-w-0">
            <h2 id={`${id}-titulo`} className="text-lg font-semibold text-foreground break-words">
              {titulo}
            </h2>
            {subtitulo && <div className="mt-0.5 text-sm text-muted-foreground break-words">{subtitulo}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={bloqueado}
            className="inline-flex h-9 flex-shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted cursor-pointer disabled:opacity-50 max-sm:h-11"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
            Cerrar
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 max-sm:px-4">{children}</div>
        {pie && (
          <div className="flex flex-wrap justify-end gap-3 border-t border-border px-6 py-4 max-sm:px-4">{pie}</div>
        )}
      </div>
    </div>
  );
}
