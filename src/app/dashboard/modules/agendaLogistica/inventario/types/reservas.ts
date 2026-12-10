import type { TipoActivo } from './unidades';

export const RESERVA_ESTADOS = [
  'tentativa',
  'confirmada',
  'entregada',
  'devuelta',
  'cancelada',
] as const;

export type ReservaEstado = (typeof RESERVA_ESTADOS)[number];

export const ESTADOS_BLOQUEANTES: readonly ReservaEstado[] = ['confirmada', 'entregada'];

export const ESTADOS_CERRADOS: readonly ReservaEstado[] = ['devuelta', 'cancelada'];

export function esBloqueante(estado: ReservaEstado): boolean {
  return ESTADOS_BLOQUEANTES.includes(estado);
}

export function esCerrada(estado: ReservaEstado): boolean {
  return ESTADOS_CERRADOS.includes(estado);
}

export const ADICIONALES_TULA = ['extensiones', 'cables'] as const;

export type AdicionalTula = (typeof ADICIONALES_TULA)[number];

export const ADICIONAL_TULA_NOMBRES: Record<AdicionalTula, { singular: string; plural: string; titulo: string }> = {
  extensiones: { singular: 'extensión', plural: 'extensiones', titulo: 'Extensiones' },
  cables: { singular: 'cable', plural: 'cables', titulo: 'Cables' },
};

export const TIPOS_CON_ADICIONALES: readonly TipoActivo[] = ['tula_cables'];

export const ESTADOS_ADICIONALES_EDITABLES: readonly ReservaEstado[] = [
  'tentativa',
  'confirmada',
  'entregada',
];

export const MAX_ADICIONALES_TULA = 50;

export function llevaAdicionales(r: Pick<ReservaEquipo, 'tipoActivo'>): boolean {
  return TIPOS_CON_ADICIONALES.includes(r.tipoActivo);
}

export function adicionalesEditables(r: Pick<ReservaEquipo, 'tipoActivo' | 'estado'>): boolean {
  return llevaAdicionales(r) && ESTADOS_ADICIONALES_EDITABLES.includes(r.estado);
}

export function textoAdicional(clave: AdicionalTula, cantidad: number): string {
  const nombre = ADICIONAL_TULA_NOMBRES[clave];
  return `${cantidad} ${cantidad === 1 ? nombre.singular : nombre.plural}`;
}

export function textoAdicionales(r: Pick<ReservaEquipo, AdicionalTula>): string | null {
  const partes = ADICIONALES_TULA.filter((clave) => r[clave] > 0).map((clave) => textoAdicional(clave, r[clave]));
  return partes.length > 0 ? partes.join(' · ') : null;
}

export function minimoPorItems(r: Pick<ReservaEquipo, 'cantidad' | 'cantidadItems' | 'cantidadLogistica'>): number {
  if (r.cantidadItems != null) return Math.max(r.cantidadItems, 1);
  return r.cantidadLogistica == null ? Math.max(r.cantidad, 1) : 1;
}

export type ReservaOrigen = 'items' | 'manual';

export const RESERVA_ESTADO_LABELS: Record<ReservaEstado, string> = {
  tentativa: 'Tentativa',
  confirmada: 'Confirmada',
  entregada: 'Entregada',
  devuelta: 'Devuelta',
  cancelada: 'Cancelada',
};

export const RESERVA_ESTADO_CLASSES: Record<ReservaEstado, string> = {
  tentativa:
    'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 border-amber-300 dark:border-amber-800',
  confirmada:
    'text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-800',
  entregada:
    'text-violet-700 dark:text-violet-300 bg-violet-100 dark:bg-violet-900/30 border-violet-300 dark:border-violet-800',
  devuelta:
    'text-green-700 dark:text-green-300 bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-800',
  cancelada: 'text-muted-foreground bg-muted border-border',
};

export interface ReservaEquipo {
  id: string;
  cotizacionId: string;
  clienteNombre: string | null;
  tipoActivo: TipoActivo;
  cantidad: number;
  cantidadItems: number | null;
  cantidadLogistica: number | null;
  extensiones: number;
  cables: number;
  unidadIds: string[];
  unidadNombres: string[];
  estado: ReservaEstado;
  origen: ReservaOrigen | null;
  fechaEvento: string | null;
  diaKeys: string[];
  diaKeyPrincipal: string | null;
  notas: string | null;
  entregadaEn: string | null;
  entregadaPor: string | null;
  devueltaEn: string | null;
  devueltaPor: string | null;
  createdAt: string | null;
  createdBy: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface ReservaInput {
  cotizacionId: string;
  tipoActivo: TipoActivo;
  cantidad: number;
  clienteNombre?: string | null;
  notas?: string | null;
  estado?: ReservaEstado;
  fechaPrimeraConvocatoria?: string | null;
  fechaSegundaConvocatoria?: string | null;
}

export interface DisponibilidadTipo {
  tipoActivo: TipoActivo;
  activas: number;
  comprometidas: number;
  tentativas: number;
  disponibles: number;
}

export interface DisponibilidadDia {
  dia: string;
  tipos: DisponibilidadTipo[];
}

export interface CoberturaTipo {
  tipoActivo: TipoActivo;
  pedido: number;
  activas: number;
  libres: number;
  faltante: number;
  bloquea: boolean;
}

export interface AvisoReserva {
  nivel: 'critico' | 'advertencia';
  mensaje: string;
  tipoActivo?: TipoActivo;
}
