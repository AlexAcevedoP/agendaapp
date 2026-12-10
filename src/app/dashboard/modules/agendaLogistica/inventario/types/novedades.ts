export type EstadoNovedad = 'resuelto' | 'por_resolver';
export type OrigenNovedad = 'joget' | 'publico' | 'panel';

export const ESTADO_NOVEDAD_LABELS: Record<EstadoNovedad, string> = {
  resuelto: 'Resuelto',
  por_resolver: 'Por resolver',
};

export const ORIGEN_NOVEDAD_LABELS: Record<OrigenNovedad, string> = {
  joget: 'Joget',
  publico: 'Reporte externo',
  panel: 'Panel',
};

export const CATEGORIAS_NOVEDAD = [
  { id: 'no_funciona', label: 'No enciende o no funciona' },
  { id: 'dano_fisico', label: 'Golpe o daño físico' },
  { id: 'falta_elemento', label: 'Falta un elemento' },
  { id: 'cables', label: 'Cables o accesorios' },
  { id: 'otro', label: 'Otro' },
] as const;

export type CategoriaNovedad = (typeof CATEGORIAS_NOVEDAD)[number]['id'];

export function etiquetaCategoria(id: string | null | undefined): string | null {
  return CATEGORIAS_NOVEDAD.find((c) => c.id === id)?.label ?? null;
}

export interface FotoNovedad {
  url: string;
  path: string;
  contentType: string;
  bytes: number;
}

export interface NovedadEquipo {
  id: string;
  unidadId: string;
  origen: OrigenNovedad;
  radicado: string | null;
  tipoActivo: string | null;
  rfid: string | null;
  referencia: string | null;
  grupo: string | null;
  operario: string | null;
  contacto: string | null;
  categoria: CategoriaNovedad | null;
  fechaReporte: string | null;
  descripcion: string | null;
  fotos: FotoNovedad[];
  evidencias: string[];
  estado: EstadoNovedad | null;
  tecnico: string | null;
  fechaSolucion: string | null;
  observaciones: string | null;
  creadoEn: string | null;
  gestionadaEn: string | null;
  gestionadaPor: string | null;
  migradoEn: string | null;
}

export const MAX_FOTOS_NOVEDAD = 3;
export const MAX_BYTES_FOTO_NOVEDAD = 4 * 1024 * 1024;
export const MAX_BYTES_FOTOS_TOTAL = 4 * 1024 * 1024;
export const MIN_DESCRIPCION_NOVEDAD = 5;
export const MAX_DESCRIPCION_NOVEDAD = 1000;
