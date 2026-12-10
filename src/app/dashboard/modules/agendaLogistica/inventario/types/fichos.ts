export interface FichosCotizacion {
  cotizacionId: string;
  clienteNombre: string | null;
  cantidad: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

export const MAX_FICHOS = 10000;
