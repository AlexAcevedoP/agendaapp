"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type {
  DatosDecision, DatosEvaluacion, DatosNuevoPlan, PlanDisciplinario, PrestadorDePlan,
} from "@/lib/dotacion-disciplinario";

const JSON_HEADERS = { "Content-Type": "application/json" };
const BASE = "/api/dotacion/disciplinario";

export function useDisciplinario(ruta: string | null, alCambiarEstado?: () => void) {
  const [planes, setPlanes] = useState<PlanDisciplinario[]>([]);
  const [prestador, setPrestador] = useState<PrestadorDePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enVuelo = useRef<AbortController | null>(null);
  const avisar = useRef(alCambiarEstado);
  avisar.current = alCambiarEstado;

  const cargar = useCallback(async () => {
    enVuelo.current?.abort();
    if (!ruta) return;
    const control = new AbortController();
    enVuelo.current = control;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel(ruta, { signal: control.signal });
      const json = await jsonOError<{ planes: PlanDisciplinario[]; prestador?: PrestadorDePlan | null }>(
        res,
        "No se pudo cargar el control disciplinario"
      );
      setPlanes(Array.isArray(json.planes) ? json.planes : []);
      setPrestador(json.prestador ?? null);
      setCargado(true);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudo cargar el control disciplinario");
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, [ruta]);

  useEffect(() => {
    setCargado(false);
    setPlanes([]);
    setPrestador(null);
    cargar();
    return () => enVuelo.current?.abort();
  }, [cargar]);

  const enviar = useCallback(
    async <T,>(destino: string, init: RequestInit, porDefecto: string, cambiaEstado: boolean): Promise<T> => {
      const res = await fetchPanel(destino, init);
      const json = await jsonOError<T>(res, porDefecto);
      await cargar();
      if (cambiaEstado) avisar.current?.();
      return json;
    },
    [cargar]
  );

  const crear = useCallback(
    async (datos: DatosNuevoPlan): Promise<number> => {
      const json = await enviar<{ id: number }>(
        BASE,
        { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(datos) },
        "No se pudo iniciar el plan",
        true
      );
      return json.id;
    },
    [enviar]
  );

  const evaluar = useCallback(
    async (planId: number, datos: DatosEvaluacion): Promise<void> => {
      await enviar(
        `${BASE}/${planId}/evaluaciones`,
        { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(datos) },
        "No se pudo registrar la evaluación",
        false
      );
    },
    [enviar]
  );

  const decidir = useCallback(
    async (planId: number, datos: DatosDecision): Promise<void> => {
      await enviar(
        `${BASE}/${planId}`,
        { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(datos) },
        "No se pudo guardar la decisión",
        true
      );
    },
    [enviar]
  );

  const eliminar = useCallback(
    async (planId: number): Promise<void> => {
      await enviar(`${BASE}/${planId}`, { method: "DELETE" }, "No se pudo eliminar el plan", true);
    },
    [enviar]
  );

  const quitarMarca = useCallback(
    async (dotacionId: number): Promise<void> => {
      await enviar(
        `/api/dotacion/${dotacionId}/disciplinario`,
        { method: "DELETE" },
        "No se pudo quitar la marca disciplinaria",
        true
      );
    },
    [enviar]
  );

  return {
    planes, prestador, loading, cargado, error, recargar: cargar, crear, evaluar, decidir, eliminar, quitarMarca,
  };
}

export type AccionesDisciplinario = ReturnType<typeof useDisciplinario>;
