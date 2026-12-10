"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Loader2, Pencil, Plus, Ticket, X } from "lucide-react";
import { MAX_FICHOS } from "../types/fichos";

interface EditorFichosProps {
  cantidad: number;
  actualizadoPor?: string | null;
  actualizadoEn?: string | null;
  disabled?: boolean;
  onGuardar: (cantidad: number) => Promise<unknown>;
}

export default function EditorFichos({
  cantidad,
  actualizadoPor,
  actualizadoEn,
  disabled = false,
  onGuardar,
}: EditorFichosProps) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editando) inputRef.current?.select();
  }, [editando]);

  const abrir = () => {
    setTexto(cantidad > 0 ? String(cantidad) : "");
    setError(null);
    setEditando(true);
  };

  const guardar = async () => {
    const limpio = texto.trim();
    const nuevo = limpio === "" ? 0 : Number(limpio);
    if (!Number.isInteger(nuevo) || nuevo < 0 || nuevo > MAX_FICHOS) {
      setError(`Escribe un número entero entre 0 y ${MAX_FICHOS}.`);
      return;
    }
    if (nuevo === cantidad) {
      setEditando(false);
      return;
    }
    setGuardando(true);
    try {
      await onGuardar(nuevo);
      setEditando(false);
    } catch {} finally {
      setGuardando(false);
    }
  };

  if (editando) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <span className="relative">
          <Ticket className="h-3.5 w-3.5 text-muted-foreground absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_FICHOS}
            step={1}
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                guardar();
              }
              if (e.key === "Escape") setEditando(false);
            }}
            disabled={guardando}
            placeholder="0"
            aria-label="Fichos que se mandan"
            aria-invalid={!!error}
            className={`h-8 w-28 rounded-md border bg-background pl-7 pr-2 text-sm tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring/40 pointer-coarse:h-11 ${
              error ? "border-destructive" : "border-input focus-visible:border-ring"
            }`}
          />
        </span>
        <button
          type="button"
          onClick={guardar}
          disabled={guardando}
          className="inline-flex items-center gap-1 h-8 px-3 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 cursor-pointer pointer-coarse:h-11"
        >
          {guardando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          Guardar
        </button>
        <button
          type="button"
          onClick={() => setEditando(false)}
          disabled={guardando}
          aria-label="Cancelar"
          title="Cancelar (Esc)"
          className="h-8 w-8 grid place-items-center rounded-md text-muted-foreground hover:bg-muted cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        {error && <span className="w-full text-xs text-destructive">{error}</span>}
      </span>
    );
  }

  if (cantidad > 0) {
    const cuando = actualizadoEn
      ? new Date(actualizadoEn).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })
      : null;
    return (
      <>
        <button
          type="button"
          onClick={abrir}
          disabled={disabled}
          title={`Cambiar los fichos${actualizadoPor ? ` · último cambio: ${actualizadoPor}` : ""}${
            cuando ? `, ${cuando}` : ""
          }`}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs border border-sky-300 dark:border-sky-800 bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 hover:bg-sky-200/70 dark:hover:bg-sky-900/50 disabled:opacity-50 cursor-pointer pointer-coarse:h-11"
        >
          <Ticket className="h-3.5 w-3.5" />
          {cantidad} fichos
          <Pencil className="h-3 w-3 opacity-70" />
        </button>
        {(actualizadoPor || cuando) && (
          <span className="hidden pointer-coarse:inline text-[11px] text-muted-foreground">
            Último cambio{actualizadoPor ? `: ${actualizadoPor}` : ""}
            {cuando ? `, ${cuando}` : ""}
          </span>
        )}
      </>
    );
  }

  return (
    <button
      type="button"
      onClick={abrir}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs border border-dashed border-input text-muted-foreground hover:text-foreground hover:border-primary/50 hover:bg-muted disabled:opacity-50 cursor-pointer pointer-coarse:h-11"
    >
      <Plus className="h-3.5 w-3.5" />
      Agregar fichos
    </button>
  );
}
