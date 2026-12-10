"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { TarifaAplicable, TarifaConductor } from "@/lib/rutas-tarifas";
import { hoyISO } from "../types";

export type { TarifaConductor };

export interface DatosTarifa {
  conductor_contact_id: string;
  valor_hora: number;
  vigente_desde: string;
  nota: string | null;
}

/**
 * El valor hora de todos los conductores, con su historial. Lo usan la pestaña
 * Valor hora y el detalle de cada ruta (para el sugerido).
 */
export function useTarifas(activo = true) {
  const [tarifas, setTarifas] = useState<TarifaConductor[]>([]);
  const [hoy, setHoy] = useState(() => hoyISO());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cargado, setCargado] = useState(false);
  const enVuelo = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    enVuelo.current?.abort();
    const control = new AbortController();
    enVuelo.current = control;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel("/api/rutas/tarifas", { signal: control.signal });
      const json = await jsonOError<{ tarifas: TarifaConductor[]; hoy?: string }>(
        res,
        "No se pudo cargar el valor hora de los conductores"
      );
      setTarifas(Array.isArray(json.tarifas) ? json.tarifas : []);
      if (json.hoy) setHoy(json.hoy);
      setCargado(true);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudo cargar el valor hora de los conductores");
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activo) cargar();
    return () => enVuelo.current?.abort();
  }, [activo, cargar]);

  const vigentes = useMemo(() => {
    const mapa = new Map<string, TarifaAplicable[]>();
    for (const t of tarifas) {
      if (t.anulada_at) continue;
      const lista = mapa.get(t.conductor_contact_id) ?? [];
      lista.push(t);
      mapa.set(t.conductor_contact_id, lista);
    }
    return mapa;
  }, [tarifas]);

  const fijar = useCallback(
    async (datos: DatosTarifa): Promise<TarifaConductor> => {
      const res = await fetchPanel("/api/rutas/tarifas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos),
      });
      const json = await jsonOError<{ tarifa: TarifaConductor }>(res, "No se pudo guardar el valor hora");
      await cargar();
      return json.tarifa;
    },
    [cargar]
  );

  const eliminar = useCallback(
    async (id: number) => {
      const res = await fetchPanel(`/api/rutas/tarifas/${id}`, { method: "DELETE" });
      await jsonOError(res, "No se pudo eliminar el valor hora");
      await cargar();
    },
    [cargar]
  );

  return { tarifas, vigentes, hoy, loading, cargado, error, recargar: cargar, fijar, eliminar };
}
