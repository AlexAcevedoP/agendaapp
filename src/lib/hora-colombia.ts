const DESFASE_MS = 5 * 3_600_000;

export function fechaColombia(anio: number, mes: number, dia: number, hora = 0, minuto = 0): Date {
  return new Date(Date.UTC(anio, mes - 1, dia, hora, minuto) + DESFASE_MS);
}

export function inputFechaHoraColombia(d: Date): string {
  const co = new Date(d.getTime() - DESFASE_MS);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${co.getUTCFullYear()}-${p(co.getUTCMonth() + 1)}-${p(co.getUTCDate())}T${p(co.getUTCHours())}:${p(co.getUTCMinutes())}`;
}

export function fechaColombiaDeInput(valor: string): Date | null {
  const m = valor.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? fechaColombia(+m[1], +m[2], +m[3], +m[4], +m[5]) : null;
}

export function diaColombia(d: Date): string {
  return inputFechaHoraColombia(d).slice(0, 10);
}

export const anioColombia = (d: Date = new Date()) => Number(diaColombia(d).slice(0, 4));

export function diaCalendarioColombia(d: Date = new Date()): Date {
  const [anio, mes, dia] = diaColombia(d).split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}
