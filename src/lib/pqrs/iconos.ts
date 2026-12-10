export const ICONOS_PQRS = [
  { nombre: "frown", label: "Cara triste" },
  { nombre: "angry", label: "Molestia" },
  { nombre: "message-square-warning", label: "Reclamo" },
  { nombre: "lightbulb", label: "Idea" },
  { nombre: "party-popper", label: "Celebración" },
  { nombre: "award", label: "Reconocimiento" },
  { nombre: "heart", label: "Corazón" },
  { nombre: "heart-handshake", label: "Gratitud" },
  { nombre: "star", label: "Estrella" },
  { nombre: "thumbs-up", label: "Me gusta" },
  { nombre: "thumbs-down", label: "No me gusta" },
  { nombre: "megaphone", label: "Anuncio" },
  { nombre: "hand-helping", label: "Ayuda" },
  { nombre: "shield-alert", label: "Seguridad" },
  { nombre: "messages-square", label: "Conversación" },
  { nombre: "message-square", label: "Mensaje" },
  { nombre: "circle-help", label: "Pregunta" },
  { nombre: "info", label: "Información" },
  { nombre: "map-pin", label: "Lugar" },
  { nombre: "users", label: "Personas" },
  { nombre: "user-round", label: "Persona" },
  { nombre: "building-2", label: "Área o empresa" },
  { nombre: "briefcase", label: "Cargo" },
  { nombre: "pen-line", label: "Escribir" },
  { nombre: "file-text", label: "Descripción" },
  { nombre: "triangle-alert", label: "Alerta" },
  { nombre: "siren", label: "Urgencia" },
  { nombre: "mail", label: "Correo" },
  { nombre: "phone", label: "Teléfono" },
  { nombre: "calendar", label: "Fecha" },
  { nombre: "clock", label: "Hora" },
  { nombre: "hash", label: "Número" },
  { nombre: "list-checks", label: "Opciones" },
  { nombre: "truck", label: "Logística" },
  { nombre: "wrench", label: "Equipos" },
  { nombre: "banknote", label: "Pagos" },
  { nombre: "camera", label: "Foto" },
  { nombre: "pin", label: "Marcador" },
] as const;

export type IconoPqrs = (typeof ICONOS_PQRS)[number]["nombre"];

const NOMBRES = new Set<string>(ICONOS_PQRS.map((i) => i.nombre));

export function esIconoPqrs(v: unknown): v is IconoPqrs {
  return typeof v === "string" && NOMBRES.has(v);
}

export const ICONO_POR_DEFECTO: IconoPqrs = "message-square";
