"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "@/lib/firebase";
import { listarNovedades } from "../services/fichasService";
import type { NovedadEquipo } from "../types/novedades";

const INTERVALO_REFRESCO_MS = 30000;

export function useNovedades() {
  const [user, cargandoSesion] = useAuthState(auth);
  const [novedades, setNovedades] = useState<NovedadEquipo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setNovedades(await listarNovedades());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las novedades.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (cargandoSesion || !user) return;
    recargar();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") recargar();
    }, INTERVALO_REFRESCO_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible") recargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [cargandoSesion, user, recargar]);

  const pendientesPorUnidad = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const n of novedades) {
      if (n.estado === "por_resolver") mapa.set(n.unidadId, (mapa.get(n.unidadId) ?? 0) + 1);
    }
    return mapa;
  }, [novedades]);

  const pendientes = useMemo(() => novedades.filter((n) => n.estado === "por_resolver").length, [novedades]);

  return { novedades, pendientes, pendientesPorUnidad, loading, error, recargar };
}
