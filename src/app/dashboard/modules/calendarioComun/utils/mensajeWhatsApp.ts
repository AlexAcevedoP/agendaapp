import type { CandelarioEvent } from "../types";
import { extractCliente, extractPrimeraConvocatoria } from "./eventos";
import { PLANTILLA_WHATSAPP_PREDETERMINADA, aplicarPlantilla, type VariablePlantilla } from "@/lib/plantilla-whatsapp";
import { formatearCoeficiente, type CoeficientesCotizacion } from "@/lib/coeficientes-cotizacion";

const TIME_ZONE = "America/Bogota";

export interface OperarioMensaje {
  c_c_full_name?: string;
  c_funcion?: string;
}

export interface DatosMensajeWhatsApp {
  event: CandelarioEvent;
  cotizacion: string;
  administrador: string;
  operarios: OperarioMensaje[];
  comentario?: string | null;
  comercial: string[];
  coeficiente?: string;
}

export function textoCoeficiente(datos: CoeficientesCotizacion | null, cargando: boolean, error: string | null): string {
  if (datos) return datos.usuarios === 0 ? "Sin usuarios cargados" : formatearCoeficiente(datos.total);
  if (cargando) return "Calculando…";
  return error ? "[Coeficiente no disponible]" : "—";
}

function toAmPm(hhmm: string): string {
  const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return hhmm;
  let h = parseInt(m[1], 10);
  const mins = m[2];
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mins} ${ap}`;
}

function fmtTimeOnly(d?: Date | string | null): string {
  if (!d) return "—";
  const dt = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dt.getTime())) return "—";
  return new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TIME_ZONE }).format(dt);
}

function fmtEsFechaLarga(d: Date): string {
  const parts = new Intl.DateTimeFormat("es-ES", {
    timeZone: "America/Bogota",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return `${get("weekday")}, ${get("day")} de ${get("month")} de ${get("year")}`;
}

function restarHoraYMedia(hh: number, mm: number): string {
  const total = (hh * 60 + mm - 90 + 1440) % 1440;
  return toAmPm(`${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`);
}

function horaDeLlegada(primera: Date | null, horaPrimera: string, localTime: string | undefined): string {
  if (!primera) return "Por confirmar";
  if (horaPrimera && horaPrimera !== "—") {
    let hp = String(horaPrimera)
      .replace(/[\u00A0\u202F\u2007]/g, " ")
      .replace(/\./g, "")
      .replace(/\s+/g, " ")
      .trim();
    hp = hp.replace(/\b(a)\s*m\b/i, "AM").replace(/\b(p)\s*m\b/i, "PM");
    const m = hp.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (m) {
      let h24 = parseInt(m[1], 10) % 12;
      if (m[3].toUpperCase() === "PM") h24 += 12;
      return restarHoraYMedia(h24, parseInt(m[2], 10));
    }
  }
  if (localTime) {
    const mLoc = String(localTime).match(/^(\d{1,2}):(\d{2})$/);
    if (mLoc) return restarHoraYMedia(parseInt(mLoc[1], 10), parseInt(mLoc[2], 10));
  }
  if (isNaN(primera.getTime())) return "Por confirmar";
  const hhmmTZ = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  }).format(primera);
  const m2 = hhmmTZ.match(/^(\d{2}):(\d{2})$/);
  if (!m2) return fmtTimeOnly(primera);
  return restarHoraYMedia(parseInt(m2[1], 10), parseInt(m2[2], 10));
}

const ORDEN_FUNCIONES = ["Registro", "Sonido", "Virtual", "Soporte", "Conexion", "Actas", "Conductor", "Otro"];

function funcionDe(raw: unknown): string {
  let key = String(raw || "Otro").trim();
  if (/^conexi[óo]n$/i.test(key)) key = "Conexion";
  if (/^registro$/i.test(key)) key = "Registro";
  if (/^sonido$/i.test(key)) key = "Sonido";
  if (/^actas?$/i.test(key)) key = "Actas";
  if (/^virtual$/i.test(key)) key = "Virtual";
  if (/^soporte$/i.test(key)) key = "Soporte";
  if (/^conductor$/i.test(key)) key = "Conductor";
  return key || "Otro";
}

function posicionFuncion(funcion: string): number {
  const i = ORDEN_FUNCIONES.indexOf(funcion);
  return i === -1 ? 999 : i;
}

function bloquePersonal(operarios: OperarioMensaje[]): string {
  if (!operarios || operarios.length === 0) return "";
  const grupos: Record<string, string[]> = {};
  operarios.forEach((o) => {
    (grupos[funcionDe(o.c_funcion)] ||= []).push(String(o.c_c_full_name || "").trim());
  });
  const lineas = Object.keys(grupos)
    .sort((a, b) => posicionFuncion(a) - posicionFuncion(b))
    .map((funcion) => {
      const nombres = grupos[funcion].filter(Boolean).map((n) => `- ${n}.`).join("\n");
      return `${funcion}:\n${nombres}`;
    })
    .join("\n");
  if (!lineas) return "";
  const negrita = lineas
    .split("\n")
    .map((linea) => `*${linea}*`)
    .join("\n");
  return `*👥 Personal asignado:*\n${negrita}`;
}

function bloqueComentario(comentario: string | null | undefined): string {
  const texto = String(comentario || "")
    .replace(/\r\n?/g, "\n")
    .trim();
  return texto ? `*💬 Comentario de Asesorías:*\n${texto}` : "";
}

function bloqueComercial(comercial: string[]): string {
  const nombres = comercial.map((n) => n.trim()).filter(Boolean);
  return nombres.length > 0 ? `*📋 Comercial:*\n${nombres.map((n) => `✅ ${n}`).join("\n")}` : "";
}

export function construirMensajeWhatsApp(
  datos: DatosMensajeWhatsApp,
  plantilla: string = PLANTILLA_WHATSAPP_PREDETERMINADA
): string {
  return aplicarPlantilla(plantilla, valoresMensajeWhatsApp(datos));
}

export function valoresMensajeWhatsApp({
  event,
  cotizacion,
  administrador,
  operarios,
  comentario,
  comercial,
  coeficiente,
}: DatosMensajeWhatsApp): Record<VariablePlantilla, string> {
  const unidad = extractCliente(event) || "—";
  const primera = extractPrimeraConvocatoria(event);
  const localTime: string | undefined = event.meta?.localTime;
  const horaPrimera = localTime ? toAmPm(localTime) : primera ? fmtTimeOnly(primera) : "—";
  const fechaHoraPrimera = primera ? `${fmtEsFechaLarga(primera)}, ${horaPrimera}` : "—";
  const horaLlegada = horaDeLlegada(primera, horaPrimera, localTime);
  const cot = (cotizacion || "").toUpperCase();
  const cotId = cot.startsWith("COT-") ? cot : cot ? `COT-${cot}` : "—";
  const admin = administrador || String(event.meta?.administrador || "—");
  const direccion = String(event.meta?.direccion || "—");

  return {
    unidad,
    primera_convocatoria: fechaHoraPrimera,
    hora_llegada: horaLlegada,
    cot: cotId,
    admin,
    direccion,
    coeficiente: coeficiente || "—",
    personal: bloquePersonal(operarios),
    comentario_asesorias: bloqueComentario(comentario),
    comercial: bloqueComercial(comercial),
  };
}
