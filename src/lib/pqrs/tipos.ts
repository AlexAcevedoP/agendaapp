export const TIPOS_CAMPO = [
  "texto",
  "parrafo",
  "seleccion",
  "opciones",
  "si_no",
  "correo",
  "telefono",
  "numero",
  "fecha",
] as const;

export type TipoCampo = (typeof TIPOS_CAMPO)[number];

export const TIPO_CAMPO_UI: Record<TipoCampo, { label: string; ayuda: string }> = {
  texto: { label: "Texto corto", ayuda: "Una línea: un nombre, un cargo, un lugar." },
  parrafo: { label: "Párrafo", ayuda: "Texto largo para contar con detalle." },
  seleccion: { label: "Lista desplegable", ayuda: "Escoge una opción de una lista." },
  opciones: { label: "Opción única (botones)", ayuda: "Pocas opciones a la vista; se escoge una." },
  si_no: { label: "Sí / No", ayuda: "Dos botones: Sí o No." },
  correo: { label: "Correo", ayuda: "Valida que sea un correo." },
  telefono: { label: "Teléfono", ayuda: "Abre el teclado numérico en el celular." },
  numero: { label: "Número", ayuda: "Solo números." },
  fecha: { label: "Fecha", ayuda: "Calendario para escoger un día." },
};

export const TIPOS_CON_OPCIONES: readonly TipoCampo[] = ["seleccion", "opciones"];

export const ESTADOS_ENVIO = ["nuevo", "en_revision", "resuelto", "archivado"] as const;

export type EstadoEnvio = (typeof ESTADOS_ENVIO)[number];

export const ESTADO_ENVIO_UI: Record<EstadoEnvio, { label: string; clase: string }> = {
  nuevo: {
    label: "Nuevo",
    clase: "bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40",
  },
  en_revision: {
    label: "En revisión",
    clase: "bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/40",
  },
  resuelto: {
    label: "Resuelto",
    clase: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40",
  },
  archivado: {
    // En la base sigue siendo 'archivado': cerrado sin solución posible.
    label: "Sin solución",
    clase: "bg-muted text-muted-foreground ring-border",
  },
};

export const COLORES_FORMULARIO = ["rojo", "ambar", "azul", "verde", "violeta", "gris"] as const;

export type ColorFormulario = (typeof COLORES_FORMULARIO)[number];

export const COLOR_FORMULARIO_UI: Record<
  ColorFormulario,
  { label: string; punto: string; chip: string; borde: string; icono: string }
> = {
  rojo: {
    label: "Rojo",
    punto: "bg-red-500",
    chip: "bg-red-500/10 text-red-800 dark:text-red-300 ring-red-400/40",
    borde: "border-l-red-500",
    icono: "text-red-600 dark:text-red-400",
  },
  ambar: {
    label: "Ámbar",
    punto: "bg-amber-500",
    chip: "bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40",
    borde: "border-l-amber-500",
    icono: "text-amber-600 dark:text-amber-400",
  },
  azul: {
    label: "Azul",
    punto: "bg-sky-500",
    chip: "bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/40",
    borde: "border-l-sky-500",
    icono: "text-sky-600 dark:text-sky-400",
  },
  verde: {
    label: "Verde",
    punto: "bg-emerald-500",
    chip: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40",
    borde: "border-l-emerald-500",
    icono: "text-emerald-600 dark:text-emerald-400",
  },
  violeta: {
    label: "Violeta",
    punto: "bg-violet-500",
    chip: "bg-violet-500/10 text-violet-800 dark:text-violet-300 ring-violet-400/40",
    borde: "border-l-violet-500",
    icono: "text-violet-600 dark:text-violet-400",
  },
  gris: {
    label: "Gris",
    punto: "bg-slate-500",
    chip: "bg-slate-500/10 text-slate-700 dark:text-slate-300 ring-slate-400/40",
    borde: "border-l-slate-500",
    icono: "text-slate-500 dark:text-slate-400",
  },
};

export const LIMITES = {
  nombreFormulario: 120,
  descripcionFormulario: 500,
  etiqueta: 200,
  placeholder: 200,
  ayuda: 500,
  opcion: 120,
  opcionesPorCampo: 30,
  camposPorFormulario: 40,
  formularios: 20,
  respuestaTexto: 300,
  respuestaParrafo: 5000,
  nota: 2000,
  respuestaPublica: 3000,
} as const;

export interface CampoFormulario {
  id: number;
  clave: string;
  etiqueta: string;
  icono: string | null;
  tipo: TipoCampo;
  placeholder: string | null;
  ayuda: string | null;
  opciones: string[];
  requerido: boolean;
  ocultarAnonimo: boolean;
  marcaUrgente: boolean;
  activo: boolean;
  orden: number;
}

export interface Formulario {
  id: number;
  clave: string;
  nombre: string;
  descripcion: string | null;
  icono: string | null;
  color: ColorFormulario;
  permiteAnonimo: boolean;
  activo: boolean;
  orden: number;
  campos: CampoFormulario[];
  totalEnvios: number;
  updatedAt: string | null;
}

export interface RespuestaEnvio {
  clave: string;
  etiqueta: string;
  tipo: TipoCampo;
  valor: string;
}

export interface EnvioResumen {
  id: number;
  codigo: string;
  formularioId: number;
  formularioNombre: string;
  formularioIcono: string | null;
  formularioColor: ColorFormulario;
  anonimo: boolean;
  contactoNombre: string | null;
  contactoEmail: string | null;
  urgente: boolean;
  estado: EstadoEnvio;
  respuestas: RespuestaEnvio[];
  tieneRespuesta: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface EntradaSeguimiento {
  id: number;
  tipo: "estado" | "nota" | "respuesta";
  detalle: string | null;
  estadoAnterior: EstadoEnvio | null;
  estadoNuevo: EstadoEnvio | null;
  autorEmail: string | null;
  autorNombre: string | null;
  createdAt: string;
}

export interface EnvioDetalle extends EnvioResumen {
  contactoId: string | null;
  respuestaPublica: string | null;
  respondidoAt: string | null;
  respondidoPor: string | null;
  seguimiento: EntradaSeguimiento[];
}

export function esTipoCampo(v: unknown): v is TipoCampo {
  return typeof v === "string" && (TIPOS_CAMPO as readonly string[]).includes(v);
}

export function esEstadoEnvio(v: unknown): v is EstadoEnvio {
  return typeof v === "string" && (ESTADOS_ENVIO as readonly string[]).includes(v);
}

export function esColorFormulario(v: unknown): v is ColorFormulario {
  return typeof v === "string" && (COLORES_FORMULARIO as readonly string[]).includes(v);
}

export function claveDesdeTexto(texto: string): string {
  const base = texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
  return base || "campo";
}

export function valorLegible(r: Pick<RespuestaEnvio, "tipo" | "valor">): string {
  if (r.tipo === "si_no") return r.valor === "si" ? "Sí" : r.valor === "no" ? "No" : r.valor;
  if (r.tipo === "fecha" && /^\d{4}-\d{2}-\d{2}$/.test(r.valor)) {
    return new Date(`${r.valor}T12:00:00`).toLocaleDateString("es-CO", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  return r.valor;
}
