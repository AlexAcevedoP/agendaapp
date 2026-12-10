"use client";

import React, { useEffect, useId, useState } from "react";
import {
  ArrowLeft, Ban, CheckCircle2, ClipboardList, ListChecks, Loader2, Megaphone, MessageCircle, Plus, Shirt, Target, Trash2,
  type LucideIcon,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  CALIFICACIONES, MAX_SERVICIO, MAX_TEXTO_DECISION, TEXTO_POR_DEFECTO, decisionPara, nombreFoco, planAbierto,
  type Calificacion, type Decision, type EstadoAbierto, type PlanDisciplinario,
} from "@/lib/dotacion-disciplinario";
import { inputClass, labelClass, selectClass, textareaClass } from "../../../agendaLogistica/inventario/components/formStyles";
import { botonPeligro, botonSecundario, botonTexto } from "../../../agendaLogistica/rutas/components/ui";
import type { AccionesDisciplinario } from "../../hooks/useDisciplinario";
import { Aviso, ChipCalificacion, ChipEstadoPlan, TONO, chip } from "../comunes";
import { fechaCorta } from "../Movimientos";
import { ICONO_FOCO } from "./NuevoPlan";

const enfoque = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const botonExito =
  "inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed " +
  enfoque;
const botonAviso =
  "inline-flex items-center justify-center gap-2 h-10 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-amber-950 hover:bg-amber-600 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed " +
  enfoque;

const TONO_PANEL = {
  neutro: "border-border bg-muted/40",
  verde: "border-emerald-200 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/30",
  ambar: "border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30",
  rojo: "border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30",
} as const;
type TonoPanel = keyof typeof TONO_PANEL;

const TITULO_DECISION: Record<Decision, string> = {
  cerrado_exito: "Plan cerrado con éxito",
  segundo_llamado: "Segundo llamado registrado",
  bloqueo_definitivo: "Bloqueo definitivo registrado",
};

const subtitulo = "flex items-center gap-1.5 text-sm font-semibold text-foreground";

function hoy(): string {
  return new Date().toLocaleDateString("es-CO", {
    timeZone: "America/Bogota", day: "2-digit", month: "2-digit", year: "numeric",
  });
}

function quienCuando(fecha: string | null, nombre: string | null): string {
  return [fecha ? fechaCorta(fecha) : "", nombre ?? ""].filter(Boolean).join(" · ");
}

function Bloque({
  titulo, icono: Icono, tono = "neutro", pie, children,
}: {
  titulo: string;
  icono: LucideIcon;
  tono?: TonoPanel;
  pie?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-lg border px-4 py-3 ${TONO_PANEL[tono]}`}>
      <p className="flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
        <Icono aria-hidden className="h-3.5 w-3.5" />
        {titulo}
      </p>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-foreground">{children}</p>
      {pie && <p className="mt-2 text-[12px] text-muted-foreground">{pie}</p>}
    </div>
  );
}

function Panel({
  tono, icono: Icono, titulo, children,
}: {
  tono: TonoPanel;
  icono: LucideIcon;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-lg border p-4 ${TONO_PANEL[tono]}`}>
      <p className={subtitulo}>
        <Icono aria-hidden className="h-4 w-4" />
        {titulo}
      </p>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}

