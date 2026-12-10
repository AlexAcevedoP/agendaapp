/**
 * Valor hora de los conductores y valor sugerido de cada ruta.
 *
 * Regla compartida con prestadores (`backend/src/pp-payroll-conductores/utils/cobro-por-hora-utils.ts`):
 * si cambia aquí, tiene que cambiar allá.
 *
 * - Toda la ruta (la jornada): de «Iniciar ruta» (`iniciada_at`) a «Llegué a la oficina»
 *   (`finalizada_at`). Cada hora se toma al minuto, sin los segundos, como se
 *   ve en pantalla, y cuenta cada minuto.
 * - Valor sugerido = minutos × valor hora ÷ 60, redondeado al peso.
 * - El valor hora que aplica es el vigente el día en que empezó la ruta (en
 *   Colombia). Si la ruta es anterior a todos los valores del conductor, aplica
 *   el primero que se le puso: así las rutas que ya tenía por cobrar también
 *   tienen sugerido.
 */

export const JORNADA_LARGA_MIN = 14 * 60;
export const MAX_VALOR_HORA = 500_000;
export const MAX_MOTIVO_VALOR = 500;
export const MAX_NOTA_TARIFA = 255;
/** La explicación (opcional) de logística al corregir las horas de una ruta. */
export const MAX_EXPLICACION_HORAS = 500;

export interface TarifaConductor {
  id: number;
  conductor_contact_id: string;
  valor_hora: number;
  /** `YYYY-MM-DD`, día de Colombia desde el que aplica. */
  vigente_desde: string;
  nota: string | null;
  /** ISO UTC. */
  creada_at: string;
  creada_por_nombre: string | null;
  /** ISO UTC. `null` = vigente. */
  anulada_at: string | null;
  anulada_por_nombre: string | null;
  /** Por qué dejó de valer: la reemplazó otra del mismo día o la eliminaron. */
  anulada_motivo: "reemplazada" | "eliminada" | null;
}

export type TarifaAplicable = Pick<TarifaConductor, "id" | "valor_hora" | "vigente_desde">;

/** Por qué una ruta no tiene valor sugerido. */
export type SinSugerencia = "sin_horas" | "sin_tarifa" | "sin_minutos";

export interface SugerenciaRuta {
  /** Toda la ruta: de «Iniciar ruta» a «Llegué a la oficina». `null` = falta alguna de las dos horas. */
  minutos: number | null;
  /**
   * Solo el recorrido: de «Iniciar ruta» al último servicio (entrega, recogida
   * o "no se pudo"). Se muestra al lado de toda la ruta; el sugerido es el de
   * toda la ruta. `minutos: null` = sin paradas registradas o sin las paradas.
   */
  recorrido: { minutos: number | null; valor: number | null };
  tarifa: TarifaAplicable | null;
  /** `null` = no hay sugerido (ver `sin_sugerencia`). */
  valor: number | null;
  sin_sugerencia: SinSugerencia | null;
  /** Más de `JORNADA_LARGA_MIN`: puede que la llegada a la oficina se marcara tarde. */
  jornada_larga: boolean;
  /** Llegó a la oficina otro día (en Colombia) del que empezó. */
  cruza_dia: boolean;
}

function msAlMinuto(iso: string | null | undefined): number | null {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.floor(t / 60_000) : null;
}

/** Minutos de la jornada, cada hora al minuto. `null` sin alguna de las dos horas. */
export function minutosDeJornada(inicio: string | null | undefined, fin: string | null | undefined): number | null {
  const a = msAlMinuto(inicio);
  const b = msAlMinuto(fin);
  if (a === null || b === null) return null;
  return Math.max(0, b - a);
}

export function valorPorMinutos(minutos: number, valorHora: number): number {
  return Math.round((minutos * valorHora) / 60);
}

/** Día de Colombia (`YYYY-MM-DD`) de un instante ISO. */
export function diaColombiaDeIso(iso: string | null | undefined): string | null {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return null;
  return new Date(t - 5 * 3_600_000).toISOString().slice(0, 10);
}

function ordenarTarifas<T extends TarifaAplicable>(tarifas: T[]): T[] {
  return [...tarifas].sort((a, b) =>
    a.vigente_desde === b.vigente_desde ? a.id - b.id : a.vigente_desde < b.vigente_desde ? -1 : 1
  );
}

/**
 * El valor hora que aplica el día `dia`: el último vigente ese día o, si el día
 * es anterior a todos, el primero. Recibe solo tarifas vigentes (sin anular).
 */
