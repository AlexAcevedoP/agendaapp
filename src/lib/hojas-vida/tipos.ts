export const TIPOS_CAMPO_HV = [
  "seccion",
  "texto_fijo",
  "texto",
  "parrafo",
  "numero",
  "telefono",
  "correo",
  "fecha",
  "fecha_hora",
  "si_no",
  "opciones",
  "seleccion",
  "matriz_si_no",
  "imagen",
] as const;

export type TipoCampoHv = (typeof TIPOS_CAMPO_HV)[number];

export const TIPO_CAMPO_HV_UI: Record<TipoCampoHv, { label: string; ayuda: string; pregunta: boolean }> = {
  seccion: { label: "Título de sección", ayuda: "Encabezado numerado, con una descripción opcional.", pregunta: false },
  texto_fijo: { label: "Texto fijo", ayuda: "Una nota o un mensaje; no se responde.", pregunta: false },
  texto: { label: "Texto corto", ayuda: "Una línea: un nombre, un cargo, un lugar.", pregunta: true },
  parrafo: { label: "Párrafo", ayuda: "Texto largo para contar con detalle.", pregunta: true },
  numero: { label: "Número", ayuda: "Cantidades y porcentajes.", pregunta: true },
  telefono: { label: "Teléfono", ayuda: "Abre el teclado numérico en el celular.", pregunta: true },
  correo: { label: "Correo", ayuda: "Valida que sea un correo.", pregunta: true },
  fecha: { label: "Fecha", ayuda: "Calendario para escoger un día.", pregunta: true },
  fecha_hora: { label: "Fecha y hora", ayuda: "Día y hora, como la de la convocatoria.", pregunta: true },
  si_no: { label: "Sí / No", ayuda: "Dos botones: Sí o No.", pregunta: true },
  opciones: { label: "Opción única (botones)", ayuda: "Pocas opciones a la vista; se escoge una.", pregunta: true },
  seleccion: { label: "Lista desplegable", ayuda: "Escoge una opción de una lista.", pregunta: true },
  matriz_si_no: { label: "Tabla Sí / No", ayuda: "Varias afirmaciones; cada una se responde Sí o No.", pregunta: true },
  imagen: { label: "Foto o imagen", ayuda: "La persona sube una o varias fotos; van dentro del PDF.", pregunta: true },
};

export const TIPOS_CON_LISTA_HV: readonly TipoCampoHv[] = ["opciones", "seleccion", "matriz_si_no"];

export const PRELLENADOS_HV = [
  "cot",
  "unidad",
  "direccion",
  "fecha_servicio",
  "administrador",
  "telefono_administrador",
  "telefono_porteria",
  "prestador",
] as const;

export type PrellenadoHv = (typeof PRELLENADOS_HV)[number];

export const PRELLENADO_HV_UI: Record<PrellenadoHv, string> = {
  cot: "Número de la COT",
  unidad: "Nombre de la unidad (cliente)",
  direccion: "Dirección del servicio",
  fecha_servicio: "Fecha y hora de la 1.ª convocatoria",
  administrador: "Nombre del administrador",
  telefono_administrador: "Teléfono del administrador",
  telefono_porteria: "Teléfono de portería",
  prestador: "Nombre de quien diligencia",
};

export const ANCHOS_HV = ["completo", "medio"] as const;
export type AnchoHv = (typeof ANCHOS_HV)[number];

export const ESTILOS_TEXTO_FIJO = ["nota", "destacado"] as const;
export type EstiloTextoFijo = (typeof ESTILOS_TEXTO_FIJO)[number];

export const LIMITES_HV = {
  titulo: 160,
  descripcion: 500,
  etiqueta: 600,
  ayuda: 600,
  placeholder: 200,
  opcion: 300,
  opcionesPorCampo: 40,
  camposPorFormulario: 80,
  formularios: 30,
  fotosPorCampo: 10,
  logoBytes: 400_000,
} as const;

export interface CampoHv {
  id: number;
  clave: string;
  tipo: TipoCampoHv;
  etiqueta: string;
  ayuda: string | null;
  placeholder: string | null;
  opciones: string[];
  requerido: boolean;
  ancho: AnchoHv;
  prellenar: PrellenadoHv | null;
  bloqueado: boolean;
  estilo: EstiloTextoFijo | null;
  maxFotos: number;
  activo: boolean;
  orden: number;
}

export interface FormularioHv {
  id: number;
  clave: string;
  titulo: string;
  descripcion: string | null;
  logoIzquierdo: string | null;
  logoDerecho: string | null;
  activo: boolean;
  orden: number;
  campos: CampoHv[];
  totalEnvios: number;
  updatedAt: string | null;
}

export interface RespuestaHv {
  clave: string;
  etiqueta: string;
  tipo: TipoCampoHv;
  valor: string;
}

export interface EnvioHv {
  id: number;
  formularioId: number;
  formularioTitulo: string;
  cot: string;
  cliente: string | null;
  contactoNombre: string | null;
  contactoEmail: string | null;
  archivoNombre: string | null;
  archivoUrl: string | null;
  respuestas: RespuestaHv[];
  createdAt: string;
  updatedAt: string | null;
}

export const esTipoCampoHv = (v: unknown): v is TipoCampoHv =>
  typeof v === "string" && (TIPOS_CAMPO_HV as readonly string[]).includes(v);

export const esPrellenadoHv = (v: unknown): v is PrellenadoHv =>
  typeof v === "string" && (PRELLENADOS_HV as readonly string[]).includes(v);

export const esAnchoHv = (v: unknown): v is AnchoHv => v === "completo" || v === "medio";

export const esEstiloTextoFijo = (v: unknown): v is EstiloTextoFijo => v === "nota" || v === "destacado";
