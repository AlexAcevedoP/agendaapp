"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { CoeficientesCotizacion } from "@/lib/coeficientes-cotizacion";

const ERROR_POR_DEFECTO = "No se pudieron sumar los coeficientes de esta cotización";

interface Estado {
  cotizacion: string;
  datos: CoeficientesCotizacion | null;
  loading: boolean;
  error: string | null;
}

const VACIO: Estado = { cotizacion: "", datos: null, loading: false, error: null };

export function useCoeficientesCotizacion(cotizacion: string) {
  const [estado, setEstado] = useState<Estado>(VACIO);
  const enVuelo = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    enVuelo.current?.abort();
    if (!cotizacion) {
      setEstado(VACIO);
      return;
    }
    const control = new AbortController();
    enVuelo.current = control;
    setEstado((previo) => ({
      cotizacion,
      datos: previo.cotizacion === cotizacion ? previo.datos : null,
      loading: true,
      error: null,
    }));
    try {
      const res = await fetchPanel(`/api/candelario/coeficientes?cotizacion=${encodeURIComponent(cotizacion)}`, {
        signal: control.signal,
      });
      const datos = await jsonOError<CoeficientesCotizacion>(res, ERROR_POR_DEFECTO);
      if (!control.signal.aborted) setEstado({ cotizacion, datos, loading: false, error: null });
    } catch (e: any) {
      if (e?.name === "AbortError" || control.signal.aborted) return;
      setEstado((previo) => ({ ...previo, cotizacion, loading: false, error: e?.message || ERROR_POR_DEFECTO }));
    }
  }, [cotizacion]);

  useEffect(() => {
    cargar();
    return () => enVuelo.current?.abort();
  }, [cargar]);

  const vigente = estado.cotizacion === cotizacion;
  return {
    datos: vigente ? estado.datos : null,
    loading: cotizacion ? !vigente || estado.loading : false,
    error: vigente ? estado.error : null,
    recargar: cargar,
  };
}
