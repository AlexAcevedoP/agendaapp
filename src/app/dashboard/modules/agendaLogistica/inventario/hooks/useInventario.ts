"use client";

import { useEffect, useMemo, useState } from "react";
import { subscribeEquipos, subscribeMovimientos } from "../services/inventarioService";
import type { Equipo, Movimiento } from "../types";

export interface InventarioStats {
  equiposActivos: number;
  unidadesTotales: number;
  unidadesDisponibles: number;
  unidadesEnUso: number;
  equiposStockBajo: number;
}

export function useEquipos() {
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeEquipos(
      (data) => {
        setEquipos(data);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error("[Inventario] Error en suscripción de equipos:", err);
        setError("No se pudo cargar el inventario. Revisa tu conexión.");
        setLoading(false);
      }
    );
    return unsubscribe;
  }, []);

  const categorias = useMemo(() => {
    const set = new Set<string>();
    for (const e of equipos) {
      if (e.categoria) set.add(e.categoria);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [equipos]);

  const stats = useMemo<InventarioStats>(() => {
    const activos = equipos.filter((e) => e.estado === "activo");
    let unidadesTotales = 0;
    let unidadesDisponibles = 0;
    let equiposStockBajo = 0;
    for (const e of activos) {
      unidadesTotales += e.cantidadTotal;
      unidadesDisponibles += e.cantidadDisponible;
      if (e.stockMinimo > 0 && e.cantidadDisponible <= e.stockMinimo) {
        equiposStockBajo++;
      }
    }
    return {
      equiposActivos: activos.length,
      unidadesTotales,
      unidadesDisponibles,
      unidadesEnUso: unidadesTotales - unidadesDisponibles,
      equiposStockBajo,
    };
  }, [equipos]);

  return { equipos, categorias, stats, loading, error };
}

export function useMovimientos(max: number = 300) {
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeMovimientos(
      (data) => {
        setMovimientos(data);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error("[Inventario] Error en suscripción de movimientos:", err);
        setError("No se pudo cargar el historial de movimientos.");
        setLoading(false);
      },
      max
    );
    return unsubscribe;
  }, [max]);

  return { movimientos, loading, error };
}
