"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { fetchPanel } from "@/lib/fetch-panel";
import type { NuevosInformesAprobados } from "@/lib/informes-aprobados/tipos";

export type AvisosMenu = Record<string, number>;

const MODULO_INFORMES_APROBADOS = "Informes Aprobados";
const RUTA_NUEVOS = "/api/informes-aprobados/nuevos";
const INTERVALO_REFRESCO_MS = 120000;

export function useAvisosMenu(activeModule: string): AvisosMenu {
  const { loading, hasModuleAccess } = usePermissions();
  const habilitado = !loading && hasModuleAccess("informes-aprobados");
  const enElModulo = activeModule === MODULO_INFORMES_APROBADOS;
  const [nuevos, setNuevos] = useState(0);
  const pedido = useRef(0);
  const marcando = useRef<Promise<unknown>>(Promise.resolve());

  const marcarVistos = useCallback(() => {
    pedido.current++;
    setNuevos(0);
    marcando.current = fetchPanel(RUTA_NUEVOS, { method: "POST" }).catch(() => undefined);
  }, []);

  const contar = useCallback(async () => {
    const n = ++pedido.current;
    try {
      await marcando.current;
      const res = await fetchPanel(RUTA_NUEVOS);
      if (!res.ok) return;
      const data: NuevosInformesAprobados = await res.json();
      if (n !== pedido.current) return;
      if (data.vistoEn) setNuevos(Number(data.nuevos) || 0);
      else marcarVistos();
    } catch {}
  }, [marcarVistos]);

  useEffect(() => {
    if (!habilitado) return;
    if (enElModulo) {
      marcarVistos();
      return;
    }
    contar();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") contar();
    }, INTERVALO_REFRESCO_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") contar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [habilitado, enElModulo, contar, marcarVistos]);

  return useMemo(() => {
    const avisos: AvisosMenu = {};
    if (habilitado && !enElModulo && nuevos > 0) avisos[MODULO_INFORMES_APROBADOS] = nuevos;
    return avisos;
  }, [habilitado, enElModulo, nuevos]);
}