export function tarifaParaDia<T extends TarifaAplicable>(tarifas: T[], dia: string): T | null {
  const ordenadas = ordenarTarifas(tarifas);
  if (ordenadas.length === 0) return null;
  let elegida: T | null = null;
  for (const t of ordenadas) if (t.vigente_desde <= dia) elegida = t;
  if (elegida) return elegida;
  const primerDia = ordenadas[0].vigente_desde;
  return ordenadas.filter((t) => t.vigente_desde === primerDia).at(-1) ?? null;
}

/** El valor hora de hoy y el próximo cambio programado, si lo hay. */
export function tarifaActualYProxima<T extends TarifaAplicable>(
  tarifas: T[],
  hoy: string
): { actual: T | null; proxima: T | null } {
  const ordenadas = ordenarTarifas(tarifas);
  const actual = tarifaParaDia(ordenadas, hoy);
  const proxima = ordenadas.find((t) => t.vigente_desde > hoy && t.vigente_desde > (actual?.vigente_desde ?? "")) ?? null;
  return { actual, proxima };
}

/** Lo que hace falta de una parada para saber cuándo terminaron los servicios. */
export interface ParadaConHoras {
  estado: string;
  no_se_pudo_at?: string | null;
  entrega: { aplica: boolean; estado: string; at: string | null };
  recogida: { aplica: boolean; estado: string; at: string | null };
}

/**
 * La hora del último servicio: la última entrega, recogida o "no se pudo".
 * Es el `finServicios` de `recorridoDeRuta` (rutas/types.ts) y el de
 * prestadores (`rutas-recorrido-utils.ts`): la misma regla.
 */
export function finDeServicios(paradas: ParadaConHoras[] | null | undefined): string | null {
  let ultimo: number | null = null;
  let iso: string | null = null;
  const ver = (at: string | null | undefined) => {
    const t = at ? Date.parse(at) : NaN;
    if (Number.isFinite(t) && (ultimo === null || t > ultimo)) {
      ultimo = t;
      iso = at!;
    }
  };
  for (const p of paradas ?? []) {
    for (const fase of [p.entrega, p.recogida]) {
      if (fase.aplica && fase.estado !== "pendiente") ver(fase.at);
    }
    if (p.estado === "cancelada") ver(p.no_se_pudo_at);
  }
  return iso;
}

export function sugerenciaDeRuta(
  ruta: {
    iniciada_at: string | null;
    finalizada_at: string | null;
    fecha_inicio: string;
    /** Con las paradas también se calcula el recorrido (hasta el último servicio). */
    paradas?: ParadaConHoras[];
  },
  tarifas: TarifaAplicable[]
): SugerenciaRuta {
  const minutos = minutosDeJornada(ruta.iniciada_at, ruta.finalizada_at);
  const dia = diaColombiaDeIso(ruta.iniciada_at) ?? ruta.fecha_inicio;
  const tarifa = tarifaParaDia(tarifas, dia);
  const cruzaDia =
    minutos !== null && diaColombiaDeIso(ruta.iniciada_at) !== diaColombiaDeIso(ruta.finalizada_at);
  const minutosRecorrido = ruta.paradas ? minutosDeJornada(ruta.iniciada_at, finDeServicios(ruta.paradas)) : null;
  const valorRecorrido =
    minutosRecorrido !== null && tarifa ? valorPorMinutos(minutosRecorrido, tarifa.valor_hora) : null;
  const base = {
    minutos,
    recorrido: { minutos: minutosRecorrido, valor: valorRecorrido !== null && valorRecorrido >= 1 ? valorRecorrido : null },
    tarifa: tarifa ? { id: tarifa.id, valor_hora: tarifa.valor_hora, vigente_desde: tarifa.vigente_desde } : null,
    jornada_larga: minutos !== null && minutos > JORNADA_LARGA_MIN,
    cruza_dia: cruzaDia,
  };
  if (minutos === null) return { ...base, valor: null, sin_sugerencia: "sin_horas" };
  if (!tarifa) return { ...base, valor: null, sin_sugerencia: "sin_tarifa" };
  const valor = valorPorMinutos(minutos, tarifa.valor_hora);
  if (valor < 1) return { ...base, valor: null, sin_sugerencia: "sin_minutos" };
  return { ...base, valor, sin_sugerencia: null };
}

