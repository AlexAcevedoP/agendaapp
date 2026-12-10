import type { ConfigPlantilla, DefinicionVariable } from "@/lib/plantilla-whatsapp";

export type VariablePlantillaActas = "duracion" | "plazo" | "cot" | "unidad" | "prestador" | "fecha_asamblea";

export const VARIABLES_PLANTILLA_ACTAS: DefinicionVariable<VariablePlantillaActas>[] = [
  { clave: "duracion", nombre: "Duración del audio", descripcion: "P. ej. 2h 30min", bloque: false },
  {
    clave: "plazo",
    nombre: "Plazo máximo de entrega",
    descripcion: "Fecha de entrega estimada, p. ej. martes, 17 nov 2026",
    bloque: false,
  },
  { clave: "cot", nombre: "Número de COT", descripcion: "Solo el número, sin COT-, p. ej. 1234", bloque: false },
  { clave: "unidad", nombre: "Nombre de la unidad", descripcion: "En mayúsculas, como va en el nombre del archivo", bloque: false },
  { clave: "prestador", nombre: "Prestador", descripcion: "Prestador asignado al acta", bloque: false },
  { clave: "fecha_asamblea", nombre: "Fecha de asamblea", descripcion: "P. ej. sábado, 7 nov 2026", bloque: false },
];

export const PLANTILLA_ACTAS_PREDETERMINADA = [
  "*¡Hola!* 👋",
  "",
  "Espero que estés muy bien 😊.",
  "",
  "Te envío los *informes para la PREACTA*.",
  "",
  "Teniendo en cuenta que el audio tiene una duración de *{duracion}* 🎧, el plazo máximo para enviarla es *{plazo}*.",
  "",
  "📝 Por favor, envíala en formato *PDF y Word*.",
  "",
  "Recuerda subir los archivos a la página de *prestadores* (en la sección de Informes) con los siguientes nombres:",
  "*⚠️ Importante: El nombre del archivo debe ser siempre este, sin cambios: ⚠️*",
  "",
  "1.  *PREACTA_COT_{cot}_{unidad}*",
  "",
  "---",
  "",
  "⚠️ Si te falta alguno de los informes o documentos necesarios, *avísame de una vez* para poder hacer el seguimiento correspondiente.",
  "",
  "Aquí está el link:",
  "🔗 [Adjuntar link]",
  "",
  "¡Gracias! 🧡",
].join("\n");

export const VALORES_EJEMPLO_ACTAS: Record<VariablePlantillaActas, string> = {
  duracion: "2h 30min",
  plazo: "martes, 17 nov 2026",
  cot: "1234",
  unidad: "CONJUNTO RESIDENCIAL LOS PINOS",
  prestador: "Ana Pérez",
  fecha_asamblea: "sábado, 7 nov 2026",
};

export const PLANTILLA_ACTAS: ConfigPlantilla<VariablePlantillaActas> = {
  id: 2,
  variables: VARIABLES_PLANTILLA_ACTAS,
  predeterminada: PLANTILLA_ACTAS_PREDETERMINADA,
  ejemplo: VALORES_EJEMPLO_ACTAS,
};
