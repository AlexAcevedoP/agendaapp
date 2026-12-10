"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPanel } from "@/lib/fetch-panel";
import type { EquipoDeParada } from "@/lib/rutas-equipos";
import type { FichosCotizacion } from "../../inventario/types/fichos";

export function useEquiposRuta(rutaId: number, firmaParadas: string) {
  const [equipos, setEquipos] = useState<Record<string, EquipoDeParada[]> | null>(null);
  const [fichos, setFichos] = useState<Record<string, FichosCotizacion> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const enVueloRef = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    enVueloRef.current?.abort();
    const control = new AbortController();
    enVueloRef.current = control;

    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel(`/api/rutas/${rutaId}/equipos`, { signal: control.signal });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No fue posible cargar el equipo de la ruta");
      setEquipos(json.equipos ?? null);
      setFichos(json.fichos ?? null);
      if (json.equipos == null) {
        setError("No se pudo consultar el inventario. El equipo de esta ruta no está disponible ahora.");
      } else if (json.fichos == null) {
        setError("No se pudieron cargar los fichos de esta ruta. El equipo sí está al día.");
      }
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "Error al cargar el equipo de la ruta");
      setEquipos(null);
      setFichos(null);
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, [rutaId, firmaParadas]);

  useEffect(() => {
    cargar();
    return () => enVueloRef.current?.abort();
  }, [cargar]);

  return { equipos, fichos, loading, error, recargar: cargar };
}

const LOTE_EQUIPOS = 400;

export function useEquiposDeServicios(cots: string[]) {
  const [equipos, setEquipos] = useState<Record<string, EquipoDeParada[]> | null>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claveLista, setClaveLista] = useState<string | null>(null);
  const clave = [...new Set(cots)].sort().join("|");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!clave) {
      setEquipos({});
      setLoading(false);
      setError(null);
      setClaveLista("");
      return;
    }
    let ignorar = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const todos = clave.split("|");
        const lotes: string[][] = [];
        for (let i = 0; i < todos.length; i += LOTE_EQUIPOS) lotes.push(todos.slice(i, i + LOTE_EQUIPOS));
        const respuestas = await Promise.all(
          lotes.map(async (lote) => {
            const res = await fetchPanel("/api/rutas/equipos", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ cots: lote }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json?.error || "No fue posible cargar el equipo de los servicios");
            return (json.equipos ?? null) as Record<string, EquipoDeParada[]> | null;
          })
        );
        if (ignorar) return;
        if (respuestas.some((r) => r === null)) {
          setEquipos(null);
          setError("No se pudo consultar el inventario");
        } else {
          setEquipos(Object.assign({}, ...respuestas));
        }
        setClaveLista(clave);
      } catch (e: any) {
        if (ignorar) return;
        setEquipos(null);
        setError(e?.message || "Error al cargar el equipo de los servicios");
        setClaveLista(clave);
      } finally {
        if (!ignorar) setLoading(false);
      }
    })();
    return () => {
      ignorar = true;
    };
  }, [clave, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  return { equipos, loading, error, listo: claveLista === clave, recargar };
}
