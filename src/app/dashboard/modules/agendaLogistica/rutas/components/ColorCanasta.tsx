"use client";

import React from "react";
import { coloresDeUnidad } from "@/lib/colores-canasta";

export function tieneColor(nombreUnidad: string): boolean {
  return coloresDeUnidad(nombreUnidad).length > 0;
}

/** Un punto por cada color de la canasta: "Verde-Rojo" → dos puntos, verde y rojo. */
export function MuestraColor({ nombreUnidad, className = "" }: { nombreUnidad: string; className?: string }) {
  const colores = coloresDeUnidad(nombreUnidad);
  if (colores.length === 0) return null;
  return (
    <span
      aria-hidden
      title={colores.map((c) => c.nombre).join(" y ")}
      className={`inline-flex flex-shrink-0 items-center gap-0.5 align-middle ${className}`}
    >
      {colores.map((c) => (
        <span
          key={c.nombre}
          className="inline-block h-3 w-3 rounded-full ring-1 ring-black/30 dark:ring-white/50"
          style={{ background: c.hex }}
        />
      ))}
    </span>
  );
}

export function UnidadConColor({ nombreUnidad }: { nombreUnidad: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 break-words">
      <MuestraColor nombreUnidad={nombreUnidad} />
      {nombreUnidad}
    </span>
  );
}
