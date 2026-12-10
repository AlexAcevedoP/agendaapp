"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { fetchPanel } from "@/lib/fetch-panel";

export const MODULO_PQRS_MENU = "Quejas y sugerencias";
const RUTA = "/api/pqrs/pendientes";
const INTERVALO_REFRESCO_MS = 120000;

// La bandeja lo emite cada vez que recarga, para que el número del menú
// baje en el mismo momento en que alguien resuelve o archiva un envío.
export const EVENTO_PENDIENTES_PQRS = "pqrs:pendientes";

export function avisarPendientesPqrs(pendientes: number) {
  window.dispatchEvent(new CustomEvent(EVENTO_PENDIENTES_PQRS, { detail: pendientes }));
}

/**
 * Envíos de Quejas y sugerencias sin cierre (nuevo o en revisión).
 * A diferencia de Informes Aprobados, no se "marcan como vistos": el número
 * sigue en el menú hasta que cada envío queda Resuelto o Archivado
 * (cerrado sin solución), porque no a todos se les puede dar solución.
 */
export function useAvisosPqrs(): number {
  const { loading, hasModuleAccess } = usePermissions();
  const habilitado = !loading && hasModuleAccess("quejas-sugerencias");
  const [pendientes, setPendientes] = useState(0);
  const pedido = useRef(0);

  const contar = useCallback(async () => {
    const n = ++pedido.current;
    try {
      const res = await fetchPanel(RUTA);
      if (!res.ok) return;
      const data: { pendientes?: number } = await res.json();
      if (n === pedido.current) setPendientes(Number(data.pendientes) || 0);
    } catch {}
  }, []);

  useEffect(() => {
    if (!habilitado) return;
    contar();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") contar();
    }, INTERVALO_REFRESCO_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") contar();
    };
    const alCambiarBandeja = (e: Event) => {
      const valor = Number((e as CustomEvent).detail);
      if (!Number.isFinite(valor)) return;
      pedido.current++;
      setPendientes(valor);
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener(EVENTO_PENDIENTES_PQRS, alCambiarBandeja);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener(EVENTO_PENDIENTES_PQRS, alCambiarBandeja);
    };
  }, [habilitado, contar]);

  return habilitado ? pendientes : 0;
}
