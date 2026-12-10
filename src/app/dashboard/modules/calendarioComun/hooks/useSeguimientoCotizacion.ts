"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { SeguimientoCotizacion } from "@/lib/seguimiento-cotizacion";

export function useSeguimientoCotizacion(cotizacion: string) {
  const [datos, setDatos] = useState<SeguimientoCotizacion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actualizado, setActualizado] = useState<number | null>(null);
  const enVuelo = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    enVuelo.current?.abort();
    if (!cotizacion) {
      setDatos(null);
      setError(null);
      setLoading(false);
      return;
    }
    const control = new AbortController();
    enVuelo.current = control;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel(`/api/candelario/ruta?cotizacion=${encodeURIComponent(cotizacion)}`, {
        signal: control.signal,
      });
      const json = await jsonOError<SeguimientoCotizacion>(res, "No se pudo cargar la ruta de esta cotización");
      setDatos(json);
      setActualizado(Date.now());
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudo cargar la ruta de esta cotización");
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, [cotizacion]);

  useEffect(() => {
    cargar();
    return () => enVuelo.current?.abort();
  }, [cargar]);

  return { datos, loading, error, actualizado, recargar: cargar };
}
