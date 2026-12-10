"use client";

import { useEffect, useSyncExternalStore } from "react";
import { claveCotizacion } from "@/lib/avisos-confirmacion/cambios";
import { useAreaCalendario } from "@/lib/avisos-confirmacion/vistas";
import { COLUMNAS_COMERCIAL_FIJAS, type ColumnaComercial } from "@/lib/checklist";

export type MarcasComercialFijo = Partial<Record<ColumnaComercial, boolean>>;

const RUTA = "/api/candelario/checks";
const LOTE = 150;
const VIGENCIA_MS = 30_000;

const datos = new Map<string, { marcas: MarcasComercialFijo; en: number }>();
const suscritas = new Map<string, number>();
const oyentes = new Set<() => void>();
const porPedir = new Set<string>();
let temporizador: ReturnType<typeof setTimeout> | null = null;
let iniciado = false;

function avisar() {
  for (const oyente of oyentes) oyente();
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

function marcasDe(fila: unknown): MarcasComercialFijo {
  const valores = (fila ?? {}) as Record<string, unknown>;
  return Object.fromEntries(COLUMNAS_COMERCIAL_FIJAS.map((c) => [c, valores[c] === true]));
}

async function pedir(claves: string[]) {
  for (let i = 0; i < claves.length; i += LOTE) {
    const lote = claves.slice(i, i + LOTE);
    try {
      const res = await fetch(`${RUTA}?keys=${encodeURIComponent(lote.join(","))}`, { cache: "no-store" });
      if (!res.ok) continue;
      const json = await res.json();
      const filas = json && typeof json.data === "object" && json.data ? json.data : {};
      const en = Date.now();
      for (const clave of lote) datos.set(clave, { marcas: marcasDe(filas[clave]), en });
      avisar();
    } catch {}
  }
}

function programar(claves: Iterable<string>) {
  for (const clave of claves) porPedir.add(clave);
  if (temporizador || porPedir.size === 0) return;
  temporizador = setTimeout(() => {
    temporizador = null;
    const lote = Array.from(porPedir);
    porPedir.clear();
    void pedir(lote);
  }, 60);
}

function vencida(clave: string): boolean {
  const actual = datos.get(clave);
  return !actual || Date.now() - actual.en > VIGENCIA_MS;
}

function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  window.addEventListener("candelario:checks-updated", (evento) => {
    const detalle = (evento as CustomEvent<{ key?: unknown; updates?: Record<string, unknown> }>).detail;
    const clave = claveCotizacion(detalle?.key);
    const actual = clave ? datos.get(clave) : undefined;
    if (!actual) return;
    const marcas = { ...actual.marcas };
    let cambio = false;
    for (const columna of COLUMNAS_COMERCIAL_FIJAS) {
      const valor = detalle?.updates?.[columna];
      if (typeof valor === "boolean" && marcas[columna] !== valor) {
        marcas[columna] = valor;
        cambio = true;
      }
    }
    if (!cambio) return;
    datos.set(clave, { marcas, en: actual.en });
    avisar();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") programar(Array.from(suscritas.keys()).filter(vencida));
  });
}

export function useEsAsesorias(): boolean {
  return useAreaCalendario() === "agendas-asesorias";
}

export function useComercialFijo(cotizacion: unknown, activo: boolean): MarcasComercialFijo | undefined {
  const clave = activo ? claveCotizacion(cotizacion) : "";
  useEffect(() => {
    if (!clave) return;
    iniciar();
    suscritas.set(clave, (suscritas.get(clave) ?? 0) + 1);
    if (vencida(clave)) programar([clave]);
    return () => {
      const resto = (suscritas.get(clave) ?? 1) - 1;
      if (resto > 0) suscritas.set(clave, resto);
      else suscritas.delete(clave);
    };
  }, [clave]);
  return useSyncExternalStore(
    suscribir,
    () => (clave ? datos.get(clave)?.marcas : undefined),
    () => undefined
  );
}
