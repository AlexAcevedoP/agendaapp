"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { avisarPendientesPqrs } from "@/hooks/useAvisosPqrs";
import type { EnvioDetalle, EnvioResumen, EstadoEnvio, Formulario } from "@/lib/pqrs/tipos";

export type FiltroEstado = EstadoEnvio | "abiertos" | "";

export interface FiltrosBandeja {
  estado: FiltroEstado;
  formulario: string;
  urgente: boolean;
  q: string;
  desde: string;
  hasta: string;
}

export const FILTROS_INICIALES: FiltrosBandeja = {
  estado: "abiertos",
  formulario: "",
  urgente: false,
  q: "",
  desde: "",
  hasta: "",
};

export type ConteoEstados = Record<EstadoEnvio, number> & { urgentesAbiertos: number };

const CONTEO_VACIO: ConteoEstados = { nuevo: 0, en_revision: 0, resuelto: 0, archivado: 0, urgentesAbiertos: 0 };


export function useEnvios() {
  const [filtros, setFiltros] = useEstadoSesion<FiltrosBandeja>("bandeja:filtros", FILTROS_INICIALES);
  const [envios, setEnvios] = useState<EnvioResumen[]>([]);
  const [conteo, setConteo] = useState<ConteoEstados>(CONTEO_VACIO);
  const [limite, setLimite] = useState(500);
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
      if (filtros.estado) sp.set("estado", filtros.estado);
      if (filtros.formulario) sp.set("formulario", filtros.formulario);
      if (filtros.urgente) sp.set("urgente", "1");
      if (q.trim()) sp.set("q", q.trim());
      if (filtros.desde) sp.set("desde", filtros.desde);
      if (filtros.hasta) sp.set("hasta", filtros.hasta);
      const res = await fetchPanel(`/api/pqrs/envios?${sp.toString()}`);
      const data = await jsonOError<{ envios: EnvioResumen[]; conteo: ConteoEstados; limite: number }>(
        res,
        "No se pudo cargar la bandeja"
      );
      if (n !== pedido.current) return;
      setEnvios(data.envios);
      setConteo(data.conteo);
      avisarPendientesPqrs((data.conteo.nuevo ?? 0) + (data.conteo.en_revision ?? 0));
      setLimite(data.limite);
      setError(null);
    } catch (e) {
      if (n === pedido.current) setError((e as Error).message);
    } finally {
      if (n === pedido.current) setLoading(false);
    }
  }, [filtros.estado, filtros.formulario, filtros.urgente, filtros.desde, filtros.hasta, q]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const reemplazar = useCallback((envio: EnvioResumen) => {
    setEnvios((prev) => prev.map((e) => (e.id === envio.id ? { ...e, ...envio } : e)));
  }, []);

  return { filtros, setFiltros, envios, conteo, limite, loading, error, recargar: cargar, reemplazar };
}

export function useEnvio(id: number | null) {
  const [envio, setEnvio] = useState<EnvioDetalle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id === null) {
      setEnvio(null);
      return;
    }
    let cancelado = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const res = await fetchPanel(`/api/pqrs/envios/${id}`);
        const data = await jsonOError<{ envio: EnvioDetalle }>(res, "No se pudo abrir el envío");
        if (!cancelado) setEnvio(data.envio);
      } catch (e) {
        if (!cancelado) setError((e as Error).message);
      } finally {
        if (!cancelado) setLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [id]);

  const actualizar = useCallback(
    async (cambios: { estado?: EstadoEnvio; respuestaPublica?: string }) => {
      if (id === null) throw new Error("No hay envío abierto");
      const res = await fetchPanel(`/api/pqrs/envios/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cambios),
      });
      const data = await jsonOError<{ envio: EnvioDetalle }>(res, "No se pudo guardar el cambio");
      setEnvio(data.envio);
      return data.envio;
    },
    [id]
  );

  const agregarNota = useCallback(
    async (detalle: string) => {
      if (id === null) throw new Error("No hay envío abierto");
      const res = await fetchPanel(`/api/pqrs/envios/${id}/notas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ detalle }),
      });
      const data = await jsonOError<{ envio: EnvioDetalle }>(res, "No se pudo guardar la nota");
      setEnvio(data.envio);
      return data.envio;
    },
    [id]
  );

  return { envio, loading, error, actualizar, agregarNota };
}

export type FormularioPayload = Omit<Formulario, "id" | "clave" | "orden" | "totalEnvios" | "updatedAt" | "campos"> & {
  campos: Array<Omit<Formulario["campos"][number], "id" | "clave" | "orden"> & { id: number | null }>;
};

export function useFormularios() {
  const [formularios, setFormularios] = useState<Formulario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchPanel("/api/pqrs/formularios");
      const data = await jsonOError<{ formularios: Formulario[] }>(res, "No se pudieron cargar los formularios");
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

  const guardar = useCallback(async (payload: FormularioPayload, id: number | null) => {
    const res = await fetchPanel(id ? `/api/pqrs/formularios/${id}` : "/api/pqrs/formularios", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await jsonOError<{ formulario: Formulario }>(res, "No se pudo guardar el formulario");
    setFormularios((prev) =>
      id ? prev.map((f) => (f.id === id ? data.formulario : f)) : [...prev, data.formulario]
    );
    return data.formulario;
  }, []);

  const eliminar = useCallback(async (id: number) => {
    const res = await fetchPanel(`/api/pqrs/formularios/${id}`, { method: "DELETE" });
    await jsonOError(res, "No se pudo eliminar el formulario");
    setFormularios((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const ordenar = useCallback(
    async (ids: number[]) => {
      const anterior = formularios;
      setFormularios(ids.map((id) => anterior.find((f) => f.id === id)!).filter(Boolean));
      try {
        const res = await fetchPanel("/api/pqrs/formularios/orden", {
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
