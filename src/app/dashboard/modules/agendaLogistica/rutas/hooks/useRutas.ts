"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { fetchPanel } from "@/lib/fetch-panel";
import type { DatosNuevoConductor, ErroresConductor, ResultadoAltaConductor } from "@/lib/nuevo-conductor";
import type { Conductor, Ruta } from "../types";
import { diaEnColombia, rangoDelMes } from "../types";

const INTERVALO_REFRESCO_MS = 30000;

export class ErrorAlEliminar extends Error {
  constructor(message: string, readonly pideConfirmacion: boolean) {
    super(message);
  }
}

export interface FiltrosRutas {
  desde: string;
  hasta: string;
  conductor: string;
  estado: string;
  q: string;
}

export function useRutas(activo = true) {
  const [filtros, setFiltros] = useEstadoSesion<FiltrosRutas>("rutas:filtros", () => {
    const { desde, hasta } = rangoDelMes();
    return { desde, hasta, conductor: "", estado: "", q: "" };
  });
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null);

  const [qDebounced, setQDebounced] = useState(() => filtros.q.trim());
  useEffect(() => {
    const t = setTimeout(() => setQDebounced(filtros.q.trim()), 350);
    return () => clearTimeout(t);
  }, [filtros.q]);

  const enVueloRef = useRef<AbortController | null>(null);

  const cargar = useCallback(async (silencioso = false) => {
    if (silencioso && enVueloRef.current) return;
    enVueloRef.current?.abort();
    const controller = new AbortController();
    enVueloRef.current = controller;

    if (!silencioso) {
      setLoading(true);
      setError(null);
    }
    try {
      const qs = new URLSearchParams();
      if (filtros.desde) qs.set("desde", filtros.desde);
      if (filtros.hasta) qs.set("hasta", filtros.hasta);
      if (filtros.conductor) qs.set("conductor", filtros.conductor);
      if (filtros.estado) qs.set("estado", filtros.estado);
      if (qDebounced) qs.set("q", qDebounced);

      const res = await fetchPanel(`/api/rutas?${qs.toString()}`, { signal: controller.signal });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No fue posible cargar las rutas");
      setRutas(Array.isArray(json?.rutas) ? json.rutas : []);
      setError(null);
      setActualizadoEn(new Date());
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      if (!silencioso) {
        setError(e?.message || "Error al cargar las rutas");
        setRutas([]);
      }
    } finally {
      if (enVueloRef.current === controller) enVueloRef.current = null;
      if (!controller.signal.aborted && !silencioso) setLoading(false);
    }
  }, [filtros.desde, filtros.hasta, filtros.conductor, filtros.estado, qDebounced]);

  useEffect(() => {
    cargar();
    return () => enVueloRef.current?.abort();
  }, [cargar]);

  useEffect(() => {
    if (!activo) return;
    cargar(true);
    const intervalo = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      cargar(true);
    }, INTERVALO_REFRESCO_MS);
    const alVolver = () => {
      if (!document.hidden) cargar(true);
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [cargar, activo]);

  const reemplazar = useCallback((ruta: Ruta) => {
    enVueloRef.current?.abort();
    enVueloRef.current = null;
    setLoading(false);
    setRutas((prev) => prev.map((r) => (r.id === ruta.id ? ruta : r)));
  }, []);

  const guardar = useCallback(
    async (payload: any, id?: number) => {
      const res = await fetchPanel(id ? `/api/rutas/${id}` : "/api/rutas", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No fue posible guardar la ruta");
      await cargar();
      return json.ruta as Ruta;
    },
    [cargar]
  );

  const eliminar = useCallback(
    async (id: number, confirmacion?: string) => {
      const res = await fetchPanel(`/api/rutas/${id}`, {
        method: "DELETE",
        ...(confirmacion
          ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmacion }) }
          : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new ErrorAlEliminar(
          json?.error || "No fue posible eliminar la ruta",
          typeof json?.confirmacion === "string"
        );
      }
      await cargar();
    },
    [cargar]
  );

  const recargar = useCallback(() => cargar(), [cargar]);

  return {
    filtros, setFiltros, rutas, loading, error, actualizadoEn, recargar, guardar, eliminar, reemplazar,
  };
}

export function useConductores() {
  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel("/api/rutas/conductores");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "No fue posible cargar los conductores");
      setConductores(Array.isArray(json?.conductores) ? json.conductores : []);
    } catch (e: any) {
      setError(e?.message || "Error al cargar los conductores");
      setConductores([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const agregar = useCallback((conductor: Conductor) => {
    setConductores((prev) =>
      [...prev.filter((c) => c.id !== conductor.id), conductor].sort((a, b) =>
        a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })
      )
    );
  }, []);

  return { conductores, loading, error, recargar: cargar, agregar };
}

export class ErrorNuevoConductor extends Error {
  constructor(message: string, readonly errores: ErroresConductor = {}) {
    super(message);
  }
}

export async function registrarConductor(datos: DatosNuevoConductor): Promise<ResultadoAltaConductor> {
  const res = await fetchPanel("/api/rutas/conductores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ErrorNuevoConductor(
      json?.error || "No fue posible crear el conductor",
      json?.errores && typeof json.errores === "object" ? json.errores : {}
    );
  }
  return json as ResultadoAltaConductor;
}

export interface EventoAgenda {
  cot: string;
  titulo: string;
  empresa: string | null;
  direccion: string | null;
  dia: string | null;
  inicio: string | null;
  segundaConvocatoria: string | null;
  diaFin: string | null;
  conductoresPedidos: number;
  sonidoPedido: number;
}

export function useEventosDelRango(desde: string | null, hasta: string | null) {
  const [eventos, setEventos] = useState<EventoAgenda[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!desde || !hasta || desde > hasta) {
      setEventos([]);
      return;
    }
    let ignorar = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({
          from: desde,
          to: hasta,
          pageSize: "all",
          year: desde.slice(0, 4),
          incluirSegunda: "1",
        });
        const res = await fetch(`/api/candelario/events?${qs.toString()}`);
        if (!res.ok) throw new Error(`Error ${res.status}`);
        const data = await res.json();
        if (ignorar) return;
        const lista: EventoAgenda[] = (data.events || []).map((e: any) => {
          const dia = diaEnColombia(e.start ?? null);
          const diaSegunda = diaEnColombia(e.meta?.secondStartISO ?? null);
          return {
            cot: String(e.id),
            titulo: e.title || "(Sin título)",
            empresa: e.meta?.empresa ?? null,
            direccion: e.meta?.direccion ?? null,
            dia,
            inicio: e.start ?? null,
            segundaConvocatoria: e.meta?.secondStartISO ?? null,
            diaFin: dia && diaSegunda && diaSegunda > dia ? diaSegunda : dia,
            conductoresPedidos: Number(e.meta?.conductorQnty ?? 0) || 0,
            sonidoPedido: Number(e.meta?.sonidoQnty ?? 0) || 0,
          };
        });
        setEventos(lista);
      } catch (e: any) {
        if (!ignorar) {
          setError(e?.message || "Error al cargar los eventos");
          setEventos([]);
        }
      } finally {
        if (!ignorar) setLoading(false);
      }
    })();
    return () => {
      ignorar = true;
    };
  }, [desde, hasta]);

  return { eventos, loading, error };
}
