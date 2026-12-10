"use client";

import React, { useMemo, useState } from "react";
import { Check, CircleCheck, CopyPlus, Loader2, Search, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizarTexto, type ModeloFrecuente } from "../types/ficha";
import type { UnidadEquipo } from "../types/unidades";
import { inputClass } from "./formStyles";

export interface ResultadoCopia {
  clave: string;
  fuenteNombre: string;
  cantidad: number;
}

interface AyudaCopiarFichaProps {
  esEdicion: boolean;
  modelos: ModeloFrecuente[];
  clavePropia: string | null;
  otrasUnidades: UnidadEquipo[];
  copia: ResultadoCopia | null;
  onCopiarModelo: (modelo: ModeloFrecuente) => void;
  onCopiarUnidad: (unidad: UnidadEquipo) => Promise<void>;
  onDeshacer: () => void;
}

const chip =
  "inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs cursor-pointer pointer-coarse:py-2.5";

export default function AyudaCopiarFicha({
  esEdicion,
  modelos,
  clavePropia,
  otrasUnidades,
  copia,
  onCopiarModelo,
  onCopiarUnidad,
  onDeshacer,
}: AyudaCopiarFichaProps) {
  const [buscando, setBuscando] = useState(false);
  const [filtro, setFiltro] = useState("");
  const [cargandoId, setCargandoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const encontradas = useMemo(() => {
    const q = normalizarTexto(filtro.trim());
    const lista = q
      ? otrasUnidades.filter((u) => normalizarTexto([u.nombre, u.grupo, u.rfid].filter(Boolean).join(" ")).includes(q))
      : otrasUnidades;
    return lista.slice(0, 50);
  }, [filtro, otrasUnidades]);

  const copiarUnidad = async (u: UnidadEquipo) => {
    setError(null);
    setCargandoId(u.id);
    try {
      await onCopiarUnidad(u);
      setBuscando(false);
      setFiltro("");
    } catch (err: any) {
      setError(err?.message || "No se pudo copiar la ficha de esa unidad.");
    } finally {
      setCargandoId(null);
    }
  };

  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3.5 space-y-2.5 dark:border-sky-900 dark:bg-sky-950/20">
      <div className="flex items-start gap-2.5">
        <div className="p-1.5 rounded-md bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
          <CopyPlus className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {esEdicion ? "¿Le faltan datos?" : "¿Es igual a otra unidad?"}
          </p>
          <p className="text-xs text-muted-foreground">
            {esEdicion
              ? "Completa los campos vacíos con la ficha de una unidad del mismo modelo. Lo que ya está escrito no se cambia."
              : "Copia la ficha del mismo modelo y cambia solo lo que es distinto."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {modelos.map((m) => {
          const activo = copia?.clave === `modelo:${m.clave}`;
          const propio = m.clave === clavePropia;
          return (
            <button
              key={m.clave}
              type="button"
              onClick={() => onCopiarModelo(m)}
              title={propio ? "Mismo modelo de esta unidad" : `Copiar la ficha de una unidad ${m.etiqueta}`}
              aria-pressed={activo}
              className={cn(
                chip,
                activo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:bg-muted"
              )}
            >
              {activo && <Check className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{m.etiqueta}</span>
              {propio && !activo && <span className="shrink-0 rounded-full bg-sky-100 px-1.5 text-[10px] text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">mismo modelo</span>}
              <span className={cn("shrink-0", activo ? "opacity-70" : "text-muted-foreground")}>
                · {m.unidades} unidades
              </span>
            </button>
          );
        })}
        {otrasUnidades.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setBuscando((v) => !v);
              setError(null);
            }}
            aria-expanded={buscando}
            className={cn(
              chip,
              "border-dashed border-input text-muted-foreground hover:bg-muted",
              copia?.clave.startsWith("unidad:") && "border-solid border-primary text-foreground"
            )}
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            {modelos.length ? "Otra unidad…" : "Copiar de otra unidad…"}
          </button>
        )}
      </div>

      {buscando && (
        <div className="rounded-md border border-border bg-background p-2 space-y-1.5">
          <div className="flex gap-1.5">
            <input
              className={inputClass}
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Busca por nombre, grupo o RFID"
              aria-label="Buscar unidad para copiar su ficha"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setBuscando(false)}
              aria-label="Cerrar búsqueda"
              className="px-2 rounded-md border border-input text-muted-foreground hover:bg-muted cursor-pointer pointer-coarse:px-3.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto">
            {encontradas.length === 0 ? (
              <p className="px-2 py-3 text-xs text-muted-foreground">No hay unidades que coincidan.</p>
            ) : (
              encontradas.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  disabled={!!cargandoId}
                  onClick={() => copiarUnidad(u)}
                  className="w-full flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted disabled:opacity-60 cursor-pointer pointer-coarse:py-2.5"
                >
                  <span className="min-w-0 flex-1 truncate">{u.nombre}</span>
                  {u.grupo && <span className="shrink-0 text-xs text-muted-foreground">{u.grupo}</span>}
                  {cargandoId === u.id && <Loader2 className="w-4 h-4 shrink-0 animate-spin text-primary" />}
                </button>
              ))
            )}
          </div>
          {error && <p className="px-2 text-xs text-destructive">{error}</p>}
        </div>
      )}

      {copia && (
        <div className="flex flex-col items-start gap-2 rounded-md border border-sky-200 bg-background px-3 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-sky-900">
          <p className="text-xs text-foreground">
            <CircleCheck className="inline-block w-4 h-4 mr-1 -mt-0.5 text-emerald-600" />
            {copia.cantidad > 0 ? (
              <>
                Se copiaron <b>{copia.cantidad} {copia.cantidad === 1 ? "campo" : "campos"}</b> de «{copia.fuenteNombre}».
                Quedan en azul para que los revises.
              </>
            ) : (
              <>La ficha de «{copia.fuenteNombre}» no tenía nada nuevo para completar.</>
            )}
          </p>
          <button
            type="button"
            onClick={onDeshacer}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-300 pointer-coarse:min-h-11"
          >
            <Undo2 className="w-3.5 h-3.5" />
            {copia.cantidad > 0 ? "Deshacer" : "Cerrar"}
          </button>
        </div>
      )}
    </div>
  );
}
