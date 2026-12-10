"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Info, Loader2, Pencil, X } from "lucide-react";
import { MAX_MOTIVO_VALOR, MAX_VALOR_RUTA, formatearMinutos, formatearPesos, type ResumenCobroLinea } from "@/lib/rutas-tarifas";
import { inputClass, textareaClass } from "../../inventario/components/formStyles";
import { botonPrimario, botonTexto, campoTactil, etiquetaClass } from "./ui";

export interface LineaACambiar {
  cuentaId: string;
  rutaId: number;
  codigo: string;
  conductor: string | null;
  valor: number;
  resumen: ResumenCobroLinea;
  /** El sugerido de hoy (toda la ruta), si lo hay. */
  sugeridoHoy: number | null;
}

/**
 * Logística le cambia el valor a una ruta sin devolver la cuenta. El
 * conductor ve en su app la novedad: la ruta, el antes, el después y la
 * explicación, que es opcional.
 */
export default function CambiarValorModal({
  linea, onClose, onGuardar,
}: {
  linea: LineaACambiar | null;
  onClose: () => void;
  onGuardar: (valor: number, explicacion: string | null) => Promise<void>;
}) {
  const id = useId();
  const [valor, setValor] = useState("");
  const [explicacion, setExplicacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enviando = useRef(false);

  useEffect(() => {
    if (!linea) return;
    const inicial = linea.sugeridoHoy ?? linea.valor;
    setValor(inicial.toLocaleString("es-CO"));
    setExplicacion("");
    setError(null);
    setGuardando(false);
    // Solo al abrir: el refresco de la lista no pisa lo que se escribe.
  }, [linea?.cuentaId, linea?.rutaId]);

  useEffect(() => {
    if (!linea) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !enviando.current) onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [linea, onClose]);

  if (!linea) return null;

  const numero = Number(valor.replace(/\D/g, "")) || 0;
  const diferencia = numero ? numero - linea.valor : 0;
  const recorrido = linea.resumen.recorrido;
  const atajos = [
    linea.sugeridoHoy !== null && { etiqueta: "Sugerido · toda la ruta", valor: linea.sugeridoHoy },
    recorrido.valor !== null && { etiqueta: "Solo el recorrido", valor: recorrido.valor },
  ].filter(Boolean) as { etiqueta: string; valor: number }[];

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando.current) return;
    if (numero < 1) {
      setError("Escribe el valor en pesos.");
      return;
    }
    if (numero > MAX_VALOR_RUTA) {
      setError("Ese valor es demasiado alto: revisa que no sobren ceros.");
      return;
    }
    if (numero === linea.valor) {
      setError("Ese ya es el valor de la ruta.");
      return;
    }
    enviando.current = true;
    setGuardando(true);
    setError(null);
    try {
      await onGuardar(numero, explicacion.trim() || null);
    } catch (err: any) {
      setError(err?.message || "No se pudo cambiar el valor.");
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
              Cambiar el valor de {linea.codigo}
            </h2>
            <p className="text-sm text-muted-foreground break-words">
              {linea.conductor || "Conductor"} · {linea.cuentaId}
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
            <dl className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-4 gap-y-1.5 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm tabular-nums">
              <dt className="text-muted-foreground">Recorrido</dt>
              <dd className="text-right text-foreground">{formatearMinutos(recorrido.minutos)}</dd>
              <dd className="text-right text-foreground">{recorrido.valor !== null ? formatearPesos(recorrido.valor) : "—"}</dd>
              <dt className="text-muted-foreground">Toda la ruta · sugerido</dt>
              <dd className="text-right text-foreground">{formatearMinutos(linea.resumen.minutos)}</dd>
              <dd className="text-right font-semibold text-foreground">{formatearPesos(linea.sugeridoHoy)}</dd>
              <dt className="font-medium text-foreground">Cobra el conductor</dt>
              <dd />
              <dd className="text-right font-semibold text-foreground">{formatearPesos(linea.valor)}</dd>
            </dl>
            {linea.resumen.motivo && (
              <p className="-mt-2 text-[13px] text-muted-foreground">
                Su explicación: <span className="text-foreground">«{linea.resumen.motivo}»</span>
              </p>
            )}

            <div>
              <label htmlFor={`${id}-valor`} className={etiquetaClass}>
                Valor nuevo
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
                    const digitos = e.target.value.replace(/\D/g, "").slice(0, 9);
                    setValor(digitos ? Number(digitos).toLocaleString("es-CO") : "");
                  }}
                  className={`${inputClass} ${campoTactil} pl-7 text-base font-semibold tabular-nums`}
                />
              </div>
              {atajos.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {atajos.map((a) => (
                    <button
                      key={a.etiqueta}
                      type="button"
                      onClick={() => setValor(a.valor.toLocaleString("es-CO"))}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[13px] font-medium text-foreground hover:bg-muted cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-sm:min-h-10"
                    >
                      {a.etiqueta}: {formatearPesos(a.valor)}
                    </button>
                  ))}
                </div>
              )}
              {diferencia !== 0 && (
                <p className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">
                  {diferencia > 0 ? "+" : "−"} {formatearPesos(Math.abs(diferencia))} frente a lo que cobra el conductor
                </p>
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
                maxLength={MAX_MOTIVO_VALOR}
                rows={3}
                placeholder="Ej.: El parqueadero no se paga aparte; queda el valor de toda la ruta."
                className={`${textareaClass} max-sm:text-base`}
              />
              <p className="mt-1 flex items-start gap-1.5 text-[13px] text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
                En su app le aparece una novedad en la cuenta con la ruta, el valor de antes y el de ahora y esta explicación
                si la escribes. La cuenta sigue por aprobar con el valor nuevo: no hace falta devolverla.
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
              disabled={guardando || numero < 1 || numero === linea.valor}
              className={`${botonPrimario} max-sm:order-first max-sm:h-11 max-sm:w-full`}
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
              Guardar valor
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
