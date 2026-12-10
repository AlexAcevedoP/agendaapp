"use client";

import React from "react";

const PALETA = [
  "#2563EB",
  "#EA580C",
  "#0D9488",
  "#DB2777",
  "#7C3AED",
  "#4D7C0F",
  "#0891B2",
  "#A16207",
  "#4F46E5",
  "#C026D3",
  "#15803D",
  "#BE123C",
  "#0369A1",
  "#9333EA",
  "#B45309",
  "#475569",
];

function compararIds(a: string, b: string): number {
  const na = Number(a);
  const nb = Number(b);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  return a.localeCompare(b);
}

export function coloresDeConductores(ids: string[]): Map<string, string> {
  const orden = Array.from(new Set(ids)).sort(compararIds);
  return new Map(orden.map((id, i) => [id, PALETA[i % PALETA.length]]));
}

export function colorDeConductor(colores: Map<string, string>, id: string): string {
  const color = colores.get(id);
  if (color) return color;
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

export function inicialesConductor(nombre: string | null): string {
  const palabras = (nombre ?? "").trim().split(/\s+/).filter(Boolean);
  return palabras.slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join("") || "?";
}

export function AvatarConductor({
  nombre, color, className = "h-9 w-9 text-[13px]",
}: {
  nombre: string | null;
  color: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`grid flex-shrink-0 place-items-center rounded-full font-semibold ${
        color ? "text-white" : "bg-muted text-muted-foreground"
      } ${className}`}
      style={color ? { background: color } : undefined}
    >
      {inicialesConductor(nombre)}
    </span>
  );
}

export function FranjaConductor({ color }: { color: string | null }) {
  if (!color) return null;
  return <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: color }} />;
}
