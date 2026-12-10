"use client";

import React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { nombreFoco, type EstadoPlan, type PlanDisciplinario } from "@/lib/dotacion-disciplinario";
import { botonIcono } from "../../../agendaLogistica/rutas/components/ui";
import { ChipEstadoPlan } from "../comunes";
import { fechaCorta } from "../Movimientos";

export const BARRA_PLAN: Record<EstadoPlan, string> = {
  periodo_observacion: "bg-sky-500",
  segundo_llamado: "bg-amber-500",
  cerrado_exito: "bg-emerald-600",
  bloqueo_definitivo: "bg-rose-600",
};

export default function TarjetaPlan({
  plan, conNombre, eliminando = false, onAbrir, onEliminar,
}: {
  plan: PlanDisciplinario;
  conNombre: boolean;
  eliminando?: boolean;
  onAbrir: () => void;
  onEliminar?: () => void;
}) {
  const focos = plan.focos.map((f) => nombreFoco(f, plan.otro_foco)).join(" · ");
  const evaluaciones = plan.evaluaciones.length;
  return (
    <li className="relative overflow-hidden rounded-lg border border-border bg-card shadow-xs">
      <span aria-hidden className={`absolute inset-y-0 left-0 w-1 ${BARRA_PLAN[plan.estado]}`} />
      <button
        type="button"
        onClick={onAbrir}
        className="block h-full w-full cursor-pointer py-3.5 pl-5 pr-12 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40"
      >
        <ChipEstadoPlan estado={plan.estado} />
        {conNombre && (
          <span className="mt-2 block truncate text-sm font-semibold text-foreground pointer-coarse:whitespace-normal" title={plan.prestador_nombre}>
            {plan.prestador_nombre}
          </span>
        )}
        <span className="mt-1 block truncate text-[13px] text-muted-foreground pointer-coarse:whitespace-normal" title={focos}>
          {plan.focos.length} foco{plan.focos.length === 1 ? "" : "s"} de mejora: {focos}
        </span>
        <span className="mt-1 block text-[12px] tabular-nums text-muted-foreground">
          Apertura {fechaCorta(plan.abierto_at)} ·{" "}
          {evaluaciones === 0 ? "sin evaluaciones" : `${evaluaciones} evaluaci${evaluaciones === 1 ? "ón" : "ones"}`}
        </span>
      </button>
      {onEliminar && (
        <button
          type="button"
          onClick={onEliminar}
          disabled={eliminando}
          aria-label={`Eliminar el plan de ${plan.prestador_nombre}`}
          title="Eliminar plan"
          className={`${botonIcono} absolute right-1.5 top-1.5 pointer-coarse:right-0.5 pointer-coarse:top-0.5 pointer-coarse:h-11 pointer-coarse:w-11`}
        >
          {eliminando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
      )}
    </li>
  );
}
