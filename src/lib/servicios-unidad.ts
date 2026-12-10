import { computeNitDv } from "@/lib/nit-dv";
import { diaColombia } from "@/lib/hora-colombia";

export interface ServicioDelDia {
  title: string;
  start: Date | null;
  serviceType?: string | null;
  meta?: Record<string, any>;
  isSecondConvocation?: boolean;
}

export type ElementoDelDia<E> =
  | { tipo: "servicio"; evento: E }
  | { tipo: "unidad"; clave: string; unidad: string; cotizaciones: number; hora: string; eventos: E[] };

export type UnidadDelDia<E> = Extract<ElementoDelDia<E>, { tipo: "unidad" }>;

export interface FilaDeLista<F> {
  fila: F;
  grupo: { clave: string; unidad: string; cotizaciones: number; hora: string; total: number; posicion: number } | null;
}

export function fechaDelServicio(e: ServicioDelDia): Date | null {
  const valor = e.isSecondConvocation
    ? e.meta?.secondStartISO || e.meta?.c_fecha_segunda_convocatoria || e.meta?.segundaConvocatoria
    : e.start;
  if (!valor) return null;
  const fecha = new Date(valor);
  return isNaN(fecha.getTime()) ? null : fecha;
}

export function horaDeTarjeta(e: ServicioDelDia): string {
  return e.meta?.localTime ?? (e.start ? new Date(e.start).toLocaleTimeString("en-US", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit", hour12: true }) : "");
}

function nombreComparable(e: ServicioDelDia): string {
  const nombre = String(e.meta?.empresa ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return nombre.length >= 4 ? nombre : "";
}

function nitComparable(e: ServicioDelDia): string {
  const crudo = String(e.meta?.nit ?? "").trim();
  const digitos = (crudo.includes("-") ? crudo.slice(0, crudo.lastIndexOf("-")) : crudo).replace(/\D/g, "");
  if (digitos.length < 6 || /^(\d)\1+$/.test(digitos)) return "";
  return digitos;
}

function mismoNit(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const [corto, largo] = a.length < b.length ? [a, b] : [b, a];
  return largo.length === corto.length + 1 && largo.startsWith(corto) && computeNitDv(corto) === Number(largo.slice(-1));
}

function esReseller(e: ServicioDelDia): boolean {
  return String(e.serviceType ?? "").toLowerCase().includes("reseller");
}

const ORDEN_TIPO = ["servicio", "alquiler"];

function ordenTipo(e: ServicioDelDia): number {
  const tipo = String(e.serviceType ?? "").toLowerCase();
  const i = ORDEN_TIPO.findIndex((t) => tipo.includes(t));
  return i === -1 ? ORDEN_TIPO.length : i;
}

export function agruparPorUnidad<E extends ServicioDelDia>(eventos: E[], idDe: (e: E) => string): ElementoDelDia<E>[] {
  const dias = eventos.map((e) => {
    if (esReseller(e)) return null;
    const fecha = fechaDelServicio(e);
    return fecha ? diaColombia(fecha) : null;
  });
  const nombres = eventos.map(nombreComparable);
  const nits = eventos.map(nitComparable);

  const padre = eventos.map((_, i) => i);
  const raiz = (i: number): number => (padre[i] === i ? i : (padre[i] = raiz(padre[i])));
  for (let i = 0; i < eventos.length; i++) {
    if (!dias[i]) continue;
    for (let j = i + 1; j < eventos.length; j++) {
      if (dias[j] !== dias[i]) continue;
      if ((nombres[i] && nombres[i] === nombres[j]) || mismoNit(nits[i], nits[j])) padre[raiz(j)] = raiz(i);
    }
  }

  const miembros = new Map<number, number[]>();
  eventos.forEach((_, i) => {
    const r = raiz(i);
    const lista = miembros.get(r);
    if (lista) lista.push(i);
    else miembros.set(r, [i]);
  });

  const grupos = new Map<number, E[]>();
  for (const [r, indices] of miembros) {
    const delGrupo = indices.map((i) => eventos[i]);
    if (new Set(delGrupo.map(idDe)).size < 2) continue;
    delGrupo.sort((a, b) => {
      const conv = Number(!!a.isSecondConvocation) - Number(!!b.isSecondConvocation);
      if (conv) return conv;
      const hora = (fechaDelServicio(a)?.getTime() ?? 0) - (fechaDelServicio(b)?.getTime() ?? 0);
      if (hora) return hora;
      return ordenTipo(a) - ordenTipo(b) || idDe(a).localeCompare(idDe(b));
    });
    grupos.set(r, delGrupo);
  }

  const salida: ElementoDelDia<E>[] = [];
  const puestos = new Set<number>();
  eventos.forEach((evento, i) => {
    const r = raiz(i);
    const grupo = grupos.get(r);
    if (!grupo) {
      salida.push({ tipo: "servicio", evento });
      return;
    }
    if (puestos.has(r)) return;
    puestos.add(r);
    const ids = grupo.map(idDe);
    const horas = new Set(grupo.map(horaDeTarjeta));
    salida.push({
      tipo: "unidad",
      clave: `${dias[i]}:${ids.join("+")}`,
      unidad: nombreVisible(grupo),
      cotizaciones: new Set(ids).size,
      hora: horas.size === 1 ? [...horas][0] : "",
      eventos: grupo,
    });
  });
  return salida;
}

function nombreVisible(grupo: ServicioDelDia[]): string {
  for (const e of grupo) {
    const nombre = String(e.meta?.empresa ?? "").trim();
    if (nombre) return nombre;
  }
  return grupo[0]?.title.replace(/\[[^\]]+\]\s*/g, "").replace(/#?COT[-\s]?\d+/i, "").trim() ?? "";
}

export function filasPorUnidad<F, E extends ServicioDelDia>(filas: F[], eventoDe: (f: F) => E, idDe: (e: E) => string): FilaDeLista<F>[] {
  const filaDe = new Map<E, F>();
  for (const f of filas) filaDe.set(eventoDe(f), f);

  return agruparPorUnidad(filas.map(eventoDe), idDe).flatMap((el): FilaDeLista<F>[] => {
    if (el.tipo === "servicio") return [{ fila: filaDe.get(el.evento)!, grupo: null }];
    return el.eventos.map((e, posicion) => ({
      fila: filaDe.get(e)!,
      grupo: { clave: el.clave, unidad: el.unidad, cotizaciones: el.cotizaciones, hora: el.hora, total: el.eventos.length, posicion },
    }));
  });
}

export function serviciosDeLaUnidad<E extends ServicioDelDia>(porDia: Map<string, E[]>, servicio: E, idDe: (e: E) => string): E[] | null {
  const id = idDe(servicio);
  const esEste = (e: E) => idDe(e) === id && !!e.isSecondConvocation === !!servicio.isSecondConvocation;
  for (const delDia of porDia.values()) {
    if (!delDia.some(esEste)) continue;
    for (const el of agruparPorUnidad(delDia, idDe)) {
      if (el.tipo === "unidad" && el.eventos.some(esEste)) return el.eventos;
    }
    return null;
  }
  return null;
}
