import type { CSSProperties } from "react";

export type TextoTagLogistica = "auto" | "negro" | "blanco";
export type UsoTagLogistica = "columna" | "fila";

export interface TagLogistica {
  id: string;
  clave: string;
  nombre: string;
  color: string;
  texto: TextoTagLogistica;
  enColumna: boolean;
  enFila: boolean;
  orden: number;
}

export interface ConteoUsoTagLogistica {
  columna: number;
  fila: number;
}

export const MAX_NOMBRE_TAG_LOGISTICA = 40;

export const TEXTOS_TAG_LOGISTICA: readonly TextoTagLogistica[] = ["auto", "negro", "blanco"];

export function normalizarTagLogistica(s: unknown): string {
  return String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function mismoTagLogistica(a: unknown, b: unknown): boolean {
  const na = normalizarTagLogistica(a);
  return na !== "" && na === normalizarTagLogistica(b);
}

export function esColorTagLogistica(c: unknown): c is string {
  return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
}

export function esTextoTagLogistica(t: unknown): t is TextoTagLogistica {
  return typeof t === "string" && (TEXTOS_TAG_LOGISTICA as readonly string[]).includes(t);
}

function luminancia(hex: string): number {
  const canal = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

export function colorTextoTagLogistica(tag: Pick<TagLogistica, "color" | "texto">): string {
  if (tag.texto === "negro") return "#000000";
  if (tag.texto === "blanco") return "#ffffff";
  return luminancia(tag.color) >= 0.179 ? "#000000" : "#ffffff";
}

export function estiloTagLogistica(tag: Pick<TagLogistica, "color" | "texto">): CSSProperties {
  return { backgroundColor: tag.color, color: colorTextoTagLogistica(tag), borderColor: "transparent" };
}

export function indexarTagsLogistica(tags: TagLogistica[]): Map<string, TagLogistica> {
  const indice = new Map<string, TagLogistica>();
  for (const t of tags) indice.set(normalizarTagLogistica(t.clave), t);
  for (const t of tags) {
    const n = normalizarTagLogistica(t.nombre);
    if (!indice.has(n)) indice.set(n, t);
  }
  return indice;
}

export function usaTagLogistica(tag: TagLogistica, uso: UsoTagLogistica): boolean {
  return uso === "fila" ? tag.enFila : tag.enColumna;
}

function tono(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

const COLORES_PALETA = [
  "#a1c384", "#fdd87d", "#c084fc", "#60a5fa", "#713f12", "#f87171", "#f78dcc", "#443f42",
  "#ec7e1d", "#791359", "#5c76bf", "#2dd4bf", "#d946ef", "#06b6d4", "#84cc16", "#38bdf8",
  "#fb7185", "#8b5cf6", "#4338ca", "#ef4444", "#f59e0b", "#22c55e", "#16a34a", "#2563eb",
  "#64748b", "#111827",
];

export const PALETA_TAGS_LOGISTICA: string[] = [...new Set(COLORES_PALETA)].sort((a, b) => {
  const ta = tono(a);
  const tb = tono(b);
  const grisA = ta.s < 0.15;
  const grisB = tb.s < 0.15;
  if (grisA !== grisB) return grisA ? 1 : -1;
  if (grisA) return tb.l - ta.l;
  return ta.h - tb.h || tb.l - ta.l;
});
