import type { ModuleId } from "@/types/permissions";

export const AREAS_AVISO = [
  "agendas-asesorias",
  "agenda-rh",
  "calendario-contabilidad",
  "agendas-lectura",
  "agenda-logistica",
] as const satisfies readonly ModuleId[];

export type AreaAviso = (typeof AREAS_AVISO)[number];

export const PRIORIDAD_AREAS: readonly AreaAviso[] = [
  "agenda-logistica",
  "calendario-contabilidad",
  "agenda-rh",
  "agendas-asesorias",
  "agendas-lectura",
];

export const SECCION_POR_AREA: Record<AreaAviso, string> = {
  "agendas-asesorias": "general",
  "agenda-rh": "roles",
  "calendario-contabilidad": "cotizacion",
  "agendas-lectura": "general",
  "agenda-logistica": "general",
};

export const ORIGENES_CLIC = ["toast", "campana", "historial", "calendario"] as const;

export type OrigenClic = (typeof ORIGENES_CLIC)[number];

export const MINUTOS_VISIBLE_TRAS_ABRIR = 5;
export const DIAS_EN_CAMPANA = 7;
export const POR_PAGINA_HISTORIAL = 20;

export const FILTROS_HISTORIAL = [
  "todas",
  "sin-abrir",
  "deshechas",
  ...AREAS_AVISO.map((a) => `sin-abrir:${a}` as const),
] as const;

export type FiltroHistorial = (typeof FILTROS_HISTORIAL)[number];

export function esAreaAviso(valor: unknown): valor is AreaAviso {
  return typeof valor === "string" && (AREAS_AVISO as readonly string[]).includes(valor);
}

export function esOrigenClic(valor: unknown): valor is OrigenClic {
  return typeof valor === "string" && (ORIGENES_CLIC as readonly string[]).includes(valor);
}

export function esFiltroHistorial(valor: unknown): valor is FiltroHistorial {
  return typeof valor === "string" && (FILTROS_HISTORIAL as readonly string[]).includes(valor);
}

export interface AperturaArea {
  nombre: string | null;
  mia: boolean;
  en: string;
}

export interface AvisoConfirmacion {
  id: number;
  cotizacion: string;
  cliente: string | null;
  servicio: string | null;
  fechaServicio: string | null;
  comentario: string | null;
  confirmadoPor: string | null;
  confirmadoEn: string;
  aperturas: Partial<Record<AreaAviso, AperturaArea>>;
}

export type TipoCambioConfirmacion = "confirmada" | "deshecha";

export interface CambioConfirmacion {
  clave: string;
  cotizacion: string;
  tipo: TipoCambioConfirmacion;
  nombre: string | null;
  comentario: string | null;
  en: string;
  mio: boolean;
}

export interface RespuestaAvisos {
  ahora: string;
  areas: AreaAviso[];
  avisos: AvisoConfirmacion[];
  cambios: CambioConfirmacion[];
}

export interface ClicAviso {
  area: AreaAviso;
  nombre: string | null;
  mio: boolean;
  en: string;
  origen: OrigenClic;
}

export interface AvisoHistorial extends AvisoConfirmacion {
  deshechoPor: string | null;
  deshechoEn: string | null;
  clics: ClicAviso[];
}

export interface VistaArea extends AperturaArea {
  origen: OrigenClic | null;
}

export interface VistasCotizacion {
  avisoId: number;
  cotizacion: string;
  confirmadoPor: string | null;
  confirmadoEn: string;
  areas: Partial<Record<AreaAviso, VistaArea>>;
  clics: ClicAviso[];
}

export interface RespuestaVistas {
  vistas: Record<string, VistasCotizacion>;
}

export const MAX_COTIZACIONES_VISTAS = 400;

export interface RespuestaHistorial {
  total: number;
  pagina: number;
  porPagina: number;
  avisos: AvisoHistorial[];
}
