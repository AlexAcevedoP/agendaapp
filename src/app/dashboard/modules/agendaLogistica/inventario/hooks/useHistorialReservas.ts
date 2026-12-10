"use client";

import { useCallback, useEffect, useState } from "react";
import type { EventoReserva } from "../types/historial";

export interface FiltroHistorial {
  cotizacionId?: string | null;
  desde?: string | null;
  hasta?: string | null;
  limit?: number;
}

export function useHistorialReservas(filtro: FiltroHistorial) {
  const { cotizacionId, desde, hasta, limit } = filtro;

  const [eventos, setEventos] = useState<EventoReserva[]>([]);
  const [total, setTotal] = useState(0);
  const [truncado, setTruncado] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (cotizacionId) {
        params.set("cotizacionId", cotizacionId);
      } else {
        if (desde) params.set("desde", desde);
        if (hasta) params.set("hasta", hasta);
      }
      if (limit) params.set("limit", String(limit));

      const response = await fetch(`/api/inventario/reservas/historial?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cargar el historial.");

      setEventos(Array.isArray(data.eventos) ? data.eventos : []);
      setTotal(typeof data.count === "number" ? data.count : 0);
      setTruncado(!!data.truncado);
      setError(null);
    } catch (err: any) {
      console.error("[Inventario/Historial] Error al cargar:", err);
      setError(err?.message || "No se pudo cargar el historial. Revisa tu conexión.");
    } finally {
      setLoading(false);
    }
  }, [cotizacionId, desde, hasta, limit]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return { eventos, total, truncado, loading, error, refrescar: cargar };
}
