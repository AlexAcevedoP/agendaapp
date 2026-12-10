import { DISCIPLINARIO, type EstadoDisciplinario } from "@/lib/dotacion";

export const ESTADOS_PLAN = {
  periodo_observacion: "Periodo de observación",
  segundo_llamado: "Segundo llamado",
  cerrado_exito: "Cerrado con éxito",
  bloqueo_definitivo: "Bloqueo definitivo",
} as const;
export type EstadoPlan = keyof typeof ESTADOS_PLAN;

export const ESTADOS_ABIERTOS = ["periodo_observacion", "segundo_llamado"] as const;
export type EstadoAbierto = (typeof ESTADOS_ABIERTOS)[number];

export function esEstadoPlan(valor: unknown): valor is EstadoPlan {
  return typeof valor === "string" && valor in ESTADOS_PLAN;
}

export function planAbierto(estado: EstadoPlan): estado is EstadoAbierto {
  return ESTADOS_ABIERTOS.some((e) => e === estado);
}

export const FOCOS_MEJORA = {
  actitud: "Actitud y modales",
  comunicacion: "Comunicación (hablada/escrita)",
  habilidades: "Habilidades operativas",
  puntualidad: "Puntualidad y asistencia",
  otro: "Otro",
} as const;
export type FocoMejora = keyof typeof FOCOS_MEJORA;
export const ORDEN_FOCOS = Object.keys(FOCOS_MEJORA) as FocoMejora[];

export const CALIFICACIONES = {
  mejoro: "Mejoró",
  sigue_igual: "Sigue igual",
  empeoro: "Empeoró",
} as const;
export type Calificacion = keyof typeof CALIFICACIONES;

export function esCalificacion(valor: unknown): valor is Calificacion {
  return typeof valor === "string" && valor in CALIFICACIONES;
}

export type Decision = "cerrado_exito" | "segundo_llamado" | "bloqueo_definitivo";

export function decisionPara(estado: EstadoAbierto, calificacion: Calificacion): Decision {
  if (calificacion === "mejoro") return "cerrado_exito";
  return estado === "periodo_observacion" ? "segundo_llamado" : "bloqueo_definitivo";
}

export const TEXTO_POR_DEFECTO: Record<Decision, string> = {
  cerrado_exito: "Plan cerrado con éxito — el prestador demostró mejora en las habilidades evaluadas.",
  segundo_llamado: "El prestador no mostró mejora tras el primer llamado.",
  bloqueo_definitivo:
    "Bloqueo definitivo — el prestador no cumple con los estándares requeridos tras el proceso de alineación.",
};

export const MAX_TEXTO_PLAN = 4000;
export const MAX_TEXTO_DECISION = 2000;
export const MAX_SERVICIO = 200;
export const MAX_OTRO_FOCO = 200;

export interface EvaluacionPlan {
  id: number;
  servicio: string;
  calificacion: Calificacion;
  etapa: EstadoAbierto | null;
  evaluado_at: string;
  evaluado_por_nombre: string | null;
}

export interface PrestadorDePlan {
  id: number;
  nombre: string;
  nombre_contacto: string | null;
  activo: boolean;
  marca_a_mano: EstadoDisciplinario | "";
}

export interface PlanDisciplinario {
  id: number;
  dotacion_id: number;
  prestador_nombre: string;
  prestador_activo: boolean;
  focos: FocoMejora[];
  otro_foco: string | null;
  antecedentes: string;
  version_prestador: string;
  estado: EstadoPlan;
  abierto_at: string;
  abierto_por_nombre: string | null;
  segundo_llamado_causa: string | null;
  segundo_llamado_at: string | null;
  segundo_llamado_por_nombre: string | null;
  comentario_cierre: string | null;
  cerrado_at: string | null;
  cerrado_por_nombre: string | null;
  origen: "manual" | "talentohumano";
  evaluaciones: EvaluacionPlan[];
}

export function nombreFoco(foco: FocoMejora, otroFoco: string | null): string {
  return foco === "otro" && otroFoco ? `Otro: ${otroFoco}` : FOCOS_MEJORA[foco];
}

export function estadoDisciplinarioDe(
  planesDelMasNuevo: readonly { id: number; estado: string }[]
): { estado: EstadoDisciplinario | ""; planId: number | null } {
  const plan = planesDelMasNuevo.find((p) => p.estado in DISCIPLINARIO);
  return plan ? { estado: plan.estado as EstadoDisciplinario, planId: plan.id } : { estado: "", planId: null };
}

