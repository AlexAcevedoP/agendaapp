"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";

export type SeccionEncabezado<K extends string> = {
  key: K;
  label: string;
  /** Texto para pantallas pequeñas cuando la etiqueta es larga */
  corto?: string;
  icon: LucideIcon;
};

type Props<K extends string> = {
  secciones: readonly SeccionEncabezado<K>[];
  activa: K;
  onCambiar: (key: K) => void;
  ariaLabel: string;
};

/**
 * Selector de secciones de un módulo, con el mismo estilo que el de Contactos Prestadores.
 * Desde `lg` va en el header del dashboard (slot `encabezado-modulo-slot`); en pantallas
 * más pequeñas, o si el slot no existe, queda arriba del contenido a todo el ancho.
 */
export default function SelectorSeccionEncabezado<K extends string>({ secciones, activa, onCambiar, ariaLabel }: Props<K>) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("encabezado-modulo-slot")); }, []);

  const boton = (s: SeccionEncabezado<K>, compacto: boolean) => {
    const esActiva = s.key === activa;
    return (
      <button
        key={s.key}
        type="button"
        onClick={() => onCambiar(s.key)}
        aria-pressed={esActiva}
        className={`cursor-pointer inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${compacto
          ? "px-2.5 py-1 area-tactil"
          : "flex-auto px-2 py-1.5 pointer-coarse:min-h-11"} ${esActiva
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:text-foreground"}`}
      >
        <s.icon className={`h-4 w-4 flex-shrink-0 ${compacto ? "" : "max-sm:hidden"}`} />
        {s.corto ? (
          <>
            <span className={compacto ? "xl:hidden" : "sm:hidden"}>{s.corto}</span>
            <span className={compacto ? "max-xl:hidden" : "max-sm:hidden"}>{s.label}</span>
          </>
        ) : (
          s.label
        )}
      </button>
    );
  };

  const grupo = (compacto: boolean) => (
    <div
      className={`${compacto ? "inline-flex" : "flex sm:inline-flex"} rounded-lg border border-border bg-card p-0.5`}
      role="group"
      aria-label={ariaLabel}
    >
      {secciones.map((s) => boton(s, compacto))}
    </div>
  );

  if (!slot) return grupo(false);

  return (
    <>
      {createPortal(<div className="max-lg:hidden">{grupo(true)}</div>, slot)}
      <div className="lg:hidden">{grupo(false)}</div>
    </>
  );
}
