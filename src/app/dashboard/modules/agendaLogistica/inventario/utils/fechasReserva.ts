export const DIAS_ALISTAMIENTO_PREVIO = 0;
export const DIAS_DEVOLUCION_POSTERIOR = 0;

export const MAX_DIAS_RESERVA = 31;

const MESES_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function parseFechaEvento(valor?: string | null): Date | null {
  if (!valor) return null;
  const texto = String(valor).trim().toLowerCase();
  if (!texto) return null;

  const match = texto.match(
    /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm|a\.?\s?m\.?|p\.?\s?m\.?)?)?/
  );
  if (!match) return null;

  const [, diaStr, mesStr, anioStr, horaStr, minutoStr, periodoStr] = match;
  const dia = parseInt(diaStr, 10);
  const mes = parseInt(mesStr, 10);
  const anio = parseInt(anioStr, 10);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;

  let hora = horaStr ? parseInt(horaStr, 10) : 0;
  const minuto = minutoStr ? parseInt(minutoStr, 10) : 0;

  if (periodoStr) {
    const esPm = periodoStr.replace(/[.\s]/g, '').startsWith('p');
    if (esPm && hora !== 12) hora += 12;
    if (!esPm && hora === 12) hora = 0;
  }
  if (hora > 23 || minuto > 59) return null;

  const fecha = new Date(anio, mes - 1, dia, hora, minuto, 0, 0);
  if (fecha.getDate() !== dia || fecha.getMonth() !== mes - 1) return null;
  return fecha;
}

export function diaKeyDeFecha(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function sumarDias(fecha: Date, dias: number): Date {
  const copia = new Date(fecha);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function aMedianoche(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

export function construirDiaKeys(fechas: Array<string | Date | null | undefined>): string[] {
  const bases: Date[] = [];
  for (const valor of fechas) {
    const base = valor instanceof Date ? valor : parseFechaEvento(valor);
    if (base) bases.push(aMedianoche(base));
  }
  if (bases.length === 0) return [];

  bases.sort((a, b) => a.getTime() - b.getTime());
  const inicio = sumarDias(bases[0], -DIAS_ALISTAMIENTO_PREVIO);
  const fin = sumarDias(bases[bases.length - 1], DIAS_DEVOLUCION_POSTERIOR);
  const total = Math.round((fin.getTime() - inicio.getTime()) / MS_POR_DIA) + 1;

  if (total > MAX_DIAS_RESERVA) return diasSueltos(bases);

  const claves = new Set<string>();
  for (let i = 0; i < total; i++) claves.add(diaKeyDeFecha(sumarDias(inicio, i)));
  return Array.from(claves).sort();
}

function diasSueltos(bases: Date[]): string[] {
  const claves = new Set<string>();
  for (const base of bases) {
    for (let offset = -DIAS_ALISTAMIENTO_PREVIO; offset <= DIAS_DEVOLUCION_POSTERIOR; offset++) {
      claves.add(diaKeyDeFecha(sumarDias(base, offset)));
    }
  }
  return Array.from(claves).sort();
}

export function ultimoDiaKey(diaKeys: string[] | null | undefined): string | null {
  if (!diaKeys || diaKeys.length === 0) return null;
  return diaKeys.reduce((mayor, dia) => (dia > mayor ? dia : mayor));
}

function partesDiaKey(diaKey: string): { anio: number; mes: number; dia: number } | null {
  const partes = diaKey.split('-');
  if (partes.length !== 3) return null;
  const [anio, mes, dia] = partes.map((p) => parseInt(p, 10));
  if (!anio || !mes || !dia || mes > 12) return null;
  return { anio, mes, dia };
}

export function formatearDiaKey(diaKey: string | null | undefined, conDiaSemana = true): string {
  if (!diaKey) return '—';
  const partes = partesDiaKey(diaKey);
  if (!partes) return diaKey;
  const { anio, mes, dia } = partes;

  const fecha = new Date(anio, mes - 1, dia);
  const texto = `${dia} de ${MESES_ES[mes - 1]} de ${anio}`;
  if (!conDiaSemana) return texto;

  const semana = fecha.toLocaleDateString('es-CO', { weekday: 'long' });
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${texto}`;
}

export function formatearRangoDiaKeys(
  diaKeys: string[] | null | undefined,
  respaldo?: string | null
): string {
  const validos = (diaKeys || []).filter((d) => typeof d === 'string' && d).sort();
  if (validos.length === 0) return formatearDiaKey(respaldo, false);

  const inicio = validos[0];
  const fin = validos[validos.length - 1];
  if (inicio === fin) return formatearDiaKey(inicio, false);

  const desde = partesDiaKey(inicio);
  const hasta = partesDiaKey(fin);
  const finTexto = formatearDiaKey(fin, false);
  if (!desde || !hasta) return `${formatearDiaKey(inicio, false)} al ${finTexto}`;

  if (desde.anio === hasta.anio && desde.mes === hasta.mes) return `${desde.dia} al ${finTexto}`;
  if (desde.anio === hasta.anio) {
    return `${desde.dia} de ${MESES_ES[desde.mes - 1]} al ${finTexto}`;
  }
  return `${formatearDiaKey(inicio, false)} al ${finTexto}`;
}

export function diaKeyHoy(): string {
  return diaKeyDeFecha(new Date());
}
