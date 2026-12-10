"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReservaEquipo } from "../types/reservas";
import { ESTADOS_BLOQUEANTES, ESTADOS_CERRADOS } from "../types/reservas";
import { diaKeyHoy, ultimoDiaKey } from "../utils/fechasReserva";

const INTERVALO_REFRESCO_MS = 30000;

export interface ReservasDiaStats {
  eventos: number;
  comprometidos: number;
  tentativos: number;
  sinAsignar: number;
}

async function traerReservas(query: string): Promise<ReservaEquipo[]> {
  const response = await fetch(`/api/inventario/reservas?${query}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "No se pudieron cargar las reservas.");
  return Array.isArray(data.reservas) ? data.reservas : [];
}

export function useReservas(dia: string) {
  const [reservas, setReservas] = useState<ReservaEquipo[]>([]);
  const [entregadas, setEntregadas] = useState<ReservaEquipo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null);

  const primeraCarga = useRef(true);

  const cargar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setLoading(true);
      try {
        const [delDia, fuera] = await Promise.all([
          traerReservas(`dia=${encodeURIComponent(dia)}`),
          traerReservas("estado=entregada"),
        ]);
        setReservas(delDia);
        setEntregadas(fuera);
        setError(null);
        setActualizadoEn(new Date());
      } catch (err: any) {
        console.error("[Inventario/Reservas] Error al cargar:", err);
        setError(err?.message || "No se pudieron cargar las reservas. Revisa tu conexión.");
      } finally {
        setLoading(false);
        primeraCarga.current = false;
      }
    },
    [dia]
  );

  useEffect(() => {
    primeraCarga.current = true;
    cargar();
  }, [cargar]);

  useEffect(() => {
    const intervalo = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      cargar(true);
    }, INTERVALO_REFRESCO_MS);

    const alVolver = () => {
      if (!document.hidden) cargar(true);
    };
    document.addEventListener("visibilitychange", alVolver);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [cargar]);

  const stats = useMemo<ReservasDiaStats>(() => {
    const cotizaciones = new Set<string>();
    let comprometidos = 0;
    let tentativos = 0;
    let sinAsignar = 0;

    for (const r of reservas) {
      if (ESTADOS_CERRADOS.includes(r.estado)) continue;
      cotizaciones.add(r.cotizacionId);
      if (ESTADOS_BLOQUEANTES.includes(r.estado)) {
        comprometidos += r.cantidad;
        if (r.unidadIds.length < r.cantidad) sinAsignar++;
      } else {
        tentativos += r.cantidad;
      }
    }

    return { eventos: cotizaciones.size, comprometidos, tentativos, sinAsignar };
  }, [reservas]);

  const vencidas = useMemo(() => {
    const hoy = diaKeyHoy();
    return entregadas.filter(
      (r) => (ultimoDiaKey(r.diaKeys) || r.diaKeyPrincipal || "") < hoy
    );
  }, [entregadas]);

  return {
    reservas,
    entregadas,
    vencidas,
    stats,
    loading,
    error,
    actualizadoEn,
    refrescar: () => cargar(true),
  };
}
