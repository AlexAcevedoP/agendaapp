"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { CampoHv, EnvioHv, FormularioHv } from "@/lib/hojas-vida/tipos";

export type FormularioHvPayload = Omit<FormularioHv, "id" | "clave" | "orden" | "totalEnvios" | "updatedAt" | "campos"> & {
  campos: Array<Omit<CampoHv, "id" | "clave" | "orden"> & { id: number | null }>;
};

export function useFormulariosHv() {
  const [formularios, setFormularios] = useState<FormularioHv[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchPanel("/api/hojas-vida/formularios");
      const data = await jsonOError<{ formularios: FormularioHv[] }>(res, "No se pudieron cargar las hojas de vida");
      setFormularios(data.formularios);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const guardar = useCallback(async (payload: FormularioHvPayload, id: number | null) => {
    const res = await fetchPanel(id ? `/api/hojas-vida/formularios/${id}` : "/api/hojas-vida/formularios", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await jsonOError<{ formulario: FormularioHv }>(res, "No se pudo guardar la hoja de vida");
    setFormularios((prev) => (id ? prev.map((f) => (f.id === id ? data.formulario : f)) : [...prev, data.formulario]));
    return data.formulario;
  }, []);

  const eliminar = useCallback(async (id: number) => {
    const res = await fetchPanel(`/api/hojas-vida/formularios/${id}`, { method: "DELETE" });
    await jsonOError(res, "No se pudo eliminar la hoja de vida");
    setFormularios((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const ordenar = useCallback(
    async (ids: number[]) => {
      const anterior = formularios;
      setFormularios(ids.map((id) => anterior.find((f) => f.id === id)!).filter(Boolean));
      try {
        const res = await fetchPanel("/api/hojas-vida/formularios/orden", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        await jsonOError(res, "No se pudo guardar el orden");
      } catch (e) {
        setFormularios(anterior);
        throw e;
      }
    },
    [formularios]
  );

  return { formularios, loading, error, recargar: cargar, guardar, eliminar, ordenar };
}

export interface FiltrosEnviosHv {
  formulario: string;
  q: string;
  desde: string;
  hasta: string;
}

export const FILTROS_ENVIOS_HV: FiltrosEnviosHv = { formulario: "", q: "", desde: "", hasta: "" };

export function useEnviosHv(activa: boolean) {
  const [filtros, setFiltros] = useEstadoSesion<FiltrosEnviosHv>("diligenciadas:filtros", FILTROS_ENVIOS_HV);
  const [envios, setEnvios] = useState<EnvioHv[]>([]);
  const [limite, setLimite] = useState(300);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState(filtros.q);
  const pedido = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQ(filtros.q), 350);
    return () => clearTimeout(t);
  }, [filtros.q]);

  const cargar = useCallback(async () => {
    const n = ++pedido.current;
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (filtros.formulario) sp.set("formulario", filtros.formulario);
      if (q.trim()) sp.set("q", q.trim());
      if (filtros.desde) sp.set("desde", filtros.desde);
      if (filtros.hasta) sp.set("hasta", filtros.hasta);
      const res = await fetchPanel(`/api/hojas-vida/envios?${sp.toString()}`);
      const data = await jsonOError<{ envios: EnvioHv[]; limite: number }>(res, "No se pudieron cargar las hojas de vida diligenciadas");
      if (n !== pedido.current) return;
      setEnvios(data.envios);
      setLimite(data.limite);
      setError(null);
    } catch (e) {
      if (n === pedido.current) setError((e as Error).message);
    } finally {
      if (n === pedido.current) setLoading(false);
    }
  }, [filtros.formulario, filtros.desde, filtros.hasta, q]);

  useEffect(() => {
    if (activa) cargar();
  }, [activa, cargar]);

  return { filtros, setFiltros, envios, limite, loading, error, recargar: cargar };
}
