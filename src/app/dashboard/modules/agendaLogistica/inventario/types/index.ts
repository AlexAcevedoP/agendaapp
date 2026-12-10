export type EquipoEstado = 'activo' | 'inactivo';

export interface Equipo {
  id: string;
  nombre: string;
  categoria: string;
  marca?: string;
  modelo?: string;
  codigo?: string;
  descripcion?: string;
  ubicacion?: string;
  cantidadTotal: number;
  cantidadDisponible: number;
  stockMinimo: number;
  estado: EquipoEstado;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
}

export interface EquipoInput {
  nombre: string;
  categoria: string;
  marca?: string;
  modelo?: string;
  codigo?: string;
  descripcion?: string;
  ubicacion?: string;
  cantidadInicial?: number;
  stockMinimo: number;
  estado: EquipoEstado;
}

export type MovimientoTipo = 'entrada' | 'salida' | 'devolucion' | 'baja' | 'ajuste';

export type OrigenBaja = 'bodega' | 'en-uso';

export interface Movimiento {
  id: string;
  equipoId: string;
  equipoNombre: string;
  categoria: string;
  tipo: MovimientoTipo;
  cantidad: number;
  motivo?: string;
  responsable?: string;
  cotizacion?: string;
  origenBaja?: OrigenBaja;
  realizadoPor: string;
  fecha: Date;
  disponibleDespues: number;
  totalDespues: number;
}

export interface MovimientoInput {
  equipoId: string;
  tipo: MovimientoTipo;
  cantidad: number;
  motivo?: string;
  responsable?: string;
  cotizacion?: string;
  origenBaja?: OrigenBaja;
  nuevoTotal?: number;
  nuevoDisponible?: number;
}

export const CATEGORIAS_SUGERIDAS = [
  'Celulares',
  'Bafles / Sonido',
  'Videobeam / Proyección',
  'Cableado',
  'Micrófonos',
  'Computadores / Tablets',
  'Iluminación',
  'Papelería',
  'Otros',
];

export const MOVIMIENTO_LABELS: Record<MovimientoTipo, string> = {
  entrada: 'Entrada',
  salida: 'Salida',
  devolucion: 'Devolución',
  baja: 'Baja',
  ajuste: 'Ajuste',
};

export const MOVIMIENTO_DESCRIPCIONES: Record<MovimientoTipo, string> = {
  entrada: 'Ingreso de unidades nuevas a la bodega (compra, donación, etc.)',
  salida: 'Salida de unidades de la bodega hacia un evento o préstamo',
  devolucion: 'Regreso a bodega de unidades que estaban en uso',
  baja: 'Retiro definitivo de unidades (daño, pérdida, venta)',
  ajuste: 'Corrección de cantidades tras un conteo físico',
};
