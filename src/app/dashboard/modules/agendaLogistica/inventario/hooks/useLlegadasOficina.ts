"use client";

import { useEffect, useState } from "react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { EquipoEnRuta, LlegadaOficina } from "@/lib/rutas";

export function claveCotizacion(cotizacionId: string): string {
  const limpio = cotizacionId.toUpperCase().replace(/\s+/g, "");
  return limpio.startsWith("COT-") ? limpio : `COT-${limpio}`;
}

export function useLlegadasOficina(cotizaciones: string[], version: unknown) {
  const [llegadas, setLlegadas] = useState<Record<string, LlegadaOficina>>({});
  const [enRuta, setEnRuta] = useState<Record<string, EquipoEnRuta>>({});
  const [error, setError] = useState<string | null>(null);
  const clave = Array.from(new Set(cotizaciones.map(claveCotizacion))).sort().join("|");

  useEffect(() => {
    if (!clave) {
      setLlegadas({});
      setEnRuta({});
      setError(null);
      return;
    }
    const control = new AbortController();
    (async () => {
      try {
        const res = await fetchPanel("/api/rutas/llegadas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cots: clave.split("|") }),
          signal: control.signal,
        });
        const json = await jsonOError<{
          llegadas: Record<string, LlegadaOficina>;
          enRuta?: Record<string, EquipoEnRuta>;
        }>(
          res,
          "No se pudo saber qué equipo ya llegó a la oficina"
        );
        setLlegadas(json.llegadas ?? {});
        setEnRuta(json.enRuta ?? {});
        setError(null);
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        setError(e?.message || "No se pudo saber qué equipo ya llegó a la oficina");
      }
    })();
    return () => control.abort();
  }, [clave, version]);

  return { llegadas, enRuta, error };
}
