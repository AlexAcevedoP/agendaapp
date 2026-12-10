"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, CalendarClock, ChevronDown, Clock, History, Info, Loader2, Pencil, RefreshCw, Trash2, X,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  MAX_NOTA_TARIFA, MAX_VALOR_HORA, formatearMinutos, formatearPesos, tarifaActualYProxima, valorPorMinutos,
  type TarifaConductor,
} from "@/lib/rutas-tarifas";
import type { Conductor } from "../types";
import { formatearHora } from "../types";
import { useConductores } from "../hooks/useRutas";
import { useTarifas } from "../hooks/useTarifas";
import { inputClass, textareaClass } from "../../inventario/components/formStyles";
import { AvatarConductor, colorDeConductor, coloresDeConductores } from "./ColorConductor";
import {
  botonPrimario, botonSecundario, botonSecundarioCompacto, botonTexto, campoTactil, chipClass, etiquetaClass,
} from "./ui";

function fechaLarga(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    ...(iso.slice(0, 4) !== String(new Date().getFullYear()) ? { year: "numeric" } : {}),
  });
}

type EstadoTarifa = "vigente" | "programada" | "anterior" | "reemplazada" | "eliminada";

const ESTADO_TARIFA_UI: Record<EstadoTarifa, { label: string; clase: string }> = {
  vigente: { label: "Vigente", clase: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40" },
  programada: { label: "Programada", clase: "bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/40" },
  anterior: { label: "Anterior", clase: "bg-muted text-muted-foreground ring-border" },
  reemplazada: { label: "Reemplazada", clase: "bg-muted text-muted-foreground ring-border" },
  eliminada: { label: "Eliminada", clase: "bg-rose-500/10 text-rose-800 dark:text-rose-300 ring-rose-400/40" },
};

const EJEMPLO_MINUTOS = 550;

export default function ValorHoraConductores({ activa }: { activa: boolean }) {
  const { toast } = useToast();
  const { conductores, loading: cargandoConductores, error: errorConductores } = useConductores();
  const { tarifas, vigentes, hoy, loading, error, recargar, fijar, eliminar } = useTarifas(activa);
  const colores = useMemo(() => coloresDeConductores(conductores.map((c) => c.id)), [conductores]);
  const [editando, setEditando] = useState<Conductor | null>(null);
  const [abiertos, setAbiertos] = useState<Set<string>>(() => new Set());
  const [eliminando, setEliminando] = useState<number | null>(null);

  const filas = useMemo(
    () =>
      conductores.map((c) => {
        const propias = vigentes.get(c.id) ?? [];
        const { actual, proxima } = tarifaActualYProxima(propias, hoy);
        const historial = tarifas.filter((t) => t.conductor_contact_id === c.id);
        return {
          conductor: c,
          actual: actual ? historial.find((t) => t.id === actual.id) ?? null : null,
          proxima: proxima ? historial.find((t) => t.id === proxima.id) ?? null : null,
          primera: propias.length ? [...propias].sort((a, b) => (a.vigente_desde < b.vigente_desde ? -1 : 1))[0] : null,
          historial,
        };
      }),
    [conductores, vigentes, tarifas, hoy]
  );
  const sinValor = filas.filter((f) => !f.actual).length;

  const alternar = (id: string) =>
    setAbiertos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const quitar = async (t: TarifaConductor, nombre: string) => {
    if (
      !window.confirm(
        `¿Eliminar el valor hora de ${formatearPesos(t.valor_hora)} desde el ${fechaLarga(t.vigente_desde)} de ${nombre}? ` +
          "Las rutas de esas fechas toman el valor anterior (o quedan sin sugerido si no hay otro). Queda en el historial."
      )
    ) {
      return;
    }
    setEliminando(t.id);
    try {
      await eliminar(t.id);
      toast({ variant: "success", title: "Valor hora eliminado", description: `Quedó en el historial de ${nombre}.` });
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se eliminó", description: e?.message || "Intenta de nuevo." });
    } finally {
      setEliminando(null);
    }
  };

  const cargando = (loading || cargandoConductores) && filas.length === 0;
  const fallo = error || errorConductores;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary grid place-items-center flex-shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">Valor hora de los conductores</h2>
            <p className="mt-0.5 text-sm text-muted-foreground max-w-2xl">
              Lo que se le paga a cada conductor por hora. Con él se calcula el valor sugerido de cada ruta,
              que el conductor ve al armar su cuenta de cobro.
            </p>
          </div>
        </div>
        <button type="button" onClick={recargar} disabled={loading} className={`${botonSecundario} max-sm:h-11 max-sm:w-full`}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-5" aria-labelledby="como-se-calcula">
        <h3 id="como-se-calcula" className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Info className="h-4 w-4 text-primary" />
          Cómo se calcula el valor sugerido
        </h3>
        <p className="mt-2 rounded-lg bg-muted/60 px-3 py-2.5 text-[15px] text-foreground">
          <strong className="font-semibold">Toda la ruta</strong>{" "}
          <span className="text-muted-foreground">(de «Iniciar ruta» a «Llegué a la oficina», minuto a minuto)</span>{" "}
          × <strong className="font-semibold">valor hora</strong> ÷ 60
        </p>
        <p className="mt-2 text-sm text-muted-foreground tabular-nums">
          Ej.: {formatearMinutos(EJEMPLO_MINUTOS)} ({EJEMPLO_MINUTOS} min) × {formatearPesos(12000)} la hora ={" "}
          <strong className="font-semibold text-foreground">{formatearPesos(valorPorMinutos(EJEMPLO_MINUTOS, 12000))}</strong>
        </p>
        <ul className="mt-3 grid gap-1.5 text-sm text-foreground/90 sm:grid-cols-2">
          <li className="flex gap-2">
            <span className="text-primary">•</span>
            El conductor acepta el sugerido o cobra otro valor contando por qué. Tú ves los dos al revisar la cuenta.
          </li>
          <li className="flex gap-2">
            <span className="text-primary">•</span>
            Un cambio de valor aplica a las rutas que empiezan desde su fecha. El primero que le pongas también cubre las
            rutas que ya tenía.
          </li>
          <li className="flex gap-2">
            <span className="text-primary">•</span>
            Si las horas quedaron mal (olvidó marcar la llegada), corrígelas en el detalle de la ruta: el conductor ve
            la corrección.
          </li>
          <li className="flex gap-2">
            <span className="text-primary">•</span>
            Cada cambio queda en el historial del conductor, con quién lo hizo y cuándo.
          </li>
        </ul>
      </section>

      {!cargando && !fallo && sinValor > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {sinValor === 1 ? "Un conductor no tiene" : `${sinValor} conductores no tienen`} valor hora: sus rutas no tienen
            valor sugerido y tendrán que escribir cuánto cobran.
          </span>
        </div>
      )}

      {fallo ? (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-200 flex flex-wrap items-center gap-3">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="flex-1">{fallo}</span>
          <button type="button" onClick={recargar} className="font-medium underline cursor-pointer">Reintentar</button>
        </div>
      ) : cargando ? (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Cargando el valor hora…</p>
        </div>
      ) : filas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <p className="text-base font-medium text-foreground">Todavía no hay conductores</p>
          <p className="mt-1 text-sm text-muted-foreground">Crea uno desde la pestaña Rutas con «Nuevo conductor».</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filas.map(({ conductor: c, actual, proxima, primera, historial }) => {
            const abierto = abiertos.has(c.id);
            const color = colorDeConductor(colores, c.id);
            return (
              <li
                key={c.id}
                className={`rounded-xl border bg-card shadow-sm overflow-hidden ${
                  actual ? "border-border" : "border-amber-300 dark:border-amber-900/70"
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-5">
                  <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                    <AvatarConductor nombre={c.nombre} color={color} className="h-10 w-10 text-sm" />
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-foreground break-words">{c.nombre}</p>
                      {c.documento && <p className="text-[13px] text-muted-foreground">{c.documento}</p>}
                    </div>
                  </div>

                  <div className="min-w-0 basis-56">
                    {actual ? (
                      <>
                        <p className="text-2xl font-semibold text-foreground tabular-nums">
                          {formatearPesos(actual.valor_hora)}
                          <span className="ml-1 text-sm font-normal text-muted-foreground">la hora</span>
                        </p>
                        <p className="text-[13px] text-muted-foreground">
                          {actual.vigente_desde > hoy || primera?.id === actual.id
                            ? `Desde el ${fechaLarga(actual.vigente_desde)}, también para las rutas anteriores`
                            : `Desde el ${fechaLarga(actual.vigente_desde)}`}
                        </p>
                      </>
                    ) : (
                      <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Sin valor hora: sus rutas no tienen sugerido
                      </span>
                    )}
                    {proxima && (
                      <p className="mt-1">
                        <span className={`${chipClass} bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/40`}>
                          <CalendarClock className="h-3.5 w-3.5" />
                          Desde el {fechaLarga(proxima.vigente_desde)}: {formatearPesos(proxima.valor_hora)}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setEditando(c)}
                      className={`${actual ? botonSecundario : botonPrimario} max-sm:h-11 max-sm:flex-1`}
                    >
                      <Pencil className="h-4 w-4" />
                      {actual ? "Cambiar valor hora" : "Ponerle valor hora"}
                    </button>
                    {historial.length > 0 && (
                      <button
                        type="button"
                        onClick={() => alternar(c.id)}
                        aria-expanded={abierto}
                        className={`${botonSecundarioCompacto} max-sm:h-11`}
                      >
                        <History className="h-4 w-4" />
                        Historial
                        <span className="tabular-nums text-muted-foreground">{historial.length}</span>
                        <ChevronDown className={`h-4 w-4 transition-transform ${abierto ? "rotate-180" : ""}`} />
                      </button>
                    )}
                  </div>
                </div>

                {abierto && (
                  <HistorialTarifas
                    historial={historial}
                    actualId={actual?.id ?? null}
                    hoy={hoy}
                    eliminando={eliminando}
                    onEliminar={(t) => quitar(t, c.nombre)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      <EditarTarifaModal
        conductor={editando}
        hoy={hoy}
        tarifas={editando ? tarifas.filter((t) => t.conductor_contact_id === editando.id && !t.anulada_at) : []}
        onClose={() => setEditando(null)}
        onGuardar={async (datos) => {
          const nueva = await fijar(datos);
          toast({
            variant: "success",
            title: "Valor hora guardado",
            description: `${editando?.nombre ?? "El conductor"}: ${formatearPesos(nueva.valor_hora)} la hora desde el ${fechaLarga(
              nueva.vigente_desde
            )}. Sus rutas sin cobrar ya muestran el nuevo sugerido.`,
          });
          setEditando(null);
        }}
      />
    </div>
  );
}

function estadoDe(t: TarifaConductor, actualId: number | null, hoy: string): EstadoTarifa {
  if (t.anulada_at) return t.anulada_motivo === "reemplazada" ? "reemplazada" : "eliminada";
  if (t.id === actualId) return "vigente";
  return t.vigente_desde > hoy ? "programada" : "anterior";
}

function HistorialTarifas({
  historial, actualId, hoy, eliminando, onEliminar,
}: {
  historial: TarifaConductor[];
  actualId: number | null;
  hoy: string;
  eliminando: number | null;
  onEliminar: (t: TarifaConductor) => void;
}) {
  return (
    <div className="border-t border-border bg-muted/30 px-4 py-3 sm:px-5">
      <p className="text-[13px] font-medium text-muted-foreground">Historial: lo más reciente primero</p>
      <ul className="mt-2 divide-y divide-border">
        {historial.map((t) => {
          const estado = estadoDe(t, actualId, hoy);
          const ui = ESTADO_TARIFA_UI[estado];
          const anulada = !!t.anulada_at;
          return (
            <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2.5">
              <span className={`${chipClass} ${ui.clase}`}>{ui.label}</span>
              <span className={`min-w-0 text-sm ${anulada ? "text-muted-foreground line-through" : "text-foreground"}`}>
                <strong className="font-semibold tabular-nums">{formatearPesos(t.valor_hora)}</strong> la hora desde el{" "}
                {fechaLarga(t.vigente_desde)}
              </span>
              {t.nota && <span className="text-[13px] text-foreground/80 break-words">«{t.nota}»</span>}
              <span className="text-[13px] text-muted-foreground">
                Lo puso {t.creada_por_nombre ?? "logística"} · {formatearHora(t.creada_at)}
                {t.anulada_at && (
                  <>
                    {" "}
                    · {t.anulada_motivo === "reemplazada" ? "reemplazado" : "eliminado"}
                    {t.anulada_por_nombre ? ` por ${t.anulada_por_nombre}` : ""} · {formatearHora(t.anulada_at)}
                  </>
                )}
              </span>
              {!anulada && (
                <button
                  type="button"
                  onClick={() => onEliminar(t)}
                  disabled={eliminando === t.id}
                  className={`${botonTexto} ml-auto text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400 max-sm:h-11`}
                >
                  {eliminando === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Eliminar
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EditarTarifaModal({
  conductor, hoy, tarifas, onClose, onGuardar,
}: {
  conductor: Conductor | null;
  hoy: string;
  /** Las vigentes del conductor. */
  tarifas: TarifaConductor[];
  onClose: () => void;
  onGuardar: (datos: { conductor_contact_id: string; valor_hora: number; vigente_desde: string; nota: string | null }) => Promise<void>;
}) {
  const id = useId();
  const [valor, setValor] = useState("");
  const [desde, setDesde] = useState(hoy);
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enviando = useRef(false);

  useEffect(() => {
    if (!conductor) return;
    const { actual } = tarifaActualYProxima(tarifas, hoy);
    setValor(actual ? actual.valor_hora.toLocaleString("es-CO") : "");
    setDesde(hoy);
    setNota("");
    setError(null);
    setGuardando(false);
    // Solo al abrir: mientras está abierto, no se pisa lo que se escribe.
  }, [conductor?.id]);

  useEffect(() => {
    if (!conductor) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !enviando.current) onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [conductor, onClose]);

  if (!conductor) return null;

  const numero = Number(valor.replace(/\D/g, "")) || 0;
  const mismoDia = tarifas.find((t) => t.vigente_desde === desde) ?? null;
  const esPrimera = tarifas.length === 0;
  const anteriores = tarifas.filter((t) => t.vigente_desde < desde);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando.current) return;
    if (numero < 1) {
      setError("Escribe el valor por hora en pesos.");
      return;
    }
    if (numero > MAX_VALOR_HORA) {
      setError(`No puede pasar de ${formatearPesos(MAX_VALOR_HORA)} la hora: revisa que no sobre un cero.`);
      return;
    }
    enviando.current = true;
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({ conductor_contact_id: conductor.id, valor_hora: numero, vigente_desde: desde, nota: nota.trim() || null });
    } catch (err: any) {
      setError(err?.message || "No se pudo guardar el valor hora.");
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={guardando ? undefined : onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        className="relative flex flex-col bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg m-4 max-h-[92vh] overflow-y-auto max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:rounded-none max-sm:border-0"
      >
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-border sticky top-0 bg-card z-10 max-sm:px-4 max-sm:py-3">
          <div className="min-w-0">
            <h2 id={`${id}-titulo`} className="text-xl font-semibold text-foreground">
              {esPrimera ? "Ponerle valor hora" : "Cambiar valor hora"}
            </h2>
            <p className="text-sm text-muted-foreground break-words">{conductor.nombre}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="inline-flex items-center gap-1.5 h-9 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted cursor-pointer flex-shrink-0 disabled:opacity-50 max-sm:h-11"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
            Cerrar
          </button>
        </div>

        <form onSubmit={guardar} noValidate className="flex flex-1 flex-col">
          <div className="flex-1 space-y-5 px-6 py-5 max-sm:px-4">
            <div>
              <label htmlFor={`${id}-valor`} className={etiquetaClass}>
                Valor por hora
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <input
                  id={`${id}-valor`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  value={valor}
                  onChange={(e) => {
                    const digitos = e.target.value.replace(/\D/g, "").slice(0, 7);
                    setValor(digitos ? Number(digitos).toLocaleString("es-CO") : "");
                  }}
                  placeholder="12.000"
                  className={`${inputClass} ${campoTactil} pl-7 text-base font-semibold tabular-nums`}
                />
              </div>
              {numero > 0 && (
                <p className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">
                  Una ruta de 4 h: {formatearPesos(valorPorMinutos(240, numero))} · de 8 h:{" "}
                  {formatearPesos(valorPorMinutos(480, numero))} · cada minuto: {formatearPesos(numero / 60)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={`${id}-desde`} className={etiquetaClass}>
                Aplica desde
              </label>
              <input
                id={`${id}-desde`}
                type="date"
                value={desde}
                onChange={(e) => setDesde(e.target.value)}
                required
                className={`${inputClass} ${campoTactil}`}
              />
              <p className="mt-1.5 text-[13px] text-muted-foreground">
                {esPrimera
                  ? "Es su primer valor hora: también cubre las rutas que ya tenía sin cobrar."
                  : anteriores.length
                    ? "Las rutas que empiezan desde ese día usan este valor; las de antes, el que tenían."
                    : "Es anterior a todos sus valores: cubre las rutas de antes y hasta su siguiente cambio."}
              </p>
            </div>

            {mismoDia && (
              <p className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-sm text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100">
                <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
                Reemplaza el de {formatearPesos(mismoDia.valor_hora)} que tenía desde ese mismo día. El anterior queda en el
                historial.
              </p>
            )}

            <div>
              <label htmlFor={`${id}-nota`} className={etiquetaClass}>
                Nota <span className="font-normal text-muted-foreground">(opcional)</span>
              </label>
              <textarea
                id={`${id}-nota`}
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                maxLength={MAX_NOTA_TARIFA}
                rows={2}
                placeholder="Ej.: aumento acordado en noviembre"
                className={`${textareaClass} max-sm:text-base`}
              />
            </div>

            {error && (
              <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border px-6 py-4 max-sm:px-4">
            <button type="button" onClick={onClose} disabled={guardando} className={`${botonTexto} max-sm:h-11 max-sm:w-full max-sm:justify-center`}>
              Cancelar
            </button>
            <button type="submit" disabled={guardando || numero < 1 || !desde} className={`${botonPrimario} max-sm:order-first max-sm:h-11 max-sm:w-full`}>
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />}
              Guardar valor hora
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
