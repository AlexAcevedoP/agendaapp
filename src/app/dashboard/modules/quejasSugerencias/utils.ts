import type { EnvioResumen } from "@/lib/pqrs/tipos";

const ZONA = "America/Bogota";

export function fechaHoraLarga(iso: string): string {
  return new Date(iso).toLocaleString("es-CO", {
    timeZone: ZONA,
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function haceCuanto(iso: string, ahora = new Date()): string {
  const fecha = new Date(iso);
  const min = Math.round((ahora.getTime() - fecha.getTime()) / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 24) return `hace ${horas} h`;

  const dia = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: ZONA });
  const ayer = new Date(ahora.getTime() - 86_400_000);
  if (dia(fecha) === dia(ayer)) return "ayer";

  const mismoAnio = dia(fecha).slice(0, 4) === dia(ahora).slice(0, 4);
  return fecha.toLocaleDateString("es-CO", {
    timeZone: ZONA,
    day: "numeric",
    month: "short",
    ...(mismoAnio ? {} : { year: "numeric" }),
  });
}

export function resumenDeEnvio(envio: Pick<EnvioResumen, "respuestas">): string {
  const parrafo = envio.respuestas.find((r) => r.tipo === "parrafo" && r.valor.trim());
  const texto = parrafo ?? envio.respuestas.find((r) => r.tipo === "texto" && r.valor.trim());
  return texto?.valor.trim() ?? "Sin descripción";
}

export function sobreQuien(envio: Pick<EnvioResumen, "respuestas">): string | null {
  return envio.respuestas.find((r) => r.tipo === "texto" && r.valor.trim())?.valor.trim() ?? null;
}
