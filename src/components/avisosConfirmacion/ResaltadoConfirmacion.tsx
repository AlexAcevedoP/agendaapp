"use client";

import React from "react";
import { CalendarCheck2, CheckCircle2, MessageSquareText, Undo2 } from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { useResaltadoConfirmacion } from "@/lib/avisos-confirmacion/cambios";
import { horaTexto } from "@/lib/avisos-confirmacion/formato";
import type { CambioConfirmacion, TipoCambioConfirmacion } from "@/lib/avisos-confirmacion/tipos";

export function claseAnilloResaltado(tipo: TipoCambioConfirmacion | null): string {
  if (tipo === "confirmada") return "ring-2 ring-emerald-500 ring-offset-2 ring-offset-card";
  if (tipo === "deshecha") return "ring-2 ring-amber-500 ring-offset-2 ring-offset-card";
  return "";
}

export function claseFilaResaltada(tipo: TipoCambioConfirmacion | null, conFondo = true): string {
  if (tipo === "confirmada") {
    return conFondo
      ? "shadow-[inset_4px_0_0_0_rgb(16,185,129)] bg-emerald-50 dark:bg-emerald-950/40"
      : "shadow-[inset_4px_0_0_0_rgb(16,185,129)]";
  }
  if (tipo === "deshecha") {
    return conFondo
      ? "shadow-[inset_4px_0_0_0_rgb(245,158,11)] bg-amber-50 dark:bg-amber-950/40"
      : "shadow-[inset_4px_0_0_0_rgb(245,158,11)]";
  }
  return "";
}

export function ChipResaltado({ tipo, className = "" }: { tipo: TipoCambioConfirmacion; className?: string }) {
  const confirmada = tipo === "confirmada";
  const Icono = confirmada ? CheckCircle2 : Undo2;
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold leading-none text-white shadow-sm animate-in fade-in zoom-in-95 duration-300 ${confirmada ? "bg-emerald-600" : "bg-amber-500"} ${className}`}
    >
      <Icono className="h-3 w-3 shrink-0" aria-hidden="true" />
      {confirmada ? "Recién confirmada" : "Confirmación deshecha"}
    </span>
  );
}

export function MarcoResaltado({
  cotizaciones,
  redondeo = "rounded-xl",
  conChip = true,
  children,
}: {
  cotizaciones: unknown[];
  redondeo?: string;
  conChip?: boolean;
  children: React.ReactNode;
}) {
  const tipo = useResaltadoConfirmacion(...cotizaciones);
  return (
    <div className={`relative ${redondeo} transition-shadow duration-300 ${claseAnilloResaltado(tipo)}`}>
      {children}
      {tipo && conChip && <ChipResaltado tipo={tipo} className="pointer-events-none absolute -top-2.5 right-2 z-10" />}
    </div>
  );
}

export function AvisoConfirmacionEnVivo({ cambio, onCerrar }: { cambio: CambioConfirmacion; onCerrar: () => void }) {
  const { getNombreMenu } = usePermissions();
  const asesorias = getNombreMenu("agendas-asesorias");
  const confirmada = cambio.tipo === "confirmada";
  const quien = cambio.nombre || asesorias;
  const fecha = new Date(cambio.en);
  const hora = Number.isNaN(fecha.getTime()) ? "" : horaTexto(fecha);

  return (
    <div
      role="status"
      className={`mb-6 flex items-start gap-3 rounded-lg border p-4 animate-in fade-in slide-in-from-top-2 duration-300 ${confirmada ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40" : "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40"}`}
    >
      <div
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${confirmada ? "bg-emerald-100 dark:bg-emerald-900/60" : "bg-amber-100 dark:bg-amber-900/60"}`}
      >
        {confirmada ? (
          <CalendarCheck2 className="h-5 w-5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
        ) : (
          <Undo2 className="h-5 w-5 text-amber-700 dark:text-amber-300" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div
          className={`text-[11px] font-semibold uppercase tracking-wide ${confirmada ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}
        >
          {asesorias} {confirmada ? "confirmó" : "deshizo la confirmación"}
          {hora ? ` · ${hora}` : ""}
        </div>
        <div
          className={`mt-0.5 text-[15px] font-semibold leading-snug ${confirmada ? "text-emerald-950 dark:text-emerald-100" : "text-amber-950 dark:text-amber-100"}`}
        >
          {quien}{" "}
          {confirmada
            ? "confirmó esta cotización mientras la tenías abierta"
            : "deshizo la confirmación mientras tenías abierta la cotización"}
        </div>
        {confirmada && cambio.comentario && (
          <div className="mt-2 inline-flex max-w-full items-start gap-1.5 rounded-md bg-white/80 px-2.5 py-2 text-xs leading-snug text-foreground/90 dark:bg-black/20">
            <MessageSquareText className="mt-px h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
            <span className="whitespace-pre-line break-words">{cambio.comentario}</span>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onCerrar}
        className={`shrink-0 rounded-md border bg-white px-3 py-1.5 text-xs font-medium cursor-pointer dark:bg-transparent area-tactil ${confirmada ? "border-emerald-300 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:text-emerald-200 dark:hover:bg-emerald-900/50" : "border-amber-300 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-900/50"}`}
      >
        Entendido
      </button>
    </div>
  );
}
