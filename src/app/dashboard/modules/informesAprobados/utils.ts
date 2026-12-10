import { diaColombia } from "@/lib/hora-colombia";

const ZONA = "America/Bogota";

export function fechaDeAprobacion(iso: string | null): { dia: string; hora: string } | null {
  if (!iso) return null;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return null;
  return {
    dia: fecha.toLocaleDateString("es-CO", { timeZone: ZONA, weekday: "short", day: "numeric", month: "short", year: "numeric" }),
    hora: fecha.toLocaleTimeString("es-CO", { timeZone: ZONA, hour: "numeric", minute: "2-digit" }),
  };
}

export function fechaDelServicio(dia: string | null): string | null {
  const m = dia?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)).toLocaleDateString("es-CO", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function moverDias(dia: string, dias: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

function inicioDeMes(dia: string, meses = 0): string {
  const [a, m] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + meses, 1)).toISOString().slice(0, 10);
}

export interface Periodo {
  etiqueta: string;
  desde: string;
  hasta: string;
}

export function periodosRapidos(ahora = new Date()): Periodo[] {
  const hoy = diaColombia(ahora);
  return [
    { etiqueta: "Hoy", desde: hoy, hasta: hoy },
    { etiqueta: "Últimos 7 días", desde: moverDias(hoy, -6), hasta: hoy },
    { etiqueta: "Este mes", desde: inicioDeMes(hoy), hasta: hoy },
    { etiqueta: "Mes anterior", desde: inicioDeMes(hoy, -1), hasta: moverDias(inicioDeMes(hoy), -1) },
  ];
}

function extension(texto: string): string {
  return texto.toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] ?? "";
}

function rutaDeUrl(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname);
  } catch {
    return "";
  }
}

export function extensionDeArchivo(archivo: { nombre: string; url: string }): string {
  return extension(archivo.nombre) || extension(rutaDeUrl(archivo.url));
}

export function tipoDeArchivo(archivo: { nombre: string; url: string }): "pdf" | "imagen" | "otro" {
  const ext = extensionDeArchivo(archivo);
  if (ext === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"].includes(ext)) return "imagen";
  return "otro";
}