/** "45 min", "9 h", "9 h 05 min", "26 h 10 min": en horas, que es como se paga. */
export function formatearMinutos(minutos: number | null | undefined): string {
  if (minutos == null || !Number.isFinite(minutos)) return "—";
  const m = Math.max(0, Math.round(minutos));
  if (m < 60) return `${m} min`;
  const horas = Math.floor(m / 60);
  const resto = m % 60;
  return resto ? `${horas} h ${String(resto).padStart(2, "0")} min` : `${horas} h`;
}

export function formatearPesos(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
}

/** La última corrección de horas de una ruta, como la ven logística y el conductor. */
export interface CorreccionHoras {
  /** ISO UTC. */
  at: string;
  por: string | null;
  inicio: { antes: string; despues: string } | null;
  llegada: { antes: string; despues: string } | null;
  /** Opcional: lo que logística le explica al conductor. */
  explicacion: string | null;
  /** Cuántas veces se le han corregido las horas a la ruta. */
  veces: number;
}

/** Logística cambió el valor de una ruta en la cuenta, sin devolverla. */
export interface AjusteValor {
  antes: number;
  despues: number;
  /** Opcional: lo que logística le explica al conductor. */
  explicacion: string | null;
  por: string | null;
  /** ISO UTC. */
  at: string;
}

export const MAX_VALOR_RUTA = 100_000_000;

/** El cobro de una línea de la cuenta, para la revisión de logística. */
export interface CobroLinea {
  /**
   * Lo que vio y escogió el conductor al guardar la cuenta. `null` = cuenta de
   * antes del valor hora, o guardada desde una versión vieja de la app.
   */
  enviado: {
    minutos: number | null;
    valor_hora: number | null;
    valor_sugerido: number | null;
    sin_sugerencia: SinSugerencia | null;
    /** Por qué cobra otro valor, con sus palabras. */
    motivo: string | null;
    guardada_at: string;
  } | null;
  /** Con las horas y el valor hora de hoy. `null` = la ruta ya no existe. */
  actual: SugerenciaRuta | null;
  /** Logística le pidió el sugerido en esta ruta al devolverle la cuenta. */
  pedir_sugerido_at: string | null;
  /** La última vez que logística corrigió las horas de la ruta. */
  correccion_horas: CorreccionHoras | null;
  /**
   * La última vez que logística le cambió el valor a esta ruta en esta cuenta,
   * si fue después de que el conductor la guardó. `null` = el valor es el suyo.
   */
  ajuste: AjusteValor | null;
}

export interface ResumenCobroLinea {
  /** Toda la ruta (la que se sugiere): lo que vio al enviarla o, sin eso, lo de hoy. */
  minutos: number | null;
  /** Solo el recorrido (hasta el último servicio), con las horas de hoy. */
  recorrido: { minutos: number | null; valor: number | null };
  valor_hora: number | null;
  /** El sugerido con que se compara lo que cobra: el que vio el conductor o, sin eso, el de hoy. */
  sugerido: number | null;
  sin_sugerencia: SinSugerencia | null;
  /** Cobra − sugerido. `null` sin sugerido. */
  diferencia: number | null;
  motivo: string | null;
  /** Las horas o el valor hora cambiaron después de que la envió: hoy el sugerido sería otro. */
  cambio_despues: { sugerido: number | null; minutos: number | null; valor_hora: number | null } | null;
  jornada_larga: boolean;
  cruza_dia: boolean;
  /** El sugerido no es el que vio el conductor sino el calculado ahora. */
  calculado_ahora: boolean;
}

export function resumenCobroLinea(valor: number, cobro: CobroLinea | null | undefined): ResumenCobroLinea {
  const enviado = cobro?.enviado ?? null;
  const actual = cobro?.actual ?? null;
  const minutos = enviado ? enviado.minutos : actual?.minutos ?? null;
  const valorHora = enviado ? enviado.valor_hora : actual?.tarifa?.valor_hora ?? null;
  const sugerido = enviado ? enviado.valor_sugerido : actual?.valor ?? null;
  const cambio =
    enviado && actual && (enviado.minutos !== actual.minutos || enviado.valor_hora !== (actual.tarifa?.valor_hora ?? null))
      ? { sugerido: actual.valor, minutos: actual.minutos, valor_hora: actual.tarifa?.valor_hora ?? null }
      : null;
  const larga = (minutos ?? 0) > JORNADA_LARGA_MIN;
  // El recorrido no se guarda con la cuenta: se calcula con el valor hora que se compara
  const recorridoMin = actual?.recorrido.minutos ?? null;
  const recorridoValor = recorridoMin !== null && valorHora !== null ? valorPorMinutos(recorridoMin, valorHora) : null;
  return {
    minutos,
    recorrido: { minutos: recorridoMin, valor: recorridoValor !== null && recorridoValor >= 1 ? recorridoValor : null },
    valor_hora: valorHora,
    sugerido,
    sin_sugerencia: sugerido === null ? (enviado ? enviado.sin_sugerencia : actual?.sin_sugerencia ?? null) : null,
    diferencia: sugerido === null ? null : valor - sugerido,
    motivo: enviado?.motivo ?? null,
    cambio_despues: cambio,
    jornada_larga: larga,
    cruza_dia: actual?.cruza_dia ?? false,
    calculado_ahora: !enviado && sugerido !== null,
  };
}

