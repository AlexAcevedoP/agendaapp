export const MODULO_INFORMES_APROBADOS = "informes-aprobados";

export const TAMANOS_PAGINA = [20, 50, 100] as const;

export interface FiltrosInformesAprobados {
  q: string;
  desde: string;
  hasta: string;
  aprobadoPor: string;
  tipo: string;
  envio: string;
}

export const ENVIO_ENVIADOS = "enviados";
export const ENVIO_PENDIENTES = "pendientes";

export const FILTROS_INICIALES: FiltrosInformesAprobados = {
  q: "",
  desde: "",
  hasta: "",
  aprobadoPor: "",
  tipo: "",
  envio: "",
};

export interface InformeAprobado {
  cotizacion: string;
  cliente: string | null;
  nit: string | null;
  tipoServicio: string | null;
  fechaServicio: string | null;
  aprobadoPor: string;
  aprobadoPorClave: string;
  aprobadoEn: string | null;
  archivos: number;
  enviadoPor: string | null;
  enviadoEn: string | null;
}

export interface ArchivoInforme {
  nombre: string;
  url: string;
}

export interface AprobadorInformes {
  clave: string;
  nombre: string;
  cantidad: number;
}

export interface PaginaInformesAprobados {
  informes: InformeAprobado[];
  total: number;
  totalGeneral: number;
  enviados: number;
  pagina: number;
  tamano: number;
  aprobadores: AprobadorInformes[];
  tipos: string[];
}

export interface DetalleInformeAprobado {
  informe: InformeAprobado;
  archivos: ArchivoInforme[];
}

export interface NuevosInformesAprobados {
  nuevos: number;
  vistoEn: string | null;
}

export function claveAprobador(email: string | null, nombre: string): string {
  return (email || nombre).trim().toLowerCase();
}
