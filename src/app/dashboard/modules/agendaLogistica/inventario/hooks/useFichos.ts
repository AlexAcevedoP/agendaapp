"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FichosCotizacion } from "../types/fichos";

export function useFichos(cotizacionIds: string[]) {
  const firma = useMemo(
    () => Array.from(new Set(cotizacionIds.filter(Boolean))).sort().join(","),
    [cotizacionIds]
  );

  const [fichos, setFichos] = useState<Record<string, FichosCotizacion>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargado, setCargado] = useState(false);
  const enVueloRef = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    enVueloRef.current?.abort();
    if (!firma) {
      setFichos({});
      setError(null);
      setCargado(true);
      return;
    }
    const control = new AbortController();
    enVueloRef.current = control;
    try {
      const res = await fetch(`/api/inventario/fichos?cotizacionIds=${encodeURIComponent(firma)}`, {
        signal: control.signal,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No se pudieron cargar los fichos.");
      setFichos(json.fichos || {});
      setError(null);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudieron cargar los fichos.");
    } finally {
      if (!control.signal.aborted) setCargado(true);
    }
  }, [firma]);

  useEffect(() => {
    cargar();
    return () => enVueloRef.current?.abort();
  }, [cargar]);

  const guardar = useCallback(async (cotizacionId: string, cantidad: number, usuario: string) => {
    const res = await fetch(`/api/inventario/fichos/${encodeURIComponent(cotizacionId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cantidad, usuario }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || "No se pudieron guardar los fichos.");
    const guardados = json.fichos as FichosCotizacion;
    setFichos((prev) => ({ ...prev, [cotizacionId]: guardados }));
    return guardados;
  }, []);

  return { fichos, error, cargado, recargar: cargar, guardar };
}
