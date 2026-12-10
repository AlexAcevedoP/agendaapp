"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Clock, Info, Loader2, X } from "lucide-react";
import { fechaColombiaDeInput, inputFechaHoraColombia } from "@/lib/hora-colombia";
import {
  MAX_EXPLICACION_HORAS, formatearMinutos, formatearPesos, minutosDeJornada, sugerenciaDeRuta, type TarifaAplicable,
} from "@/lib/rutas-tarifas";
import type { Ruta } from "../types";
import { formatearHora, recorridoDeRuta } from "../types";
import { corregirHorasLogistica, type CorreccionHorasResultado } from "../hooks/useSeguimiento";
import { inputClass, textareaClass } from "../../inventario/components/formStyles";
import { botonPrimario, botonTexto, campoTactil, etiquetaClass } from "./ui";

function aInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : inputFechaHoraColombia(d);
}

function alMinutoIso(valor: string): string | null {
  const d = fechaColombiaDeInput(valor);
  return d ? d.toISOString() : null;
}

function FilaCambio({
  etiqueta, antes, despues, valorAntes, valorDespues, fuerte = false,
}: {
  etiqueta: string;
  antes: string;
  despues: string;
  valorAntes: number | null;
  valorDespues: number | null;
  fuerte?: boolean;
}) {
  const conValor = valorAntes !== null || valorDespues !== null;
  return (
    <tr className="align-top">
      <td className="py-0.5 pr-3 text-muted-foreground">{etiqueta}</td>
      <td className="py-0.5 pr-2 text-foreground">
        {antes}
        {conValor && <span className="block text-[13px] text-muted-foreground">{formatearPesos(valorAntes)}</span>}
      </td>
      <td className="py-0.5 pr-2">
        <ArrowRight className="mt-0.5 h-4 w-4 text-muted-foreground" />
      </td>
      <td className={`py-0.5 text-foreground ${fuerte ? "font-semibold" : ""}`}>
        {despues}
        {conValor && <span className={`block text-[13px] ${fuerte ? "text-foreground" : "text-muted-foreground"}`}>{formatearPesos(valorDespues)}</span>}
      </td>
    </tr>
  );
}

/**
 * Corregir la hora de inicio o la de llegada a la oficina. El sugerido del
 * conductor sale de esas horas; él ve en su app que se corrigió y, si la hay,
 * la explicación.
 */
