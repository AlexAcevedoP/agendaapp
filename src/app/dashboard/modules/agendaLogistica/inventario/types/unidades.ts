export type TipoActivo =
  | 'bafle_tripode'
  | 'canasta_sonido'
  | 'pantalla_tripode'
  | 'videobeam'
  | 'proyeccion_doble'
  | 'solo_grabacion'
  | 'tula_cables';

export type UnidadEstado = 'activo' | 'fantasma' | 'dado_de_baja';

export interface UnidadEquipo {
  id: string;
  tipoActivo: TipoActivo;
  nombre: string;
  nombreOriginal?: string | null;
  numero?: number | null;
  estado: UnidadEstado;
  grupo?: string | null;
  rfid?: string | null;
  idExterno?: string | null;
  requiereRevision: boolean;
  notaRevision?: string | null;
  bajaMotivo?: string | null;
  bajaFecha?: Date | null;
  bajaPor?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
}

export interface UnidadEquipoInput {
  tipoActivo: TipoActivo;
  nombre: string;
  numero?: number | null;
  estado: UnidadEstado;
  grupo?: string | null;
  rfid?: string | null;
  idExterno?: string | null;
  requiereRevision: boolean;
  notaRevision?: string | null;
}

export const TIPO_ACTIVO_LABELS: Record<TipoActivo, string> = {
  bafle_tripode: 'Bafle con trípode',
  canasta_sonido: 'Canasta sonido completo',
  pantalla_tripode: 'Pantalla con trípode',
  videobeam: 'Videobeam con cables',
  proyeccion_doble: 'Proyección Doble',
  solo_grabacion: 'Solo Grabación',
  tula_cables: 'Tula con cables',
};

export const TIPOS_ACTIVO: TipoActivo[] = Object.keys(TIPO_ACTIVO_LABELS) as TipoActivo[];

export const UNIDAD_ESTADO_LABELS: Record<UnidadEstado, string> = {
  activo: 'Activo',
  fantasma: 'Fantasma',
  dado_de_baja: 'Dado de baja',
};
