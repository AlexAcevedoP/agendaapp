"use client";

import { useMemo, useSyncExternalStore } from "react";
import { ETIQUETAS_FIJAS, type TagServicio } from "@/lib/tags-servicio";

interface EstadoTags {
  tags: TagServicio[];
  cargado: boolean;
  error: string | null;
}

const INICIAL: EstadoTags = { tags: [], cargado: false, error: null };
const EVENTO_CAMBIO = "tags-servicio:cambiaron";
const REFRESCO_MINIMO_MS = 60_000;

let estado = INICIAL;
const oyentes = new Set<() => void>();
let pedido: Promise<void> | null = null;
let ultimoPedido = 0;
let canal: BroadcastChannel | null = null;
let iniciado = false;

const firma = (tags: TagServicio[]) => tags.map((t) => `${t.value}\u0000${t.label}`).sort().join("\u0001");

function publicar(nuevo: EstadoTags) {
  estado = nuevo;
  oyentes.forEach((oyente) => oyente());
}

function pedir(): Promise<void> {
  pedido = (async () => {
    try {
      const res = await fetch("/api/tags-servicio", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No se pudieron cargar los tags");
      const tags: TagServicio[] = Array.isArray(json.tags) ? json.tags : [];
      const cambioLista = estado.cargado && firma(estado.tags) !== firma(tags);
      publicar({ tags, cargado: true, error: null });
      if (cambioLista) window.dispatchEvent(new Event(EVENTO_CAMBIO));
    } catch (err: any) {
      publicar({ ...estado, error: err?.message || "No se pudieron cargar los tags" });
    } finally {
      ultimoPedido = Date.now();
      pedido = null;
    }
  })();
  return pedido;
}

export async function recargarTagsServicio(): Promise<void> {
  if (pedido) await pedido;
  await pedir();
}

export async function avisarTagsEditados(): Promise<void> {
  await recargarTagsServicio();
  canal?.postMessage("editados");
}

function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  if ("BroadcastChannel" in window) {
    canal = new BroadcastChannel("tags-servicio");
    canal.onmessage = () => void recargarTagsServicio();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !pedido && Date.now() - ultimoPedido > REFRESCO_MINIMO_MS) {
      void pedir();
    }
  });
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  iniciar();
  if (!estado.cargado && !pedido) void pedir();
  return () => {
    oyentes.delete(oyente);
  };
}

export function useTagsServicio(): EstadoTags {
  return useSyncExternalStore(suscribir, () => estado, () => INICIAL);
}

export function alCambiarTagsServicio(callback: () => void): () => void {
  window.addEventListener(EVENTO_CAMBIO, callback);
  return () => window.removeEventListener(EVENTO_CAMBIO, callback);
}

export function useOpcionesFiltroTags(): { opciones: string[]; cargado: boolean } {
  const { tags, cargado } = useTagsServicio();
  const opciones = useMemo(
    () =>
      [...ETIQUETAS_FIJAS, ...tags.filter((t) => t.editable).map((t) => t.label)].sort((a, b) =>
        a.localeCompare(b, "es", { sensitivity: "base", numeric: true })
      ),
    [tags]
  );
  return { opciones, cargado };
}