export function validarCambioValor(
  body: any
): { error: string } | { data: { valor: number; valor_actual: number | null; explicacion: string | null } } {
  if (!body || typeof body !== "object") return { error: "Cuerpo inválido" };
  const valor = Number(typeof body.valor === "string" ? body.valor.replace(/\D/g, "") : body.valor);
  if (!Number.isInteger(valor) || valor < 1) return { error: "El valor tiene que ser un número entero de pesos mayor que cero" };
  if (valor > MAX_VALOR_RUTA) return { error: "Ese valor es demasiado alto: revisa que no sobren ceros" };
  const actualCrudo = body.valor_actual;
  const valorActual = actualCrudo === undefined || actualCrudo === null ? null : Number(actualCrudo);
  if (valorActual !== null && !Number.isFinite(valorActual)) return { error: "El valor actual no es válido" };
  const explicacion =
    typeof body.explicacion === "string" && body.explicacion.trim() ? body.explicacion.trim().slice(0, MAX_MOTIVO_VALOR) : null;
  return { data: { valor, valor_actual: valorActual, explicacion } };
}

/** "Cobra el valor sugerido en RT-0123 ($ 110.000) y en RT-0124 ($ 80.000)." */
export function motivoPidiendoSugerido(lineas: { codigo: string; sugerido: number }[]): string {
  if (lineas.length === 0) return "";
  const partes = lineas.map((l) => `${l.codigo} (${formatearPesos(l.sugerido)})`);
  const lista = partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(", ")} y en ${partes[partes.length - 1]}`;
  return `Cobra el valor sugerido en ${lista}.`;
}

export const TEXTO_SIN_SUGERENCIA: Record<SinSugerencia, string> = {
  sin_horas: "Sin hora de inicio o de llegada a la oficina",
  sin_tarifa: "El conductor no tiene valor hora",
  sin_minutos: "Toda la ruta quedó en 0 minutos",
};

export function validarTarifa(
  body: any,
  hoy: string
): { error: string } | { data: { conductor_contact_id: string; valor_hora: number; vigente_desde: string; nota: string | null } } {
  if (!body || typeof body !== "object") return { error: "Cuerpo inválido" };
  const conductor = typeof body.conductor_contact_id === "string" ? body.conductor_contact_id.trim() : "";
  if (!conductor || conductor.length > 255) return { error: "Escoge el conductor" };

  const crudo = typeof body.valor_hora === "string" ? body.valor_hora.replace(/\D/g, "") : body.valor_hora;
  const valor = Number(crudo);
  if (!Number.isInteger(valor) || valor < 1) return { error: "El valor hora tiene que ser un número entero de pesos mayor que cero" };
  if (valor > MAX_VALOR_HORA) {
    return { error: `El valor hora no puede pasar de ${formatearPesos(MAX_VALOR_HORA)}: revisa que no sobre un cero` };
  }

  const desde = typeof body.vigente_desde === "string" ? body.vigente_desde.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || Number.isNaN(Date.parse(`${desde}T12:00:00Z`))) {
    return { error: "La fecha desde la que aplica no es válida" };
  }
  if (desde < "2020-01-01") return { error: "La fecha desde la que aplica es demasiado antigua" };
  const limite = new Date(Date.parse(`${hoy}T12:00:00Z`) + 366 * 86_400_000).toISOString().slice(0, 10);
  if (desde > limite) return { error: "La fecha desde la que aplica no puede estar a más de un año" };

  const nota = typeof body.nota === "string" && body.nota.trim() ? body.nota.trim().slice(0, MAX_NOTA_TARIFA) : null;
  return { data: { conductor_contact_id: conductor, valor_hora: valor, vigente_desde: desde, nota } };
}
