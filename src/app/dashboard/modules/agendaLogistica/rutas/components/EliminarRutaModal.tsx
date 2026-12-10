"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import type { Ruta } from "../types";
import { confirmaEliminacion, formatearRango, fraseParaEliminar } from "../types";
import { inputClass } from "../../inventario/components/formStyles";
import { botonPeligro, botonTexto, campoTactil, etiquetaClass } from "./ui";

interface Props {
  ruta: Ruta | null;
  aviso: string | null;
  onClose: () => void;
  onEliminar: (confirmacion: string) => Promise<void>;
}

function registrosDeRuta(ruta: Ruta): string | null {
  const entregas = ruta.paradas.filter((p) => p.entrega.estado !== "pendiente").length;
  const recogidas = ruta.paradas.filter((p) => p.recogida.estado !== "pendiente").length;
  if (entregas + recogidas === 0) return null;
  const partes = [
    entregas ? `${entregas} entrega${entregas === 1 ? "" : "s"}` : "",
    recogidas ? `${recogidas} recogida${recogidas === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  return `${partes.join(" y ")} ${entregas + recogidas === 1 ? "registrada" : "registradas"}`;
}

export default function EliminarRutaModal({ ruta, aviso, onClose, onEliminar }: Props) {
  const [escrito, setEscrito] = useState("");
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enviando = useRef(false);
  const id = useId();

  useEffect(() => {
    setEscrito("");
    setError(null);
  }, [ruta?.id]);

  useEffect(() => {
    if (!ruta) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !enviando.current) onClose();
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [ruta, onClose]);

  if (!ruta) return null;

  const etiqueta = ruta.codigo || `#${ruta.id}`;
  const frase = fraseParaEliminar(ruta);
  const coincide = confirmaEliminacion(escrito, ruta);
  const registros = registrosDeRuta(ruta);
  const servicios = ruta.paradas.length;

  const eliminar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coincide || enviando.current) return;
    enviando.current = true;
    setEliminando(true);
    setError(null);
    try {
      await onEliminar(escrito);
    } catch (err: any) {
      setError(err?.message || "No se pudo eliminar la ruta. Intenta de nuevo.");
    } finally {
      enviando.current = false;
      setEliminando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={eliminando ? undefined : onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg m-4 max-h-[92vh] overflow-y-auto hoja:m-0 hoja:flex hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:flex-col hoja:rounded-none hoja:border-0"
      >
        <form onSubmit={eliminar} className="hoja:flex hoja:flex-1 hoja:flex-col">
          <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-border hoja:sticky hoja:top-0 hoja:z-10 hoja:bg-card movil:px-4 movil:py-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="h-10 w-10 rounded-full grid place-items-center bg-red-500/10 text-red-600 dark:text-red-400 flex-shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 id={`${id}-titulo`} className="text-xl font-semibold text-foreground">
                  Eliminar <span className="font-mono max-sm:whitespace-nowrap">{etiqueta}</span>
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {ruta.conductor_nombre || "Sin conductor"} · {formatearRango(ruta.fecha_inicio, ruta.fecha_fin)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={eliminando}
              className="inline-flex items-center gap-1.5 h-9 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-muted cursor-pointer flex-shrink-0 pointer-coarse:h-11 movil:h-11"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
              Cerrar
            </button>
          </div>

          <div className="px-6 py-5 space-y-4 max-sm:px-4 hoja:flex-1">
            <p className="text-[15px] text-foreground">
              {registros ? (
                <>
                  La ruta ya tiene <strong className="font-semibold">{registros}</strong>, con su evidencia.
                </>
              ) : (
                aviso || "La ruta tiene fotos o firmas guardadas de entregas o recogidas."
              )}
            </p>

            <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-200">
              <p className="font-semibold">Se borra para siempre, sin forma de recuperarlo:</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                <li>
                  {servicios === 0
                    ? "la ruta;"
                    : servicios === 1
                      ? "la ruta y su servicio;"
                      : `la ruta y sus ${servicios} servicios;`}
                </li>
                <li>las fotos, firmas y notas de cada entrega y recogida;</li>
                <li>la bitácora de la ruta.</li>
              </ul>
            </div>

            <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>
                En la agenda y en Planeación, lo que hacía esta ruta vuelve a verse sin asignar, aunque ya se
                haya hecho.
              </li>
              <li>El equipo queda como esté en Reservas: eliminar la ruta no lo mueve.</li>
              {ruta.estado === "en_curso" && <li>El conductor la tiene en curso: desaparece de su celular.</li>}
            </ul>

            <div>
              <label htmlFor={`${id}-frase`} className={etiquetaClass}>
                Para confirmar, escribe{" "}
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[13px] font-semibold text-foreground">
                  {frase}
                </span>
              </label>
              <input
                id={`${id}-frase`}
                type="text"
                value={escrito}
                onChange={(e) => setEscrito(e.target.value)}
                disabled={eliminando}
                autoFocus
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className={`${inputClass} ${campoTactil}`}
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-2 max-sm:px-4 hoja:sticky hoja:bottom-0 hoja:bg-card">
            <button type="button" onClick={onClose} disabled={eliminando} className={`${botonTexto} max-sm:h-11 pointer-coarse:h-11`}>
              Cancelar
            </button>
            <button type="submit" disabled={!coincide || eliminando} className={`${botonPeligro} max-sm:h-11 max-sm:flex-1 pointer-coarse:h-11`}>
              {eliminando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {eliminando ? "Eliminando…" : "Eliminar ruta"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
