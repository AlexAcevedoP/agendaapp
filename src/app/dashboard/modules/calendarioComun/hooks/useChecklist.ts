"use client";

import { useSyncExternalStore } from "react";
import { BASE_POR_GRUPO, type GrupoChecklist, type ItemChecklist } from "@/lib/checklist";

export interface EstadoChecklist {
  items: ItemChecklist[];
  cargado: boolean;
  error: string | null;
}

export const URL_CHECKLIST = "/api/candelario/checklist";

const INICIAL: EstadoChecklist = { items: [], cargado: false, error: null };
const SIN_ITEMS: ItemChecklist[] = [];
const REFRESCO_MINIMO_MS = 60_000;
const ESPERA_TRAS_ERROR_MS = 10_000;

const CANAL: Record<GrupoChecklist, string> = {
  checklist: "candelario-checklist",
  comercial: "candelario-checklist-comercial",
};

const EVENTO_ABRIR: Record<GrupoChecklist, string> = {
  checklist: "checklist:gestionar",
  comercial: "checklist:gestionar-comercial",
};

const ERROR_CARGA: Record<GrupoChecklist, string> = {
  checklist: "No se pudo cargar la checklist",
  comercial: "No se pudieron cargar los ítems de Comercial",
};

export function urlChecklist(grupo: GrupoChecklist, ruta = "", gestion = false): string {
  const params = new URLSearchParams({ grupo });
  if (gestion) params.set("gestion", "1");
  return `${URL_CHECKLIST}${ruta}?${params.toString()}`;
}

function crearAlmacen(grupo: GrupoChecklist) {
  let estado = INICIAL;
  const oyentes = new Set<() => void>();
  let pedido: Promise<void> | null = null;
  let ultimoPedido = 0;
  let canal: BroadcastChannel | null = null;
  let iniciado = false;

  const publicar = (nuevo: EstadoChecklist) => {
    estado = nuevo;
    oyentes.forEach((oyente) => oyente());
  };

  const pedir = (): Promise<void> => {
    pedido = (async () => {
      try {
        const res = await fetch(urlChecklist(grupo), { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || ERROR_CARGA[grupo]);
        publicar({ items: Array.isArray(json.items) ? json.items : [], cargado: true, error: null });
      } catch (err: any) {
        publicar({ ...estado, error: err?.message || ERROR_CARGA[grupo] });
      } finally {
        ultimoPedido = Date.now();
        pedido = null;
      }
    })();
    return pedido;
  };

  const recargar = async (): Promise<void> => {
    if (pedido) await pedido;
    await pedir();
  };

  const avisarEditada = async (): Promise<void> => {
    await recargar();
    canal?.postMessage(grupo);
  };

  const iniciar = () => {
    if (iniciado || typeof window === "undefined") return;
    iniciado = true;
    if ("BroadcastChannel" in window) {
      canal = new BroadcastChannel(CANAL[grupo]);
      canal.onmessage = () => {
        void recargar();
      };
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !pedido && Date.now() - ultimoPedido > REFRESCO_MINIMO_MS) {
        void pedir();
      }
    });
  };

  const suscribir = (oyente: () => void) => {
    oyentes.add(oyente);
    iniciar();
    const espera = estado.error ? ESPERA_TRAS_ERROR_MS : 0;
    if (!estado.cargado && !pedido && Date.now() - ultimoPedido >= espera) void pedir();
    return () => {
      oyentes.delete(oyente);
    };
  };

  return { suscribir, leer: () => estado, recargar, avisarEditada };
}

const ALMACENES: Record<GrupoChecklist, ReturnType<typeof crearAlmacen>> = {
  checklist: crearAlmacen("checklist"),
  comercial: crearAlmacen("comercial"),
};

export function recargarChecklist(grupo: GrupoChecklist = "checklist"): Promise<void> {
  return ALMACENES[grupo].recargar();
}

export function avisarChecklistEditada(grupo: GrupoChecklist = "checklist"): Promise<void> {
  return ALMACENES[grupo].avisarEditada();
}

export function abrirGestionChecklist(grupo: GrupoChecklist = "checklist") {
  window.dispatchEvent(new Event(EVENTO_ABRIR[grupo]));
}

export function abrirGestionComercial() {
  abrirGestionChecklist("comercial");
}

export function alAbrirGestionChecklist(grupo: GrupoChecklist, callback: () => void): () => void {
  window.addEventListener(EVENTO_ABRIR[grupo], callback);
  return () => window.removeEventListener(EVENTO_ABRIR[grupo], callback);
}

export function useChecklist(grupo: GrupoChecklist = "checklist"): EstadoChecklist {
  const almacen = ALMACENES[grupo];
  return useSyncExternalStore(almacen.suscribir, almacen.leer, () => INICIAL);
}

export function useItemsChecklist(grupo: GrupoChecklist = "checklist"): ItemChecklist[] {
  const { items, cargado, error } = useChecklist(grupo);
  if (cargado) return items;
  return error ? BASE_POR_GRUPO[grupo] : SIN_ITEMS;
}

export function useItemsComercial(): ItemChecklist[] {
  return useItemsChecklist("comercial");
}
