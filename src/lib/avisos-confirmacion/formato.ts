import { diaColombia } from "@/lib/hora-colombia";

const ZONA = "America/Bogota";

function fechaValida(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const fecha = new Date(iso);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function parte(fecha: Date, opciones: Intl.DateTimeFormatOptions): string {
  return fecha.toLocaleString("es-CO", { timeZone: ZONA, ...opciones }).replace(/\.$/, "");
}

export function horaTexto(fecha: Date, conSegundos = false): string {
  return fecha.toLocaleTimeString("es-CO", {
    timeZone: ZONA,
    hour: "numeric",
    minute: "2-digit",
    ...(conSegundos ? { second: "2-digit" as const } : {}),
    hour12: true,
  });
}

export function fechaServicioTexto(iso: string | null | undefined): string | null {
  const fecha = fechaValida(iso);
  if (!fecha) return null;
  return `${parte(fecha, { weekday: "short" })} ${parte(fecha, { day: "numeric" })} ${parte(fecha, { month: "short" })}, ${horaTexto(fecha)}`;
}

export function diaCortoTexto(iso: string | null | undefined): string | null {
  const fecha = fechaValida(iso);
  if (!fecha) return null;
  return `${parte(fecha, { weekday: "short" })} ${parte(fecha, { day: "numeric" })} ${parte(fecha, { month: "short" })}`;
}

export function fechaHoraTexto(iso: string | null | undefined): string {
  const fecha = fechaValida(iso);
  if (!fecha) return "—";
  const dia = fecha.toLocaleDateString("es-CO", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric" });
  return `${dia} ${horaTexto(fecha)}`;
}

export function haceCuanto(iso: string | null | undefined, ahora: number): string {
  const fecha = fechaValida(iso);
  if (!fecha) return "";
  const ms = ahora - fecha.getTime();
  if (ms < 45000) return "hace unos segundos";
  const minutos = Math.round(ms / 60000);
  if (minutos < 60) return `hace ${minutos} min`;
  if (diaColombia(fecha) === diaColombia(new Date(ahora))) return horaTexto(fecha);
  const dia = fecha.toLocaleDateString("es-CO", { timeZone: ZONA, day: "2-digit", month: "2-digit" });
  return `${dia} ${horaTexto(fecha)}`;
}

export function cuentaRegresiva(ms: number): string {
  const segundos = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

export function capitalizar(texto: string | null | undefined): string | null {
  const limpio = (texto ?? "").trim();
  return limpio ? limpio.charAt(0).toUpperCase() + limpio.slice(1) : null;
}