export default function CorregirHorasModal({
  ruta, tarifas, onClose, onCorregida,
}: {
  ruta: Ruta | null;
  tarifas: TarifaAplicable[];
  onClose: () => void;
  onCorregida: (resultado: CorreccionHorasResultado) => void;
}) {
  const id = useId();
  const [inicio, setInicio] = useState("");
  const [llegada, setLlegada] = useState("");
  const [explicacion, setExplicacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enviando = useRef(false);

  useEffect(() => {
    if (!ruta) return;
    setInicio(aInput(ruta.iniciada_at));
    setLlegada(aInput(ruta.finalizada_at));
    setExplicacion("");
    setError(null);
    setGuardando(false);
    // Solo al abrir: el refresco de la lista no pisa lo que se está escribiendo.
  }, [ruta?.id]);

  useEffect(() => {
    if (!ruta) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !enviando.current) onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [ruta, onClose]);

  const limites = useMemo(() => {
    if (!ruta) return { primera: null as string | null, ultima: null as string | null };
    const { visitas } = recorridoDeRuta(ruta);
    return { primera: visitas[0]?.at ?? null, ultima: visitas.length ? visitas[visitas.length - 1].at : null };
  }, [ruta]);

  if (!ruta) return null;

  const ahora = inputFechaHoraColombia(new Date());
  const inicioIso = alMinutoIso(inicio);
  const llegadaIso = ruta.finalizada_at ? alMinutoIso(llegada) : null;
  const cambiaInicio = !!inicioIso && aInput(inicioIso) !== aInput(ruta.iniciada_at);
  const cambiaLlegada = !!ruta.finalizada_at && !!llegadaIso && aInput(llegadaIso) !== aInput(ruta.finalizada_at);
  const antes = sugerenciaDeRuta(ruta, tarifas);
  const despues = sugerenciaDeRuta(
    { ...ruta, iniciada_at: inicioIso ?? ruta.iniciada_at, finalizada_at: llegadaIso ?? ruta.finalizada_at },
    tarifas
  );
  const minutosNuevos = minutosDeJornada(inicioIso, llegadaIso);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando.current) return;
    if (!inicioIso || (ruta.finalizada_at && !llegadaIso)) {
      setError("Completa las dos horas con fecha y hora.");
      return;
    }
    if (!cambiaInicio && !cambiaLlegada) {
      setError("Las horas están iguales: cambia la que quieras corregir.");
      return;
    }
    enviando.current = true;
    setGuardando(true);
    setError(null);
    try {
      const resultado = await corregirHorasLogistica(ruta.id, {
        ...(cambiaInicio ? { iniciada_at: inicioIso } : {}),
        ...(cambiaLlegada && llegadaIso ? { finalizada_at: llegadaIso } : {}),
        explicacion: explicacion.trim() || null,
      });
      onCorregida(resultado);
    } catch (err: any) {
      setError(err?.message || "No se pudieron corregir las horas.");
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
              Corregir horas de {ruta.codigo || `la ruta ${ruta.id}`}
            </h2>
            <p className="text-sm text-muted-foreground break-words">
              {ruta.conductor_nombre || "Conductor"} · toda la ruta es lo que se le sugiere cobrar
            </p>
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${id}-inicio`} className={etiquetaClass}>Inició la ruta</label>
                <input
                  id={`${id}-inicio`}
                  type="datetime-local"
                  value={inicio}
                  max={ahora}
                  onChange={(e) => setInicio(e.target.value)}
                  className={`${inputClass} ${campoTactil}`}
                />
                {limites.primera && (
                  <p className="mt-1 text-[13px] text-muted-foreground">No después del primer registro: {formatearHora(limites.primera)}</p>
                )}
              </div>
              {ruta.finalizada_at ? (
                <div>
                  <label htmlFor={`${id}-llegada`} className={etiquetaClass}>Llegó a la oficina</label>
                  <input
                    id={`${id}-llegada`}
                    type="datetime-local"
                    value={llegada}
                    max={ahora}
                    onChange={(e) => setLlegada(e.target.value)}
                    className={`${inputClass} ${campoTactil}`}
                  />
                  {limites.ultima && (
                    <p className="mt-1 text-[13px] text-muted-foreground">No antes del último registro: {formatearHora(limites.ultima)}</p>
                  )}
                </div>
              ) : (
                <p className="self-end text-[13px] text-muted-foreground">
                  La llegada a la oficina se corrige cuando el conductor la marque.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm movil-md:overflow-x-auto">
              <table className="w-full tabular-nums">
                <thead>
                  <tr className="text-left text-[12px] text-muted-foreground">
                    <th className="pb-1 font-medium" />
                    <th className="pb-1 font-medium">Antes</th>
                    <th className="pb-1 font-medium" />
                    <th className="pb-1 font-medium">Después</th>
                  </tr>
                </thead>
                <tbody>
                  <FilaCambio
                    etiqueta="Recorrido"
                    antes={formatearMinutos(antes.recorrido.minutos)}
                    despues={formatearMinutos(despues.recorrido.minutos)}
                    valorAntes={antes.recorrido.valor}
                    valorDespues={despues.recorrido.valor}
                  />
                  <FilaCambio
                    etiqueta="Toda la ruta · sugerido"
                    antes={formatearMinutos(antes.minutos)}
                    despues={formatearMinutos(minutosNuevos ?? antes.minutos)}
                    valorAntes={antes.valor}
                    valorDespues={despues.valor}
                    fuerte
                  />
                </tbody>
              </table>
              {despues.tarifa && (
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  Al valor hora de {formatearPesos(despues.tarifa.valor_hora)}. El sugerido es toda la ruta.
                </p>
              )}
              {antes.valor === null && despues.valor === null && antes.sin_sugerencia === "sin_tarifa" && (
                <p className="mt-1 text-[13px] text-muted-foreground">El conductor no tiene valor hora: no hay sugerido que cambie.</p>
              )}
            </div>

            <div>
              <label htmlFor={`${id}-explicacion`} className={etiquetaClass}>
                Explicación para el conductor <span className="font-normal text-muted-foreground">(opcional)</span>
              </label>
              <textarea
                id={`${id}-explicacion`}
                value={explicacion}
                onChange={(e) => setExplicacion(e.target.value)}
                maxLength={MAX_EXPLICACION_HORAS}
                rows={3}
                placeholder="Ej.: Marcaste la llegada al otro día; según bodega llegaste a las 5:30 p. m."
                className={`${textareaClass} max-sm:text-base`}
              />
              <p className="mt-1 flex items-start gap-1.5 text-[13px] text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                En su app la ruta queda marcada como corregida por logística, con las horas de antes y de ahora y esta
                explicación si la escribes.
              </p>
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
            <button
              type="submit"
              disabled={guardando || (!cambiaInicio && !cambiaLlegada)}
              className={`${botonPrimario} max-sm:order-first max-sm:h-11 max-sm:w-full`}
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clock className="h-4 w-4" />}
              Guardar corrección
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
