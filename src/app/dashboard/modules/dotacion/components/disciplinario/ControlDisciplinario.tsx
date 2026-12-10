"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Loader2, Plus, Scale } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import type { PrestadorDotacion } from "@/lib/dotacion";
import { planAbierto, planesAbiertosPorPrestador, type PlanDisciplinario } from "@/lib/dotacion-disciplinario";
import { botonPrimario } from "../../../agendaLogistica/rutas/components/ui";
import { useDisciplinario } from "../../hooks/useDisciplinario";
import type { OpcionPrestador } from "./BuscarPrestador";
import DetallePlan from "./DetallePlan";
import NuevoPlan from "./NuevoPlan";
import TarjetaPlan from "./TarjetaPlan";

function ErrorCarga({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
      <span className="flex-1">{mensaje}</span>
      <button type="button" onClick={onReintentar} className="cursor-pointer font-medium underline">
        Reintentar
      </button>
    </div>
  );
}

function Cargando() {
  return (
    <div className="flex justify-center py-12">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
    </div>
  );
}

export default function ControlDisciplinario({
  prestadores, vista, onVista, prestadorInicial, onIniciar, onCambioEstado, onEditarPrestador,
}: {
  prestadores: PrestadorDotacion[];
  vista: string | null;
  onVista: (vista: string | null) => void;
  prestadorInicial: number | null;
  onIniciar: (dotacionId: number | null) => void;
  onCambioEstado: () => void;
  onEditarPrestador: (dotacionId: number) => void;
}) {
  const { toast } = useToast();
  const disciplinario = useDisciplinario("/api/dotacion/disciplinario", onCambioEstado);
  const { planes, cargado, error, recargar } = disciplinario;
  const [eliminando, setEliminando] = useState<number | null>(null);

  const abiertos = useMemo(() => planesAbiertosPorPrestador(planes), [planes]);
  const enCurso = useMemo(() => planes.filter((p) => planAbierto(p.estado)).length, [planes]);
  const opciones = useMemo<OpcionPrestador[]>(
    () =>
      prestadores.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        nombreContacto: p.contacto?.nombre ?? null,
        documento: p.contacto?.documento ?? null,
        chaleco: p.numero_chaleco,
        activo: p.activo,
      })),
    [prestadores]
  );

  const planId = vista && /^\d+$/.test(vista) ? Number(vista) : null;
  const plan = planId === null ? null : planes.find((p) => p.id === planId) ?? null;

  const eliminarDesdeLista = async (p: PlanDisciplinario) => {
    if (eliminando !== null) return;
    if (
      !window.confirm(
        `¿Eliminar el plan de alineación de ${p.prestador_nombre}? Deja de verse y su estado disciplinario se recalcula.`
      )
    ) {
      return;
    }
    setEliminando(p.id);
    try {
      await disciplinario.eliminar(p.id);
      toast({ variant: "success", title: "Plan eliminado", description: p.prestador_nombre });
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se eliminó el plan", description: e?.message || "Intenta de nuevo." });
    } finally {
      setEliminando(null);
    }
  };

  if (vista === "nuevo") {
    return (
      <div className="p-4 sm:p-6">
        <NuevoPlan
          key={prestadorInicial ?? "nuevo"}
          prestadores={opciones}
          prestadorInicial={prestadorInicial}
          planesAbiertos={abiertos}
          onCrear={async (datos) => {
            await disciplinario.crear(datos);
            toast({ variant: "success", title: "Plan iniciado", description: "Queda en periodo de observación." });
            onVista(null);
          }}
          onCancelar={() => onVista(null)}
          onVerPlan={(id) => onVista(String(id))}
        />
      </div>
    );
  }

  if (planId !== null) {
    return (
      <div className="p-4 sm:p-6">
        {plan ? (
          <DetallePlan
            plan={plan}
            acciones={disciplinario}
            onVolver={() => onVista(null)}
            onVerPrestador={() => onEditarPrestador(plan.dotacion_id)}
          />
        ) : cargado ? (
          <p className="rounded-lg bg-muted/50 px-3 py-8 text-center text-sm text-muted-foreground">
            Ese plan ya no existe.{" "}
            <button type="button" onClick={() => onVista(null)} className="cursor-pointer font-medium underline">
              Ver todos los planes
            </button>
          </p>
        ) : error ? (
          <ErrorCarga mensaje={error} onReintentar={recargar} />
        ) : (
          <Cargando />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Scale aria-hidden className="h-4 w-4 text-muted-foreground" />
            Control disciplinario
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Planes de alineación de habilidades: periodo de observación, segundo llamado y cierre.
            {cargado && (
              <>
                {" "}
                <span className="font-medium text-foreground tabular-nums">{enCurso}</span> en curso.
              </>
            )}
          </p>
        </div>
        <button type="button" onClick={() => onIniciar(null)} className={`${botonPrimario} max-sm:w-full`}>
          <Plus className="h-4 w-4" />
          Iniciar plan de mejora de servicio
        </button>
      </div>

      {error && <ErrorCarga mensaje={error} onReintentar={recargar} />}

      {!cargado ? (
        error ? null : <Cargando />
      ) : planes.length === 0 ? (
        <p className="rounded-lg bg-muted/50 px-3 py-10 text-center text-sm text-muted-foreground">
          No hay planes de alineación registrados.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {planes.map((p) => (
            <TarjetaPlan
              key={p.id}
              plan={p}
              conNombre
              eliminando={eliminando === p.id}
              onAbrir={() => onVista(String(p.id))}
              onEliminar={() => eliminarDesdeLista(p)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
