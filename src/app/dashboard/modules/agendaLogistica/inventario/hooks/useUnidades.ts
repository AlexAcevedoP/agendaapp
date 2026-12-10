"use client";

import { useEffect, useMemo, useState } from "react";
import { subscribeUnidades } from "../services/unidadesService";
import type { UnidadEquipo } from "../types/unidades";

export interface UnidadesStats {
  total: number;
  activas: number;
  fantasmas: number;
  dadasDeBaja: number;
  requierenRevision: number;
}

export function useUnidades() {
  const [unidades, setUnidades] = useState<UnidadEquipo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeUnidades(
      (data) => {
        setUnidades(data);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error("[Inventario/Unidades] Error en suscripción:", err);
        setError("No se pudieron cargar las unidades. Revisa tu conexión.");
        setLoading(false);
      }
    );
    return unsubscribe;
  }, []);

  const grupos = useMemo(() => {
    const set = new Set<string>();
    for (const u of unidades) if (u.grupo) set.add(u.grupo);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  }, [unidades]);

  const stats = useMemo<UnidadesStats>(() => {
    let activas = 0;
    let fantasmas = 0;
    let dadasDeBaja = 0;
    let requierenRevision = 0;
    for (const u of unidades) {
      if (u.estado === "activo") activas++;
      else if (u.estado === "fantasma") fantasmas++;
      else if (u.estado === "dado_de_baja") dadasDeBaja++;
      if (u.requiereRevision) requierenRevision++;
    }
    return { total: unidades.length, activas, fantasmas, dadasDeBaja, requierenRevision };
  }, [unidades]);

  return { unidades, grupos, stats, loading, error };
}
