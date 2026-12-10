"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReservaEquipo } from "../types/reservas";
import { ESTADOS_BLOQUEANTES } from "../types/reservas";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";

export interface DiaReservas {
  diaKey: string;
  reservas: ReservaEquipo[];
  cotizaciones: number;
  comprometidos: number;
  tentativos: number;
  fuera: number;
  sinAsignar: number;
  sobrecupos: { tipo: TipoActivo; comprometidas: number; activas: number; exceso: number }[];
}

export function useReservasRango(dias: string[], unidades: UnidadEquipo[]) {
  const [reservas, setReservas] = useState<ReservaEquipo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clave = dias.join(",");

  const cargar = useCallback(async () => {
    if (!clave) {
      setReservas([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/inventario/reservas?dias=${encodeURIComponent(clave)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar las reservas.");
      setReservas(Array.isArray(data.reservas) ? data.reservas : []);
      setError(null);
    } catch (err: any) {
      console.error("[Inventario/Calendario] Error al cargar:", err);
      setError(err?.message || "No se pudieron cargar las reservas. Revisa tu conexión.");
    } finally {
      setLoading(false);
    }
  }, [clave]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const activasPorTipo = useMemo(() => {
    const conteo: Record<string, number> = {};
    for (const u of unidades) {
      if (u.estado !== "activo") continue;
      conteo[u.tipoActivo] = (conteo[u.tipoActivo] || 0) + 1;
    }
    return conteo;
  }, [unidades]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, DiaReservas>();
    for (const diaKey of clave ? clave.split(",") : []) {
      mapa.set(diaKey, {
        diaKey,
        reservas: [],
        cotizaciones: 0,
        comprometidos: 0,
        tentativos: 0,
        fuera: 0,
        sinAsignar: 0,
        sobrecupos: [],
      });
    }

    for (const r of reservas) {
      if (r.estado === "cancelada" || r.estado === "devuelta") continue;
      for (const diaKey of r.diaKeys) {
        const dia = mapa.get(diaKey);
        if (!dia) continue;
        dia.reservas.push(r);
        if (ESTADOS_BLOQUEANTES.includes(r.estado)) {
          dia.comprometidos += r.cantidad;
          if (r.unidadIds.length < r.cantidad) dia.sinAsignar++;
        } else {
          dia.tentativos += r.cantidad;
        }
        if (r.estado === "entregada") dia.fuera += r.cantidad;
      }
    }

    for (const dia of mapa.values()) {
      dia.cotizaciones = new Set(dia.reservas.map((r) => r.cotizacionId)).size;

      const comprometidasPorTipo: Record<string, number> = {};
      for (const r of dia.reservas) {
        if (!ESTADOS_BLOQUEANTES.includes(r.estado)) continue;
        comprometidasPorTipo[r.tipoActivo] = (comprometidasPorTipo[r.tipoActivo] || 0) + r.cantidad;
      }
      dia.sobrecupos = Object.entries(comprometidasPorTipo)
        .map(([tipo, comprometidas]) => ({
          tipo: tipo as TipoActivo,
          comprometidas,
          activas: activasPorTipo[tipo] || 0,
          exceso: comprometidas - (activasPorTipo[tipo] || 0),
        }))
        .filter((s) => s.exceso > 0);
    }

    return mapa;
  }, [reservas, clave, activasPorTipo]);

  return { reservas, porDia, loading, error, refrescar: cargar };
}