export default function DetallePlan({
  plan, acciones, mostrarNombre = true, onVolver, onVerPrestador,
}: {
  plan: PlanDisciplinario;
  acciones: Pick<AccionesDisciplinario, "evaluar" | "decidir" | "eliminar">;
  mostrarNombre?: boolean;
  onVolver: () => void;
  onVerPrestador?: () => void;
}) {
  const id = useId();
  const { toast } = useToast();
  const [servicio, setServicio] = useState("");
  const [calificacion, setCalificacion] = useState<Calificacion | "">("");
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState<"evaluar" | "decidir" | "eliminar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setServicio("");
    setCalificacion("");
    setTexto("");
    setError(null);
  }, [plan.id, plan.estado]);

  const estadoAbierto: EstadoAbierto | null = planAbierto(plan.estado) ? plan.estado : null;
  const decision = estadoAbierto && calificacion ? decisionPara(estadoAbierto, calificacion) : null;
  const trabajando = ocupado !== null;
  const servicioLimpio = servicio.trim();

  const registrarEvaluacion = async () => {
    if (trabajando || !servicioLimpio || !calificacion) return;
    setOcupado("evaluar");
    setError(null);
    try {
      await acciones.evaluar(plan.id, { servicio: servicioLimpio, calificacion });
      setServicio("");
      setCalificacion("");
      setTexto("");
      toast({ variant: "success", title: "Evaluación registrada", description: plan.prestador_nombre });
    } catch (e: any) {
      setError(e?.message || "No se pudo registrar la evaluación.");
    } finally {
      setOcupado(null);
    }
  };

  const decidir = async () => {
    if (trabajando || !estadoAbierto || !calificacion || !decision) return;
    if (
      decision === "bloqueo_definitivo" &&
      !window.confirm(
        `¿Bloquear definitivamente a ${plan.prestador_nombre}? El plan queda cerrado y no continúa con la prestación de servicios.`
      )
    ) {
      return;
    }
    setOcupado("decidir");
    setError(null);
    try {
      await acciones.decidir(plan.id, {
        estado: decision,
        desde: estadoAbierto,
        calificacion,
        servicio: servicioLimpio || null,
        texto: texto.trim(),
      });
      toast({ variant: "success", title: TITULO_DECISION[decision], description: plan.prestador_nombre });
    } catch (e: any) {
      setError(e?.message || "No se pudo guardar la decisión.");
    } finally {
      setOcupado(null);
    }
  };

  const eliminar = async () => {
    if (trabajando) return;
    if (
      !window.confirm(
        `¿Eliminar el plan de alineación de ${plan.prestador_nombre}? Deja de verse y su estado disciplinario se recalcula.`
      )
    ) {
      return;
    }
    setOcupado("eliminar");
    setError(null);
    try {
      await acciones.eliminar(plan.id);
      toast({ variant: "success", title: "Plan eliminado", description: plan.prestador_nombre });
      onVolver();
    } catch (e: any) {
      setError(e?.message || "No se pudo eliminar el plan.");
      setOcupado(null);
    }
  };

  const notaEvaluacion =
    servicioLimpio && calificacion
      ? `La evaluación de «${servicioLimpio}» (${CALIFICACIONES[calificacion]}) queda registrada junto con la decisión.`
      : "Si escribes el servicio arriba, la evaluación queda registrada junto con la decisión.";

  return (
    <div className="@container space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onVolver} disabled={trabajando} className={botonTexto}>
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>
        <h3 className="text-base font-semibold text-foreground">Detalle del plan de alineación</h3>
        <button type="button" onClick={eliminar} disabled={trabajando} className={`${botonTexto} ml-auto`}>
          {ocupado === "eliminar" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          Eliminar
        </button>
      </div>

      <div className="space-y-5 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {mostrarNombre && (
              <p className="break-words text-lg font-semibold leading-tight text-foreground">{plan.prestador_nombre}</p>
            )}
            <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground ${mostrarNombre ? "mt-1.5" : ""}`}>
              <ChipEstadoPlan estado={plan.estado} />
              <span>
                Apertura: {fechaCorta(plan.abierto_at)}
                {plan.abierto_por_nombre ? ` · ${plan.abierto_por_nombre}` : ""}
              </span>
              {plan.origen === "talentohumano" && <span className={`${chip} ${TONO.gris}`}>Traído de Talento Humano</span>}
              {!plan.prestador_activo && <span className={`${chip} ${TONO.gris}`}>Prestador inactivo</span>}
            </div>
          </div>
          {onVerPrestador && (
            <button type="button" onClick={onVerPrestador} className={botonTexto}>
              <Shirt className="h-4 w-4" />
              Ver su dotación
            </button>
          )}
        </div>

        <section aria-label="Focos de mejora">
          <h4 className={subtitulo}>
            <Target aria-hidden className="h-4 w-4 text-muted-foreground" />
            Focos de mejora
          </h4>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {plan.focos.length === 0 ? (
              <span className="text-sm text-muted-foreground">Sin focos registrados</span>
            ) : (
              plan.focos.map((foco) => {
                const Icono = ICONO_FOCO[foco];
                return (
                  <span
                    key={foco}
                    className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[12px] font-medium text-foreground ring-1 ring-border"
                  >
                    <Icono aria-hidden className="h-3 w-3" />
                    {nombreFoco(foco, plan.otro_foco)}
                  </span>
                );
              })
            )}
          </div>
        </section>

        <div className="grid gap-3 @2xl:grid-cols-2">
          <Bloque titulo="Antecedentes / hallazgos" icono={ClipboardList}>
            {plan.antecedentes || "—"}
          </Bloque>
          <Bloque titulo="Versión del prestador" icono={MessageCircle}>
            {plan.version_prestador || "—"}
          </Bloque>
        </div>

        {plan.evaluaciones.length > 0 && (
          <section aria-label="Historial de evaluaciones">
            <h4 className={subtitulo}>
              <ListChecks aria-hidden className="h-4 w-4 text-muted-foreground" />
              Historial de evaluaciones
            </h4>
            <div className="mt-2 overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Servicio</th>
                    <th scope="col" className="px-3 py-2 font-medium">Calificación</th>
                    <th scope="col" className="px-3 py-2 font-medium">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {plan.evaluaciones.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-3 py-2 break-words text-foreground">{ev.servicio || "—"}</td>
                      <td className="px-3 py-2">
                        <ChipCalificacion calificacion={ev.calificacion} />
                      </td>
                      <td className="px-3 py-2 tabular-nums text-muted-foreground">
                        <span className="whitespace-nowrap">{fechaCorta(ev.evaluado_at)}</span>
                        {ev.evaluado_por_nombre && <span className="block text-[12px]">{ev.evaluado_por_nombre}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {plan.segundo_llamado_causa && (
          <Bloque
            titulo="Causa del segundo llamado"
            icono={Megaphone}
            tono="ambar"
            pie={quienCuando(plan.segundo_llamado_at, plan.segundo_llamado_por_nombre) || undefined}
          >
            {plan.segundo_llamado_causa}
          </Bloque>
        )}

        {plan.comentario_cierre && (
          <Bloque
            titulo="Comentario de cierre"
            icono={MessageCircle}
            tono={plan.estado === "bloqueo_definitivo" ? "rojo" : "verde"}
            pie={quienCuando(plan.cerrado_at, plan.cerrado_por_nombre) || undefined}
          >
            {plan.comentario_cierre}
          </Bloque>
        )}

        <div className="border-t border-border pt-5">
          {estadoAbierto ? (
            <section aria-label="Evaluación del siguiente servicio" className="space-y-4">
              <h4 className={subtitulo}>
                <CheckCircle2 aria-hidden className="h-4 w-4 text-muted-foreground" />
                Evaluación del siguiente servicio{estadoAbierto === "segundo_llamado" ? " (segundo llamado)" : ""}
              </h4>
              <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_13rem] @3xl:grid-cols-[minmax(0,1fr)_13rem_auto] @3xl:items-end">
                <div>
                  <label htmlFor={`${id}-servicio`} className={labelClass}>Servicio / fecha</label>
                  <input
                    id={`${id}-servicio`}
                    type="text"
                    autoComplete="off"
                    value={servicio}
                    onChange={(e) => setServicio(e.target.value)}
                    maxLength={MAX_SERVICIO}
                    placeholder={`Ej: Servicio del ${hoy()}`}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor={`${id}-calificacion`} className={labelClass}>¿Cómo fue el desempeño?</label>
                  <select
                    id={`${id}-calificacion`}
                    value={calificacion}
                    onChange={(e) => setCalificacion(e.target.value as Calificacion | "")}
                    className={selectClass}
                  >
                    <option value="">Seleccionar…</option>
                    {(Object.keys(CALIFICACIONES) as Calificacion[]).map((c) => (
                      <option key={c} value={c}>{CALIFICACIONES[c]}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={registrarEvaluacion}
                  disabled={trabajando || !servicioLimpio || !calificacion}
                  className={`${botonSecundario} @lg:col-span-2 @lg:justify-self-start @3xl:col-span-1`}
                >
                  {ocupado === "evaluar" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Registrar evaluación
                </button>
              </div>

              {decision === "cerrado_exito" && (
                <Panel tono="verde" icono={CheckCircle2} titulo="Cerrar plan con éxito">
                  <div>
                    <label htmlFor={`${id}-texto`} className={labelClass}>Comentario de cierre positivo</label>
                    <textarea
                      id={`${id}-texto`}
                      rows={2}
                      value={texto}
                      onChange={(e) => setTexto(e.target.value)}
                      maxLength={MAX_TEXTO_DECISION}
                      placeholder={TEXTO_POR_DEFECTO.cerrado_exito}
                      className={textareaClass}
                    />
                  </div>
                  <p className="text-[12px] text-muted-foreground">{notaEvaluacion}</p>
                  <button type="button" onClick={decidir} disabled={trabajando} className={botonExito}>
                    {ocupado === "decidir" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Cerrar con éxito
                  </button>
                </Panel>
              )}

              {decision === "segundo_llamado" && (
                <Panel tono="ambar" icono={Megaphone} titulo="Escalar a segundo llamado">
                  <div>
                    <label htmlFor={`${id}-texto`} className={labelClass}>Motivo del segundo llamado</label>
                    <textarea
                      id={`${id}-texto`}
                      rows={2}
                      value={texto}
                      onChange={(e) => setTexto(e.target.value)}
                      maxLength={MAX_TEXTO_DECISION}
                      placeholder={TEXTO_POR_DEFECTO.segundo_llamado}
                      className={textareaClass}
                    />
                  </div>
                  <p className="text-[12px] text-muted-foreground">{notaEvaluacion}</p>
                  <button type="button" onClick={decidir} disabled={trabajando} className={botonAviso}>
                    {ocupado === "decidir" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}
                    Registrar segundo llamado
                  </button>
                </Panel>
              )}

              {decision === "bloqueo_definitivo" && (
                <Panel tono="rojo" icono={Ban} titulo="Bloqueo definitivo">
                  <p className="text-sm text-foreground">
                    El prestador ha reincidido tras el segundo llamado. Puedes proceder con el bloqueo definitivo para no
                    continuar con la prestación de servicios.
                  </p>
                  <p className="text-[12px] text-muted-foreground">{notaEvaluacion}</p>
                  <button type="button" onClick={decidir} disabled={trabajando} className={botonPeligro}>
                    {ocupado === "decidir" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
                    Bloquear definitivamente
                  </button>
                </Panel>
              )}
            </section>
          ) : plan.estado === "cerrado_exito" ? (
            <div className={`rounded-lg border px-4 py-3 text-center ${TONO_PANEL.verde}`}>
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 aria-hidden className="h-4 w-4" />
                Plan cerrado con éxito
              </p>
            </div>
          ) : (
            <div className={`rounded-lg border px-4 py-3 text-center ${TONO_PANEL.rojo}`}>
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-300">
                <Ban aria-hidden className="h-4 w-4" />
                Bloqueo definitivo — No continúa con la prestación de servicios
              </p>
            </div>
          )}
        </div>

        {error && <Aviso tono="rojo">{error}</Aviso>}
      </div>
    </div>
  );
}
