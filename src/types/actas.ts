export interface Acta {
  id: string;
  cotizacion: string;
  nombre: string;
  fechaAsamblea: Date;
  fechaMandaHacer: Date;
  duracionAudio: string;
  prestador: string;
  fechaEntregaEstimada: Date;
  fechaEntregaPrestador?: Date;
  estado: 'Pendiente' | 'En Proceso' | 'Completado' | 'Cancelado';
  subidoDrive: boolean;
  fechaSubidaDrive?: Date;
}

export interface ActaFilters {
  search: string;
  estado: string;
  prestador: string;
}

export interface SortConfig {
  key: keyof Acta;
  direction: 'asc' | 'desc';
}

export interface PaginationConfig {
  currentPage: number;
  pageSize: number;
  totalItems: number;
} 