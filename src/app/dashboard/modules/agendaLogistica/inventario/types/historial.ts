import type { ReservaEstado } from './reservas';
import type { TipoActivo } from './unidades';

export const EVENTO_RESERVA_TIPOS = [
  'creada',
  'estado',
  'equipos',
  'cantidad',
  'fechas',
  'notas',
  'eliminada',
  'fichos',
  'adicionales',
] as const;

export type EventoReservaTipo = (typeof EVENTO_RESERVA_TIPOS)[number];

export const EVENTO_FUENTES = [
  'bodega',
  'manual',
  'sincronizacion',
  'estado-cotizacion',
  'reconstruido',
] as const;

export type EventoFuente = (typeof EVENTO_FUENTES)[number];

export const EVENTO_FUENTE_LABELS: Record<EventoFuente, string> = {
  bodega: 'Bodega',
  manual: 'Manual',
  sincronizacion: 'Ítems de la cotización',
  'estado-cotizacion': 'Estado de la cotización',
  reconstruido: 'Reconstruido',
};

export interface EventoReserva {
  id: string;
  reservaId: string;
  cotizacionId: string;
  clienteNombre: string | null;
  tipoActivo: TipoActivo | null;
  cantidad: number | null;
  tipo: EventoReservaTipo;
  resumen: string;
  fuente: EventoFuente;
  usuario: string;
  fecha: string | null;
  estadoAnterior: ReservaEstado | null;
  estadoNuevo: ReservaEstado | null;
  cantidadAnterior: number | null;
  cantidadNueva: number | null;
  unidadNombres: string[];
  unidadesAgregadas: string[];
  unidadesQuitadas: string[];
  diaKeysAnterior: string[];
  diaKeysNuevo: string[];
  unidadIds: string[];
}

export function etiquetaEvento(
  e: Pick<EventoReserva, 'tipo' | 'estadoAnterior' | 'estadoNuevo' | 'unidadesAgregadas' | 'unidadesQuitadas'>
): string {
  switch (e.tipo) {
    case 'creada':
      return 'Reserva creada';
    case 'eliminada':
      return 'Reserva eliminada';
    case 'cantidad':
      return 'Cantidad ajustada';
    case 'fechas':
      return 'Fechas del evento';
    case 'notas':
      return 'Nota';
    case 'fichos':
      return 'Fichos';
    case 'adicionales':
      return 'Extensiones y cables';
    case 'equipos': {
      const entraron = e.unidadesAgregadas.length > 0;
      const salieron = e.unidadesQuitadas.length > 0;
      if (entraron && salieron) return 'Equipos cambiados';
      if (salieron) return 'Equipos liberados';
      return 'Equipos asignados';
    }
    case 'estado': {
      const { estadoAnterior: antes, estadoNuevo: ahora } = e;
      if (ahora === 'entregada') return 'Salida de bodega';
      if (ahora === 'devuelta') return 'Devolución a bodega';
      if (ahora === 'cancelada') return 'Reserva cancelada';
      if (ahora === 'confirmada') {
        return antes === 'entregada' ? 'Salida deshecha' : 'Reserva confirmada';
      }
      if (ahora === 'tentativa') {
        return antes === 'cancelada' ? 'Reserva reactivada' : 'Volvió a tentativa';
      }
      return 'Cambio de estado';
    }
    default:
      return 'Cambio';
  }
}

export function acentoEvento(e: EventoReserva): string {
  if (e.tipo === 'eliminada') return 'text-muted-foreground bg-muted border-border';
  if (e.tipo === 'creada') {
    return 'text-primary bg-primary/10 border-primary/30';
  }
  if (e.tipo === 'fichos') {
    return 'text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-900/30 border-sky-300 dark:border-sky-800';
  }
  if (e.tipo === 'adicionales') {
    return 'text-teal-700 dark:text-teal-300 bg-teal-100 dark:bg-teal-900/30 border-teal-300 dark:border-teal-800';
  }
  if (e.tipo === 'equipos') {
    return 'text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-800';
  }
  if (e.tipo === 'estado') {
    switch (e.estadoNuevo) {
      case 'entregada':
        return 'text-violet-700 dark:text-violet-300 bg-violet-100 dark:bg-violet-900/30 border-violet-300 dark:border-violet-800';
      case 'devuelta':
        return 'text-green-700 dark:text-green-300 bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-800';
      case 'cancelada':
        return 'text-muted-foreground bg-muted border-border';
      case 'confirmada':
        return 'text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-800';
      default:
        return 'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 border-amber-300 dark:border-amber-800';
    }
  }
  return 'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30 border-amber-300 dark:border-amber-800';
}
