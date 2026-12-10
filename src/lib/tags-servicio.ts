export const GRUPO_TAGS = "tag_service_type";

export interface TagServicio {
  id: string;
  label: string;
  value: string;
  color: string;
  editable: boolean;
}

export type TagVariant = "solid" | "outline";

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

export function normalizarCodigo(s: string): string {
  return sinTildes(String(s ?? "").toLowerCase().trim()).replace(/%20/g, "_").replace(/\s+/g, "_");
}

export function normalizarEtiqueta(s: string): string {
  return sinTildes(String(s ?? "").toLowerCase()).replace(/\s+/g, " ").trim();
}

function claveCss(s: string): string {
  return sinTildes(String(s ?? "").toLowerCase()).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function codigoDesdeEtiqueta(label: string): string {
  return sinTildes(String(label ?? "").toLowerCase()).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
}

interface TagFijo {
  etiqueta: string;
  color: string;
  solido: string;
  contorno: string;
}

export const TAGS_FIJOS: Record<string, TagFijo> = {
  asamblea_flexible: { etiqueta: "Asamblea Flexible", color: "#0ea5e9", solido: "bg-[#0ea5e9] text-white", contorno: "border border-[#0ea5e9] text-[#0ea5e9] bg-transparent" },
  asamblea_mixta: { etiqueta: "Asamblea Mixta", color: "#8b5cf6", solido: "bg-[#8b5cf6] text-white", contorno: "border border-[#8b5cf6] text-[#8b5cf6] bg-transparent" },
  asamblea_presencial: { etiqueta: "Asamblea Presencial", color: "#14b8a6", solido: "bg-[#14b8a6] text-white", contorno: "border border-[#14b8a6] text-[#14b8a6] bg-transparent" },
  asamblea_virtual: { etiqueta: "Asamblea Virtual", color: "#6366f1", solido: "bg-[#6366f1] text-white", contorno: "border border-[#6366f1] text-[#6366f1] bg-transparent" },
  asamblea_3horas: { etiqueta: "Asamblea 3 Horas", color: "#10b981", solido: "bg-[#10b981] text-white", contorno: "border border-[#10b981] text-[#10b981] bg-transparent" },
  consulta_virtual: { etiqueta: "Consulta Virtual", color: "#38bdf8", solido: "bg-[#38bdf8] text-white", contorno: "border border-[#38bdf8] text-[#38bdf8] bg-transparent" },
  corte_directo: { etiqueta: "Corte Directo", color: "#ef4444", solido: "bg-[#ef4444] text-white", contorno: "border border-[#ef4444] text-[#ef4444] bg-transparent" },
  estacion_cafe: { etiqueta: "Estación Café", color: "#fbbf24", solido: "bg-[#fbbf24] text-[#1f2937]", contorno: "border border-[#fbbf24] text-[#fbbf24] bg-transparent" },
  fiestas_halloween: { etiqueta: "Fiestas Halloween", color: "#fb923c", solido: "bg-[#fb923c] text-white", contorno: "border border-[#fb923c] text-[#fb923c] bg-transparent" },
  grabacion: { etiqueta: "Grabación", color: "#f43f5e", solido: "bg-[#f43f5e] text-white", contorno: "border border-[#f43f5e] text-[#f43f5e] bg-transparent" },
  indumentaria: { etiqueta: "Indumentaria", color: "#9ca3af", solido: "bg-[#9ca3af] text-white", contorno: "border border-[#9ca3af] text-[#9ca3af] bg-transparent" },
  navidad: { etiqueta: "Navidad", color: "#f87171", solido: "bg-[#f87171] text-white", contorno: "border border-[#f87171] text-[#f87171] bg-transparent" },
  pantalla: { etiqueta: "Pantalla Doble", color: "#60a5fa", solido: "bg-[#60a5fa] text-white", contorno: "border border-[#60a5fa] text-[#60a5fa] bg-transparent" },
  refrigerio: { etiqueta: "Refrigerio", color: "#f472b6", solido: "bg-[#f472b6] text-white", contorno: "border border-[#f472b6] text-[#f472b6] bg-transparent" },
  "asistencia+votacion": { etiqueta: "Asistencia + Votación", color: "#f59e0b", solido: "bg-[#f59e0b] text-white", contorno: "border border-[#f59e0b] text-[#f59e0b] bg-transparent" },
  registro_asistencia: { etiqueta: "Registro Asistencia", color: "#fb923c", solido: "bg-[#fb923c] text-white", contorno: "border border-[#fb923c] text-[#fb923c] bg-transparent" },
  relatoria_acta: { etiqueta: "Relatoría Acta", color: "#fbbf24", solido: "bg-[#fbbf24] text-[#1f2937]", contorno: "border border-[#fbbf24] text-[#fbbf24] bg-transparent" },
  solo_videobeam: { etiqueta: "Solo Videobeam", color: "#3b82f6", solido: "bg-[#3b82f6] text-white", contorno: "border border-[#3b82f6] text-[#3b82f6] bg-transparent" },
  solo_sonido_completo: { etiqueta: "Sonido Completo", color: "#a855f7", solido: "bg-[#a855f7] text-white", contorno: "border border-[#a855f7] text-[#a855f7] bg-transparent" },
  sonido_doble: { etiqueta: "Sonido Doble", color: "#d946ef", solido: "bg-[#d946ef] text-white", contorno: "border border-[#d946ef] text-[#d946ef] bg-transparent" },
  transcripcion_de_audio: { etiqueta: "Transcripción de Audio", color: "#facc15", solido: "bg-[#facc15] text-[#1f2937]", contorno: "border border-[#facc15] text-[#facc15] bg-transparent" },
  video_beam: { etiqueta: "Video Beam", color: "#3b82f6", solido: "bg-[#3b82f6] text-white", contorno: "border border-[#3b82f6] text-[#3b82f6] bg-transparent" },
  videobeam_pantalla: { etiqueta: "Videobeam Pantalla", color: "#2563eb", solido: "bg-[#2563eb] text-white", contorno: "border border-[#2563eb] text-[#2563eb] bg-transparent" },
};

export const ETIQUETAS_FIJAS: string[] = Object.values(TAGS_FIJOS).map((t) => t.etiqueta);

export function tagFijo(value: string): TagFijo | undefined {
  return TAGS_FIJOS[normalizarCodigo(value)];
}

export function etiquetaDeTag(token: string, etiquetasCatalogo: Map<string, string>): string {
  const fijo = tagFijo(token);
  if (fijo) return fijo.etiqueta;
  return etiquetasCatalogo.get(normalizarCodigo(token)) || token;
}

const PALETA_SOLID: Record<string, string> = {};
const PALETA_OUTLINE: Record<string, string> = {};
for (const t of Object.values(TAGS_FIJOS)) {
  PALETA_SOLID[t.etiqueta.toLowerCase()] = t.solido;
  PALETA_OUTLINE[t.etiqueta.toLowerCase()] = t.contorno;
}

const ALIASES: Record<string, string> = {
  videobeam: "video beam",
  "video-beam": "video beam",
  "relatoria acta": "relatoría acta",
  "transcripcion de audio": "transcripción de audio",
  "asistencia + votacion": "asistencia + votación",
  pantalla: "pantalla doble",
  "solo sonido completo": "sonido completo",
};

function normalizeTag(s: string): string {
  const t = (s || "").trim().toLowerCase();
  const deaccent = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const base = deaccent(t);
  const aliasKey = base.replace(/\s+/g, " ");
  const aliased = ALIASES[aliasKey] || t;
  return aliased;
}

function clasesPersonalizado(clave: string, variant: TagVariant): string {
  const base = variant === "outline"
    ? "border border-foreground/20 text-foreground/80 bg-transparent"
    : "bg-muted text-foreground/80";
  return `${base} tag-servicio--${variant} tag-k-${claveCss(clave)}`;
}

export function resolveTagClasses(label: string, variant: TagVariant = "solid"): string {
  const n = normalizeTag(label);
  const pick = variant === "outline" ? PALETA_OUTLINE : PALETA_SOLID;
  const
    direct = pick[n],
    deaccent = pick[n.normalize("NFD").replace(/[̀-ͯ]/g, "")],
    nospace = pick[n.replace(/\s+/g, "")];
  const cls = direct || deaccent || nospace;
  if (cls) return cls;
  return clasesPersonalizado(label, variant);
}

export function chocaConTagFijo(label: string): boolean {
  const n = normalizeTag(label);
  if (PALETA_SOLID[n] || PALETA_SOLID[sinTildes(n)] || PALETA_SOLID[n.replace(/\s+/g, "")]) return true;
  const e = normalizarEtiqueta(label);
  return Object.entries(TAGS_FIJOS).some(
    ([codigo, t]) => normalizarEtiqueta(t.etiqueta) === e || normalizarEtiqueta(codigo.replace(/_/g, " ")) === e
  );
}

export function esColorValido(c: unknown): c is string {
  return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
}

function luminancia(hex: string): number {
  const canal = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

function esColorClaro(hex: string): boolean {
  return luminancia(hex) > 0.5;
}

export function colorTexto(hex: string): string {
  return esColorClaro(hex) ? "#1f2937" : "#ffffff";
}

export const PALETA_SUGERIDA: string[] = [
  "#ef4444", "#dc2626", "#f43f5e", "#ec4899", "#d946ef", "#a855f7", "#8b5cf6",
  "#6366f1", "#4338ca", "#2563eb", "#3b82f6", "#0ea5e9", "#06b6d4", "#14b8a6",
  "#10b981", "#22c55e", "#16a34a", "#84cc16", "#eab308", "#f59e0b", "#f97316",
  "#78350f", "#791359", "#334155", "#64748b", "#111827",
];

export function colorPorDefecto(value: string): string {
  let h = 0;
  for (const ch of normalizarCodigo(value)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETA_SUGERIDA[h % PALETA_SUGERIDA.length];
}

export function cssTagsPersonalizados(tags: TagServicio[]): string {
  const reglas: string[] = [];
  for (const t of tags) {
    if (!t.editable || !esColorValido(t.color)) continue;
    const c = t.color;
    const tinta = esColorClaro(c) ? `color-mix(in srgb, ${c} 60%, #000)` : c;
    const tintaOscuro = `color-mix(in srgb, ${c} 65%, #fff)`;
    const claves = new Set([claveCss(t.label), claveCss(t.value)].filter(Boolean));
    for (const k of claves) {
      reglas.push(
        `.tag-servicio--solid.tag-k-${k}{background-color:${c};color:${colorTexto(c)}}`,
        `.tag-servicio--outline.tag-k-${k}{border-color:${c};color:${tinta}}`,
        `.dark .tag-servicio--outline.tag-k-${k}{border-color:${tintaOscuro};color:${tintaOscuro}}`,
      );
    }
  }
  return reglas.join("\n");
}
