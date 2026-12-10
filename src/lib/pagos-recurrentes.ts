// Lógica pura (sin base de datos) de los pagos recurrentes de Programación de Pagos.
// Las fechas viajan como "YYYY-MM-DD" y se calculan en UTC para no depender del huso del servidor.

export const FRECUENCIAS = ["mensual", "quincenal", "semanal"] as const;
export type Frecuencia = (typeof FRECUENCIAS)[number];

export const DIAS_SEMANA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

export interface ReglaRecurrencia {
  frecuencia: Frecuencia;
  /** mensual/quincenal: día del mes (1-31). semanal: día ISO de la semana (1 = lunes ... 7 = domingo). */
  dia: number;
  /** quincenal: segundo día del mes (1-31). */
  dia2?: number | null;
  fechaInicio: string;
  fechaFin?: string | null;
}

export interface PagoRecurrente extends ReglaRecurrencia {
  id: number;
  proveedor: string;
  banco: string;
  identificacion: string;
  entidad_bancaria: string;
  tipo_cuenta: string;
  numero_cuenta: string;
  bancoDestino: string;
  observaciones: string;
  valorFactura: number;
  retencion: number;
  activo: boolean;
}

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7,
  agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

const DIA_MS = 86_400_000;

export function esFechaIso(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));
  return f.getUTCFullYear() === y && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

function aUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function aIso(f: Date): string {
  return f.toISOString().slice(0, 10);
}

function ultimoDiaDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

export function sumarDias(iso: string, dias: number): string {
  return aIso(new Date(aUtc(iso).getTime() + dias * DIA_MS));
}

export function restarUnMes(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const anio = m === 1 ? y - 1 : y;
  const mes = m === 1 ? 12 : m - 1;
  const dia = Math.min(d, ultimoDiaDelMes(anio, mes));
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Lee la fecha de una sección: "martes, 10 de noviembre del 2026" → "2026-11-10". También acepta "YYYY-MM-DD". */
export function fechaDeSeccion(etiqueta: string | null | undefined): string | null {
  const texto = String(etiqueta ?? "").trim().toLowerCase();
  const iso = texto.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso && esFechaIso(iso[1])) return iso[1];
  const m = texto.match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+(?:del?\s+)?(\d{4})/);
  if (!m) return null;
  const mes = MESES[m[2]];
  if (!mes) return null;
  const fecha = `${m[3]}-${String(mes).padStart(2, "0")}-${String(Number(m[1])).padStart(2, "0")}`;
  return esFechaIso(fecha) ? fecha : null;
}

/** Fechas en que vence un pago recurrente dentro de (desdeExclusivo, hastaInclusivo], respetando inicio y fin. */
export function ocurrenciasEntre(regla: ReglaRecurrencia, desdeExclusivo: string, hastaInclusivo: string): string[] {
  let desde = sumarDias(desdeExclusivo, 1);
  let hasta = hastaInclusivo;
  if (esFechaIso(regla.fechaInicio) && regla.fechaInicio > desde) desde = regla.fechaInicio;
  if (regla.fechaFin && esFechaIso(regla.fechaFin) && regla.fechaFin < hasta) hasta = regla.fechaFin;
  if (desde > hasta) return [];

  const fechas = new Set<string>();

  if (regla.frecuencia === "semanal") {
    const objetivo = Math.min(7, Math.max(1, Math.round(regla.dia) || 1));
    let f = aUtc(desde);
    const diaIso = f.getUTCDay() === 0 ? 7 : f.getUTCDay();
    f = new Date(f.getTime() + ((objetivo - diaIso + 7) % 7) * DIA_MS);
    while (aIso(f) <= hasta) {
      fechas.add(aIso(f));
      f = new Date(f.getTime() + 7 * DIA_MS);
    }
    return [...fechas].sort();
  }

  const dias = regla.frecuencia === "quincenal" ? [regla.dia, regla.dia2 ?? 30] : [regla.dia];
  let [anio, mes] = desde.split("-").map(Number);
  const [anioFin, mesFin] = hasta.split("-").map(Number);
  while (anio < anioFin || (anio === anioFin && mes <= mesFin)) {
    const tope = ultimoDiaDelMes(anio, mes);
    for (const d of dias) {
      const dia = Math.min(Math.max(1, Math.round(Number(d)) || 1), tope);
      const fecha = `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
      if (fecha >= desde && fecha <= hasta) fechas.add(fecha);
    }
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }
  return [...fechas].sort();
}

/**
 * Periodo que cubre una sección: desde la fecha de la sección anterior (exclusiva) hasta la de la sección (inclusiva).
 * Sin sección anterior se toma un mes hacia atrás.
 */
export function periodoDeSeccion(fechaSeccion: string, fechasOtrasSecciones: Array<string | null>): { desde: string; hasta: string } {
  const anteriores = fechasOtrasSecciones.filter((f): f is string => !!f && f < fechaSeccion).sort();
  const desde = anteriores.length ? anteriores[anteriores.length - 1] : restarUnMes(fechaSeccion);
  return { desde, hasta: fechaSeccion };
}

export function describirRegla(regla: Pick<ReglaRecurrencia, "frecuencia" | "dia" | "dia2">): string {
  if (regla.frecuencia === "semanal") return `Cada ${DIAS_SEMANA[(regla.dia || 1) - 1] ?? "semana"}`;
  if (regla.frecuencia === "quincenal") return `Días ${regla.dia} y ${regla.dia2 ?? 30} de cada mes`;
  return `Día ${regla.dia} de cada mes`;
}

/** Valida y normaliza la regla que llega del formulario. Devuelve un mensaje de error si no es válida. */
export function normalizarRegla(entrada: any): { regla: ReglaRecurrencia } | { error: string } {
  const frecuencia = String(entrada?.frecuencia ?? "mensual") as Frecuencia;
  if (!FRECUENCIAS.includes(frecuencia)) return { error: "Frecuencia inválida" };
  const dia = Number(entrada?.dia);
  const maxDia = frecuencia === "semanal" ? 7 : 31;
  if (!Number.isInteger(dia) || dia < 1 || dia > maxDia) {
    return { error: frecuencia === "semanal" ? "Elige el día de la semana" : "El día debe estar entre 1 y 31" };
  }
  let dia2: number | null = null;
  if (frecuencia === "quincenal") {
    dia2 = Number(entrada?.dia2);
    if (!Number.isInteger(dia2) || dia2 < 1 || dia2 > 31) return { error: "El segundo día debe estar entre 1 y 31" };
    if (dia2 === dia) return { error: "Los dos días de la quincena deben ser distintos" };
  }
  const fechaInicio = String(entrada?.fechaInicio ?? "");
  if (!esFechaIso(fechaInicio)) return { error: "Fecha de inicio inválida" };
  const fechaFinCruda = entrada?.fechaFin ? String(entrada.fechaFin) : "";
  if (fechaFinCruda && !esFechaIso(fechaFinCruda)) return { error: "Fecha de fin inválida" };
  if (fechaFinCruda && fechaFinCruda < fechaInicio) return { error: "La fecha de fin es anterior a la de inicio" };
  return { regla: { frecuencia, dia, dia2, fechaInicio, fechaFin: fechaFinCruda || null } };
}
