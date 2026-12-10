"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { CambioConfirmacion, TipoCambioConfirmacion } from "./tipos";

const EVENTO = "appagenda:confirmaciones-cambiaron";
const DURACION_RESALTADO_MS = 8000;
const RECIENTE_MS = 10 * 60000;

export interface LoteCambiosConfirmacion {
  cambios: CambioConfirmacion[];
  ahoraServidor: number;
}

interface Resaltado {
  tipo: TipoCambioConfirmacion;
  hasta: number | null;
}

const resaltados = new Map<string, Resaltado>();
const oyentes = new Set<() => void>();
let version = 0;
let temporizador: ReturnType<typeof setTimeout> | null = null;

export function claveCotizacion(valor: unknown): string {
  const limpio = String(valor ?? "").trim().toUpperCase();
  if (!limpio) return "";
  return limpio.startsWith("COT-") ? limpio : `COT-${limpio}`;
}

function avisar() {
  version++;
  for (const oyente of oyentes) oyente();
}

function visible() {
  return typeof document === "undefined" || document.visibilityState === "visible";
}

function programar() {
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  let proximo = Infinity;
  for (const resaltado of resaltados.values()) {
    if (resaltado.hasta !== null && resaltado.hasta < proximo) proximo = resaltado.hasta;
  }
  if (proximo === Infinity) return;
  temporizador = setTimeout(() => {
    temporizador = null;
    const ahora = Date.now();
    let quitados = false;
    for (const [clave, resaltado] of resaltados) {
      if (resaltado.hasta !== null && resaltado.hasta <= ahora) {
        resaltados.delete(clave);
        quitados = true;
      }
    }
    if (quitados) avisar();
    programar();
  }, Math.max(50, proximo - Date.now()));
}

function arrancarPendientes() {
  if (!visible()) return;
  const hasta = Date.now() + DURACION_RESALTADO_MS;
  let hubo = false;
  for (const resaltado of resaltados.values()) {
    if (resaltado.hasta === null) {
      resaltado.hasta = hasta;
      hubo = true;
    }
  }
  if (hubo) programar();
}

if (typeof document !== "undefined") document.addEventListener("visibilitychange", arrancarPendientes);

export function resaltarCambiosConfirmacion({ cambios, ahoraServidor }: LoteCambiosConfirmacion) {
  const hasta = visible() ? Date.now() + DURACION_RESALTADO_MS : null;
  let hubo = false;
  for (const cambio of cambios) {
    const clave = claveCotizacion(cambio.cotizacion);
    const en = new Date(cambio.en).getTime();
    if (!clave || Number.isNaN(en) || ahoraServidor - en > RECIENTE_MS) continue;
    resaltados.set(clave, { tipo: cambio.tipo, hasta });
    hubo = true;
  }
  if (!hubo) return;
  avisar();
  programar();
}

export function emitirCambiosConfirmacion(lote: LoteCambiosConfirmacion) {
  if (lote.cambios.length === 0 || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<LoteCambiosConfirmacion>(EVENTO, { detail: lote }));
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function resaltadoDe(cotizacion: unknown): TipoCambioConfirmacion | null {
  const clave = claveCotizacion(cotizacion);
  return clave ? resaltados.get(clave)?.tipo ?? null : null;
}

function resaltadoDeVarias(cotizaciones: unknown[]): TipoCambioConfirmacion | null {
  let tipo: TipoCambioConfirmacion | null = null;
  for (const cotizacion of cotizaciones) {
    const actual = resaltadoDe(cotizacion);
    if (actual === "confirmada") return actual;
    if (actual) tipo = actual;
  }
  return tipo;
}

export function useResaltadoConfirmacion(...cotizaciones: unknown[]): TipoCambioConfirmacion | null {
  return useSyncExternalStore(suscribir, () => resaltadoDeVarias(cotizaciones), () => null);
}

export function useResaltadosConfirmacion(): (cotizacion: unknown) => TipoCambioConfirmacion | null {
  useSyncExternalStore(suscribir, () => version, () => 0);
  return resaltadoDe;
}

export function useAlCambiarConfirmaciones(alCambiar: (lote: LoteCambiosConfirmacion) => void) {
  const actual = useRef(alCambiar);
  useLayoutEffect(() => {
    actual.current = alCambiar;
  });
  useEffect(() => {
    const oyente = (evento: Event) => {
      const lote = (evento as CustomEvent<LoteCambiosConfirmacion>).detail;
      if (lote && Array.isArray(lote.cambios) && lote.cambios.length > 0) actual.current(lote);
    };
    window.addEventListener(EVENTO, oyente);
    return () => window.removeEventListener(EVENTO, oyente);
  }, []);
}

export function useRefrescoPorConfirmaciones(setRefreshKey: Dispatch<SetStateAction<number>>) {
  const silencioso = useRef(false);
  const pendientes = useRef<LoteCambiosConfirmacion[]>([]);
  useAlCambiarConfirmaciones((lote) => {
    pendientes.current.push(lote);
    silencioso.current = true;
    setRefreshKey((previo) => previo + 1);
  });
  const tomarSilencio = useCallback(() => {
    const valor = silencioso.current;
    silencioso.current = false;
    return valor;
  }, []);
  const terminar = useCallback(() => {
    for (const lote of pendientes.current.splice(0)) resaltarCambiosConfirmacion(lote);
  }, []);
  return { tomarSilencio, terminar };
}

export function conservarIguales<T extends { id: string }>(previos: T[], nuevos: T[]): T[] {
  const porId = new Map(previos.map((evento) => [evento.id, evento]));
  let iguales = previos.length === nuevos.length;
  const resultado = nuevos.map((nuevo, i) => {
    const previo = porId.get(nuevo.id);
    if (previo && JSON.stringify(previo) === JSON.stringify(nuevo)) {
      if (previos[i] !== previo) iguales = false;
      return previo;
    }
    iguales = false;
    return nuevo;
  });
  return iguales ? previos : resultado;
}

export function useCambioConfirmacionEnVivo(cotizacion: unknown, alCambiar: (cambio: CambioConfirmacion) => void) {
  const [cambio, setCambio] = useState<CambioConfirmacion | null>(null);
  const clave = claveCotizacion(cotizacion);
  useAlCambiarConfirmaciones(({ cambios }) => {
    if (!clave) return;
    let ultimo: CambioConfirmacion | null = null;
    for (const actual of cambios) {
      if (claveCotizacion(actual.cotizacion) === clave) ultimo = actual;
    }
    if (!ultimo) return;
    alCambiar(ultimo);
    setCambio(ultimo.mio ? null : ultimo);
  });
  const cerrar = useCallback(() => setCambio(null), []);
  return { cambio, cerrar };
}
