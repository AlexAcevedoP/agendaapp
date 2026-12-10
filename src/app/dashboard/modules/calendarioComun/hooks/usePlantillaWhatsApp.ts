"use client";

import { useSyncExternalStore } from "react";
import { PLANTILLA_WHATSAPP_PREDETERMINADA } from "@/lib/plantilla-whatsapp";
import { PLANTILLA_ACTAS_PREDETERMINADA } from "@/lib/plantilla-whatsapp-actas";

export interface EstadoPlantillaWhatsApp {
  texto: string;
  predeterminada: boolean;
  actualizadoPor: string | null;
  actualizadoEn: string | null;
  cargada: boolean;
  error: string | null;
}

export interface AlmacenPlantillaWhatsApp {
  url: string;
  usePlantilla: () => EstadoPlantillaWhatsApp;
  publicar: (datos: Partial<EstadoPlantillaWhatsApp>) => void;
  recargar: () => Promise<void>;
  abrirGestion: () => void;
  alAbrirGestion: (callback: () => void) => () => void;
}

const REFRESCO_MINIMO_MS = 60_000;
const ESPERA_TRAS_ERROR_MS = 10_000;

function crearAlmacenPlantilla({
  url,
  nombreCanal,
  eventoAbrir,
  predeterminada,
}: {
  url: string;
  nombreCanal: string;
  eventoAbrir: string;
  predeterminada: string;
}): AlmacenPlantillaWhatsApp {
  const INICIAL: EstadoPlantillaWhatsApp = {
    texto: predeterminada,
    predeterminada: true,
    actualizadoPor: null,
    actualizadoEn: null,
    cargada: false,
    error: null,
  };

  let estado = INICIAL;
  const oyentes = new Set<() => void>();
  let pedido: Promise<void> | null = null;
  let ultimoPedido = 0;
  let canal: BroadcastChannel | null = null;
  let iniciado = false;

  function emitir(nuevo: EstadoPlantillaWhatsApp) {
    estado = nuevo;
    oyentes.forEach((oyente) => oyente());
  }

  function publicar(datos: Partial<EstadoPlantillaWhatsApp>) {
    emitir({ ...estado, ...datos, cargada: true, error: null });
    canal?.postMessage("plantilla");
  }

  function pedir(): Promise<void> {
    pedido = (async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || "No se pudo cargar la plantilla");
        emitir({
          texto: typeof json.texto === "string" ? json.texto : predeterminada,
          predeterminada: !!json.predeterminada,
          actualizadoPor: json.actualizadoPor ?? null,
          actualizadoEn: json.actualizadoEn ?? null,
          cargada: true,
          error: null,
        });
      } catch (err: any) {
        emitir({ ...estado, error: err?.message || "No se pudo cargar la plantilla" });
      } finally {
        ultimoPedido = Date.now();
        pedido = null;
      }
    })();
    return pedido;
  }

  async function recargar(): Promise<void> {
    if (pedido) await pedido;
    await pedir();
  }

  function iniciar() {
    if (iniciado || typeof window === "undefined") return;
    iniciado = true;
    if ("BroadcastChannel" in window) {
      canal = new BroadcastChannel(nombreCanal);
      canal.onmessage = () => {
        void recargar();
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
    if (!estado.cargada && !pedido && Date.now() - ultimoPedido >= espera) void pedir();
    return () => {
      oyentes.delete(oyente);
    };
  }

  function usePlantilla() {
    return useSyncExternalStore(suscribir, () => estado, () => INICIAL);
  }

  return {
    url,
    usePlantilla,
    publicar,
    recargar,
    abrirGestion: () => window.dispatchEvent(new Event(eventoAbrir)),
    alAbrirGestion: (callback) => {
      window.addEventListener(eventoAbrir, callback);
      return () => window.removeEventListener(eventoAbrir, callback);
    },
  };
}

export const almacenPlantillaAgenda = crearAlmacenPlantilla({
  url: "/api/candelario/plantilla-whatsapp",
  nombreCanal: "candelario-plantilla-whatsapp",
  eventoAbrir: "plantilla-whatsapp:gestionar",
  predeterminada: PLANTILLA_WHATSAPP_PREDETERMINADA,
});

export const almacenPlantillaActas = crearAlmacenPlantilla({
  url: "/api/relatorias/plantilla-whatsapp",
  nombreCanal: "relatorias-plantilla-whatsapp",
  eventoAbrir: "plantilla-whatsapp-actas:gestionar",
  predeterminada: PLANTILLA_ACTAS_PREDETERMINADA,
});

export const URL_PLANTILLA_WHATSAPP = almacenPlantillaAgenda.url;
export const publicarPlantillaWhatsApp = almacenPlantillaAgenda.publicar;
export const recargarPlantillaWhatsApp = almacenPlantillaAgenda.recargar;
export const abrirGestionPlantillaWhatsApp = almacenPlantillaAgenda.abrirGestion;
export const alAbrirGestionPlantillaWhatsApp = almacenPlantillaAgenda.alAbrirGestion;

export function usePlantillaWhatsApp(): EstadoPlantillaWhatsApp {
  return almacenPlantillaAgenda.usePlantilla();
}

export function usePlantillaWhatsAppActas(): EstadoPlantillaWhatsApp {
  return almacenPlantillaActas.usePlantilla();
}
