"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { fetchPanel } from "@/lib/fetch-panel";
import { getModuleIdFromName } from "@/types/permissions";
import { claveCotizacion } from "./cambios";
import { MAX_COTIZACIONES_VISTAS, esAreaAviso, type AreaAviso, type RespuestaVistas, type VistasCotizacion } from "./tipos";

const RUTA = "/api/avisos-confirmacion/vistas";

const datos = new Map<string, VistasCotizacion | null>();
const suscritas = new Map<string, number>();
const oyentes = new Set<() => void>();
const porPedir = new Set<string>();
const enviados = new Set<string>();
let temporizador: ReturnType<typeof setTimeout> | null = null;

function avisar() {
  for (const oyente of oyentes) oyente();
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

async function pedir(claves: string[]) {
  for (let i = 0; i < claves.length; i += MAX_COTIZACIONES_VISTAS) {
    const lote = claves.slice(i, i + MAX_COTIZACIONES_VISTAS);
    try {
      const res = await fetchPanel(`${RUTA}?c=${encodeURIComponent(lote.join(","))}`, { cache: "no-store" });
      if (!res.ok) continue;
      const json = (await res.json()) as RespuestaVistas;
      const vistas = json && typeof json.vistas === "object" && json.vistas ? json.vistas : {};
      for (const clave of lote) datos.set(clave, vistas[clave] ?? null);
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

export function refrescarVistas(cotizaciones?: unknown[]) {
  const claves = cotizaciones ? cotizaciones.map(claveCotizacion).filter(Boolean) : Array.from(suscritas.keys());
  programar(claves);
}

export function useVistasCotizacion(cotizacion: unknown): VistasCotizacion | null | undefined {
  const clave = claveCotizacion(cotizacion);
  useEffect(() => {
    if (!clave) return;
    suscritas.set(clave, (suscritas.get(clave) ?? 0) + 1);
    if (!datos.has(clave)) programar([clave]);
    return () => {
      const resto = (suscritas.get(clave) ?? 1) - 1;
      if (resto > 0) suscritas.set(clave, resto);
      else suscritas.delete(clave);
    };
  }, [clave]);
  return useSyncExternalStore(
    suscribir,
    () => (clave ? datos.get(clave) : null),
    () => undefined
  );
}

export function useAreaCalendario(): AreaAviso | null {
  const modulo = useSearchParams()?.get("module") ?? "";
  const id = modulo ? getModuleIdFromName(modulo) : null;
  return esAreaAviso(id) ? id : null;
}

export function useRegistrarVistaCalendario(cotizacion: unknown, activo: boolean) {
  const area = useAreaCalendario();
  const vista = useVistasCotizacion(activo ? cotizacion : null);
  const yaVista = !!(vista && area && vista.areas[area]);
  const avisoId = vista?.avisoId ?? null;
  useEffect(() => {
    if (!activo || !area || !avisoId || yaVista) return;
    const clave = `${avisoId}:${area}`;
    if (enviados.has(clave)) return;
    enviados.add(clave);
    fetchPanel(`/api/avisos-confirmacion/${avisoId}/abrir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ area, origen: "calendario" }),
    })
      .then((res) => {
        if (res.ok) refrescarVistas([cotizacion]);
        else if (res.status >= 500) enviados.delete(clave);
      })
      .catch(() => enviados.delete(clave));
  }, [activo, area, avisoId, yaVista, cotizacion]);
}
