"use client";

import React, { useState } from "react";
import { Cable, Check, Loader2, Minus, Pencil, Plug, Plus, X } from "lucide-react";
import {
  ADICIONALES_TULA,
  ADICIONAL_TULA_NOMBRES,
  MAX_ADICIONALES_TULA,
  textoAdicional,
  type AdicionalTula,
} from "../types/reservas";

const ICONOS: Record<AdicionalTula, typeof Plug> = {
  extensiones: Plug,
  cables: Cable,
};

const CLASE_CHIP =
  "inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs border border-teal-300 dark:border-teal-800 bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300";

interface AdicionalesTulaProps {
  extensiones: number;
  cables: number;
  editable: boolean;
  disabled?: boolean;
  onGuardar?: (clave: AdicionalTula, cantidad: number) => Promise<unknown>;
}

export default function AdicionalesTula({
  extensiones,
  cables,
  editable,
  disabled = false,
  onGuardar,
}: AdicionalesTulaProps) {
  const actuales: Record<AdicionalTula, number> = { extensiones, cables };
  const [editando, setEditando] = useState<AdicionalTula | null>(null);
  const [valor, setValor] = useState(0);
  const [guardando, setGuardando] = useState(false);

  const puedeEditar = editable && !!onGuardar;

  const abrir = (clave: AdicionalTula) => {
    setValor(actuales[clave] > 0 ? actuales[clave] : 1);
    setEditando(clave);
  };

  const guardar = async () => {
    if (!editando || !onGuardar) return;
    if (valor === actuales[editando]) {
      setEditando(null);
      return;
    }
    setGuardando(true);
    try {
      await onGuardar(editando, valor);
      setEditando(null);
    } catch {} finally {
      setGuardando(false);
    }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {ADICIONALES_TULA.map((clave) => {
        const { plural, singular, titulo } = ADICIONAL_TULA_NOMBRES[clave];
        const Icono = ICONOS[clave];
        const cantidad = actuales[clave];

        if (editando === clave) {
          return (
            <span key={clave} className="inline-flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-md border border-teal-400/70 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/30">
                <button
                  type="button"
                  onClick={() => setValor((v) => Math.max(v - 1, 0))}
                  disabled={guardando || valor <= 0}
                  aria-label={`Menos ${plural}`}
                  className="h-7 w-7 grid place-items-center rounded-l-md hover:bg-teal-100 dark:hover:bg-teal-900/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[1.75rem] text-center text-sm font-semibold tabular-nums" aria-live="polite">
                  {valor}
                </span>
                <button
                  type="button"
                  onClick={() => setValor((v) => Math.min(v + 1, MAX_ADICIONALES_TULA))}
                  disabled={guardando || valor >= MAX_ADICIONALES_TULA}
                  aria-label={`Más ${plural}`}
                  className="h-7 w-7 grid place-items-center rounded-r-md hover:bg-teal-100 dark:hover:bg-teal-900/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
                <Icono className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                {valor === 1 ? singular : plural}
              </span>
              <button
                type="button"
                onClick={guardar}
                disabled={guardando}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 cursor-pointer pointer-coarse:h-11"
              >
                {guardando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Guardar
              </button>
              <button
                type="button"
                onClick={() => setEditando(null)}
                disabled={guardando}
                aria-label="Descartar el cambio"
                title="Descartar el cambio"
                className="h-7 w-7 grid place-items-center rounded-md text-muted-foreground hover:bg-muted cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          );
        }

        if (cantidad > 0) {
          return puedeEditar ? (
            <button
              key={clave}
              type="button"
              onClick={() => abrir(clave)}
              disabled={disabled || !!editando}
              title={`Cambiar la cantidad de ${plural} que va con la tula (0 = ya no van)`}
              className={`${CLASE_CHIP} hover:bg-teal-200/70 dark:hover:bg-teal-900/50 disabled:opacity-50 cursor-pointer pointer-coarse:h-11`}
            >
              <Icono className="h-3.5 w-3.5" />
              {textoAdicional(clave, cantidad)}
              <Pencil className="h-3 w-3 opacity-70" />
            </button>
          ) : (
            <span key={clave} className={CLASE_CHIP}>
              <Icono className="h-3.5 w-3.5" />
              {textoAdicional(clave, cantidad)}
            </span>
          );
        }

        if (!puedeEditar) return null;

        return (
          <button
            key={clave}
            type="button"
            onClick={() => abrir(clave)}
            disabled={disabled || !!editando}
            title={`Agregar ${plural} a la tula. No se inventarían: solo se anota la cantidad que va.`}
            className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs border border-dashed border-input text-muted-foreground hover:text-foreground hover:border-teal-400 hover:bg-muted disabled:opacity-50 cursor-pointer pointer-coarse:h-11"
          >
            <Plus className="h-3.5 w-3.5" />
            {titulo}
          </button>
        );
      })}
    </span>
  );
}