export function planesAbiertosPorPrestador(
  planesDelMasNuevo: readonly Pick<PlanDisciplinario, "id" | "dotacion_id" | "estado">[]
): Map<number, number> {
  const abiertos = new Map<number, number>();
  for (const p of planesDelMasNuevo) {
    if (planAbierto(p.estado) && !abiertos.has(p.dotacion_id)) abiertos.set(p.dotacion_id, p.id);
  }
  return abiertos;
}

function textoLimpio(valor: unknown): string {
  return typeof valor === "string" ? valor.replace(/\r\n?/g, "\n").trim() : "";
}

function enUnaLinea(valor: unknown): string {
  return textoLimpio(valor).replace(/\s+/g, " ");
}

export interface DatosNuevoPlan {
  dotacionId: number;
  focos: FocoMejora[];
  otroFoco: string | null;
  antecedentes: string;
  versionPrestador: string;
}

export function validarNuevoPlan(body: unknown): { error: string } | { data: DatosNuevoPlan } {
  const b = (body ?? {}) as Record<string, unknown>;
  const dotacionId = Number(b.dotacionId);
  if (!Number.isInteger(dotacionId) || dotacionId <= 0) return { error: "Selecciona un prestador." };
  const recibidos: unknown[] = Array.isArray(b.focos) ? b.focos : [];
  const focos = ORDEN_FOCOS.filter((f) => recibidos.includes(f));
  if (focos.length === 0) return { error: "Selecciona al menos un foco de mejora." };
  const otro = enUnaLinea(b.otroFoco);
  if (focos.includes("otro") && !otro) return { error: "Escribe cuál es el otro foco de mejora." };
  if (otro.length > MAX_OTRO_FOCO) return { error: `El otro foco admite hasta ${MAX_OTRO_FOCO} caracteres.` };
  const antecedentes = textoLimpio(b.antecedentes);
  const versionPrestador = textoLimpio(b.versionPrestador);
  if (!antecedentes || !versionPrestador) return { error: "Completa los antecedentes y la versión del prestador." };
  if (antecedentes.length > MAX_TEXTO_PLAN || versionPrestador.length > MAX_TEXTO_PLAN) {
    return { error: `Los antecedentes y la versión del prestador admiten hasta ${MAX_TEXTO_PLAN} caracteres cada uno.` };
  }
  return {
    data: { dotacionId, focos, otroFoco: focos.includes("otro") ? otro : null, antecedentes, versionPrestador },
  };
}

export interface DatosEvaluacion {
  servicio: string;
  calificacion: Calificacion;
}

export function validarEvaluacion(body: unknown): { error: string } | { data: DatosEvaluacion } {
  const b = (body ?? {}) as Record<string, unknown>;
  const servicio = enUnaLinea(b.servicio);
  if (!servicio) return { error: "Escribe el servicio o la fecha que se evaluó." };
  if (servicio.length > MAX_SERVICIO) return { error: `El servicio admite hasta ${MAX_SERVICIO} caracteres.` };
  if (!esCalificacion(b.calificacion)) return { error: "Escoge cómo fue el desempeño." };
  return { data: { servicio, calificacion: b.calificacion } };
}

export interface DatosDecision {
  estado: Decision;
  desde: EstadoAbierto;
  calificacion: Calificacion;
  servicio: string | null;
  texto: string;
}

export function validarDecision(body: unknown): { error: string } | { data: DatosDecision } {
  const b = (body ?? {}) as Record<string, unknown>;
  const desde = ESTADOS_ABIERTOS.find((e) => e === b.desde);
  if (!desde) return { error: "Ese plan ya no está abierto. Actualiza la página." };
  if (!esCalificacion(b.calificacion)) return { error: "Escoge cómo fue el desempeño." };
  const estado = decisionPara(desde, b.calificacion);
  if (b.estado !== estado) return { error: "Esa decisión no corresponde a la evaluación escogida." };
  const servicio = enUnaLinea(b.servicio);
  if (servicio.length > MAX_SERVICIO) return { error: `El servicio admite hasta ${MAX_SERVICIO} caracteres.` };
  const texto = estado === "bloqueo_definitivo" ? "" : textoLimpio(b.texto);
  if (texto.length > MAX_TEXTO_DECISION) return { error: `El texto admite hasta ${MAX_TEXTO_DECISION} caracteres.` };
  return { data: { estado, desde, calificacion: b.calificacion, servicio: servicio || null, texto } };
}

type FocoConGuion = Exclude<FocoMejora, "otro">;
const FOCOS_CON_GUION: FocoConGuion[] = ["actitud", "comunicacion", "habilidades", "puntualidad"];

