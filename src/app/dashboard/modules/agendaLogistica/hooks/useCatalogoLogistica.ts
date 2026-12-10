"use client";

import { useSyncExternalStore } from "react";
import {
  indexarTagsLogistica,
  normalizarTagLogistica,
  type TagLogistica,
  type UsoTagLogistica,
} from "@/lib/logistica-tags";

export interface CatalogoLogistica {
  tags: TagLogistica[];
  indice: Map<string, TagLogistica>;
  cargado: boolean;
  error: string | null;
}

export const URL_CATALOGO_LOGISTICA = "/api/candelario/logistica-tags/catalogo";

const INICIAL: CatalogoLogistica = { tags: [], indice: new Map(), cargado: false, error: null };
const EVENTO_ENTRADAS = "logistica-tags:entradas-cambiaron";
const EVENTO_ABRIR = "logistica-tags:gestionar";
const REFRESCO_MINIMO_MS = 60_000;
const ESPERA_TRAS_ERROR_MS = 10_000;

let estado = INICIAL;
const oyentes = new Set<() => void>();
let pedido: Promise<void> | null = null;
let ultimoPedido = 0;
let canal: BroadcastChannel | null = null;
let iniciado = false;

function publicar(nuevo: CatalogoLogistica) {
  estado = nuevo;
  oyentes.forEach((oyente) => oyente());
}

function pedir(): Promise<void> {
  pedido = (async () => {
    try {
      const res = await fetch(URL_CATALOGO_LOGISTICA, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No se pudieron cargar los tags de logística");
      const tags: TagLogistica[] = Array.isArray(json.tags) ? json.tags : [];
      publicar({ tags, indice: indexarTagsLogistica(tags), cargado: true, error: null });
    } catch (err: any) {
      publicar({ ...estado, error: err?.message || "No se pudieron cargar los tags de logística" });
    } finally {
      ultimoPedido = Date.now();
      pedido = null;
    }
  })();
  return pedido;
}

export async function recargarCatalogoLogistica(): Promise<void> {
  if (pedido) await pedido;
  await pedir();
}

export async function avisarCatalogoLogisticaEditado({ entradasCambiaron = false } = {}): Promise<void> {
  await recargarCatalogoLogistica();
  if (entradasCambiaron) window.dispatchEvent(new Event(EVENTO_ENTRADAS));
  canal?.postMessage(entradasCambiaron ? "entradas" : "catalogo");
}

export function alCambiarEntradasLogistica(callback: () => void): () => void {
  window.addEventListener(EVENTO_ENTRADAS, callback);
  return () => window.removeEventListener(EVENTO_ENTRADAS, callback);
}

export function abrirGestionTagsLogistica(uso?: UsoTagLogistica) {
  window.dispatchEvent(new CustomEvent(EVENTO_ABRIR, { detail: { uso } }));
}

export function alAbrirGestionTagsLogistica(callback: (uso?: UsoTagLogistica) => void): () => void {
  const oyente = (ev: Event) => callback((ev as CustomEvent<{ uso?: UsoTagLogistica }>).detail?.uso);
  window.addEventListener(EVENTO_ABRIR, oyente);
  return () => window.removeEventListener(EVENTO_ABRIR, oyente);
}

function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  if ("BroadcastChannel" in window) {
    canal = new BroadcastChannel("logistica-tags-catalogo");
    canal.onmessage = (ev) => {
      void recargarCatalogoLogistica();
      if (ev.data === "entradas") window.dispatchEvent(new Event(EVENTO_ENTRADAS));
    };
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
  const espera = estado.error ? ESPERA_TRAS_ERROR_MS : 0;
  if (!estado.cargado && !pedido && Date.now() - ultimoPedido >= espera) void pedir();
  return () => {
    oyentes.delete(oyente);
  };
}

export function useCatalogoLogistica(): CatalogoLogistica {
  return useSyncExternalStore(suscribir, () => estado, () => INICIAL);
}

export function buscarTagLogistica(
  catalogo: CatalogoLogistica,
  token: string | null | undefined
): TagLogistica | undefined {
  return token ? catalogo.indice.get(normalizarTagLogistica(token)) : undefined;
}

export function nombreTagLogistica(catalogo: CatalogoLogistica, token: string): string {
  return buscarTagLogistica(catalogo, token)?.nombre ?? token;
}