const GUION: Record<FocoConGuion, { titulo: string; enfoque: string; recuerda: string; tips: string[] }> = {
  actitud: {
    titulo: "Actitud y Modales",
    enfoque: "un aspecto clave: Actitud y Modales",
    recuerda:
      "El respeto, la disposición y el buen trato mutuo son la base para que todos disfrutemos nuestro espacio de trabajo.",
    tips: [
      "Mantén siempre una actitud abierta, colaborativa y dispuesta con tus compañeros de equipo y con el cliente.",
      "Dirígete a los demás con respeto y amabilidad, cuidando el tono de voz ante cualquier situación.",
    ],
  },
  comunicacion: {
    titulo: "Comunicación (Hablada/Escrita)",
    enfoque: "una oportunidad de mejora: Comunicación (Hablada/Escrita)",
    recuerda: "Todos estamos aquí para apoyarte a dar lo mejor de ti.",
    tips: [
      "Usa un vocabulario apropiado y evita expresiones informales.",
      "Valida muy bien la ortografía cuando redactes alguna información.",
    ],
  },
  habilidades: {
    titulo: "Habilidades Operativas",
    enfoque: "un aspecto clave: Habilidades Operativas",
    recuerda:
      "Seguir los procedimientos y cuidar los detalles técnicos nos permite garantizar la excelencia en cada evento.",
    tips: [
      "Repasa con atención los procesos asignados antes de iniciar el servicio.",
      "Si notas alguna dificultad técnica o tienes dudas con una tarea, apóyate de inmediato en tus compañeros o en Talento Humano.",
    ],
  },
  puntualidad: {
    titulo: "Puntualidad y Asistencia",
    enfoque: "un aspecto clave: Puntualidad y Asistencia",
    recuerda:
      "El cumplimiento de los tiempos es fundamental, ya que cuando llegamos a tiempo cuidamos el trabajo de los demás y aseguramos el éxito de la operación.",
    tips: [
      "Planifica tu tiempo de traslado con anticipación para asegurar tu llegada antes del inicio del servicio.",
      "Si llega a presentarse algún imprevisto de fuerza mayor, repórtalo inmediatamente al número de Talento Humano sea por mensaje o llamada.",
    ],
  },
};

const INTRO =
  "Quiero conversar contigo sobre un tema importante. Estamos iniciando un plan de mejora y en esta oportunidad queremos enfocarnos contigo en";
const NO_ES_SANCION =
  "Queremos que sepas que esto no es una sanción, sino un proceso que iniciamos juntos con el objetivo de mejorar día a día. Valoramos tu trabajo y tu crecimiento, y queremos acompañarte en este camino.";
const RECUERDA = "🤝 Recuerda que la percepción de tus compañeros, clientes y del equipo es muy valiosa.";
const APOYO = "Todos estamos aquí para apoyarte a dar lo mejor de ti.";
const AJUSTES = "Con pequeños ajustes lograremos grandes resultados.";
const CIERRE = "✨ Cuentas con todo nuestro apoyo. ¡Vamos a hacerlo bien juntos!";

function cuerpoGuion(foco: FocoConGuion): string {
  const g = GUION[foco];
  return `${INTRO} ${g.enfoque}.\n\n${NO_ES_SANCION}\n\n${RECUERDA} ${g.recuerda} ${AJUSTES}`;
}

function tipsGuion(foco: FocoConGuion): string {
  return `📋 Tips para tu próximo servicio:\n${GUION[foco].tips.map((t) => `• ${t}`).join("\n")}`;
}

export function primerNombre(nombre: string | null | undefined): string {
  const palabra = String(nombre ?? "").trim().split(/\s+/)[0] ?? "";
  if (!palabra) return "";
  return palabra.charAt(0).toLocaleUpperCase("es") + palabra.slice(1).toLocaleLowerCase("es");
}

export function guionReunion(focos: readonly FocoMejora[], otroFoco: string, nombre: string): string {
  const conGuion = FOCOS_CON_GUION.filter((f) => focos.includes(f));
  const conOtro = focos.includes("otro");
  const otro = conOtro ? otroFoco.replace(/\s+/g, " ").trim() : "";
  if (conGuion.length === 0 && !otro) return "";
  const saludo = `Hola, ${primerNombre(nombre) || "[Nombre del prestador]"}`;
  if (conGuion.length === 1 && !conOtro) {
    return [saludo, cuerpoGuion(conGuion[0]), tipsGuion(conGuion[0]), CIERRE].join("\n\n");
  }
  const vinetas = conGuion.map((f) => `• ${GUION[f].titulo}: ${cuerpoGuion(f)}`);
  if (otro) vinetas.push(`• ${otro}: Conversemos sobre lo que podemos hacer juntos para mejorar en este aspecto.`);
  return [
    saludo,
    `${INTRO} varios aspectos clave:`,
    ...vinetas,
    `${RECUERDA} ${APOYO} ${AJUSTES}`,
    ...conGuion.map(tipsGuion),
    CIERRE,
  ].join("\n\n");
}
