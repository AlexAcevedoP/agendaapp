"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type {
  CamposDotacion, CandidatoContacto, DatosDescuento, DatosRevisionCamisas, PrestadorDotacion, RevisionCamisas,
} from "@/lib/dotacion";
import type { ArticuloInventario, DatosArticulo, MovimientoInventario } from "@/lib/dotacion-inventario";
import { NIVELES_INICIALES, type NivelRango } from "@/lib/rangos";

const JSON_HEADERS = { "Content-Type": "application/json" };

/** Los prestadores presenciales con su dotación, y todo lo que se puede hacer con ellos. */
export function useDotacion() {
  const [prestadores, setPrestadores] = useState<PrestadorDotacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cargado, setCargado] = useState(false);
  const enVuelo = useRef<AbortController | null>(null);
  /** Contactos parecidos de cada pendiente. Se piden aparte porque cuestan más que la lista. */
  const [sugerencias, setSugerencias] = useState<Record<number, CandidatoContacto[]>>({});
  const [sugerenciasAlDia, setSugerenciasAlDia] = useState(false);
  const [cargandoSugerencias, setCargandoSugerencias] = useState(false);
  const [errorSugerencias, setErrorSugerencias] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    enVuelo.current?.abort();
    const control = new AbortController();
    enVuelo.current = control;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel("/api/dotacion", { signal: control.signal });
      const json = await jsonOError<{ prestadores: PrestadorDotacion[] }>(res, "No se pudo cargar la dotación");
      setPrestadores(Array.isArray(json.prestadores) ? json.prestadores : []);
      setCargado(true);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudo cargar la dotación");
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
    return () => enVuelo.current?.abort();
  }, [cargar]);

  const cargarSugerencias = useCallback(async () => {
    setCargandoSugerencias(true);
    setErrorSugerencias(null);
    try {
      const res = await fetchPanel("/api/dotacion/sugerencias");
      const json = await jsonOError<{ sugerencias: Record<number, CandidatoContacto[]> }>(
        res,
        "No se pudieron buscar los contactos parecidos"
      );
      setSugerencias(json.sugerencias ?? {});
      setSugerenciasAlDia(true);
    } catch (e: any) {
      setErrorSugerencias(e?.message || "No se pudieron buscar los contactos parecidos");
    } finally {
      setCargandoSugerencias(false);
    }
  }, []);

  /** Vuelve a traer todo: la lista y, cuando haga falta, las sugerencias. */
  const recargar = useCallback(async () => {
    setSugerenciasAlDia(false);
    await cargar();
  }, [cargar]);

  /** Hace un cambio y vuelve a traer la lista, para que la pantalla muestre lo que quedó guardado. */
  const cambiar = useCallback(
    async <T,>(ruta: string, init: RequestInit, porDefecto: string): Promise<T> => {
      const res = await fetchPanel(ruta, init);
      const json = await jsonOError<T>(res, porDefecto);
      await cargar();
      return json;
    },
    [cargar]
  );

  const actuales = useRef(prestadores);
  actuales.current = prestadores;

  const vincular = useCallback(
    async (id: number, contactId: string) => {
      const nombre = actuales.current.find((p) => p.id === id)?.nombre ?? "otro prestador";
      await cambiar(
        `/api/dotacion/${id}/contacto`,
        { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify({ contactId }) },
        "No se pudo enlazar el contacto"
      );
      // Sin volver a pedir las sugerencias: quien se enlazó sale de ellas y su contacto ya no se puede escoger.
      setSugerencias((previas) => {
        const siguientes: Record<number, CandidatoContacto[]> = {};
        for (const [clave, lista] of Object.entries(previas)) {
          if (Number(clave) === id) continue;
          siguientes[Number(clave)] = lista.map((c) => (c.id === contactId ? { ...c, ocupadoPor: nombre } : c));
        }
        return siguientes;
      });
    },
    [cambiar]
  );

  const desvincular = useCallback(
    async (id: number) => {
      await cambiar(`/api/dotacion/${id}/contacto`, { method: "DELETE" }, "No se pudo quitar el contacto");
      setSugerenciasAlDia(false);
    },
    [cambiar]
  );

  const crear = useCallback(
    async (contactId: string): Promise<number> => {
      const json = await cambiar<{ id: number }>(
        "/api/dotacion",
        { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ contactId }) },
        "No se pudo crear la dotación"
      );
      setSugerenciasAlDia(false);
      return json.id;
    },
    [cambiar]
  );

  const guardar = useCallback(
    (id: number, cambios: Partial<CamposDotacion>) =>
      cambiar(
        `/api/dotacion/${id}`,
        { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(cambios) },
        "No se pudieron guardar los cambios"
      ),
    [cambiar]
  );

  const agregarDescuento = useCallback(
    (id: number, datos: DatosDescuento) =>
      cambiar(
        `/api/dotacion/${id}/descuentos`,
        { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(datos) },
        "No se pudo guardar el descuento"
      ),
    [cambiar]
  );

  const anularDescuento = useCallback(
    (id: number, descuentoId: number) =>
      cambiar(`/api/dotacion/${id}/descuentos/${descuentoId}`, { method: "DELETE" }, "No se pudo anular el descuento"),
    [cambiar]
  );

  const quitarMarcaDisciplinaria = useCallback(
    (id: number) =>
      cambiar(`/api/dotacion/${id}/disciplinario`, { method: "DELETE" }, "No se pudo quitar la marca disciplinaria"),
    [cambiar]
  );

  /** La lista, con las sugerencias puestas en cada pendiente (cuando ya se cargaron). */
  const conSugerencias = useMemo(
    () => prestadores.map((p) => (p.vinculo === "pendiente" ? { ...p, candidatos: sugerencias[p.id] } : p)),
    [prestadores, sugerencias]
  );

  return {
    prestadores: conSugerencias, loading, cargado, error, recargar,
    sugerenciasAlDia, cargandoSugerencias, errorSugerencias, cargarSugerencias,
    vincular, desvincular, crear, guardar, agregarDescuento, anularDescuento, quitarMarcaDisciplinaria,
  };
}

export type AccionesDotacion = ReturnType<typeof useDotacion>;

/** Busca contactos por nombre o documento para enlazarlos a mano. */
export async function buscarContactos(consulta: string, signal?: AbortSignal): Promise<CandidatoContacto[]> {
  const res = await fetchPanel(`/api/dotacion/contactos?q=${encodeURIComponent(consulta)}`, { signal });
  const json = await jsonOError<{ contactos: CandidatoContacto[] }>(res, "No se pudieron buscar los contactos");
  return Array.isArray(json.contactos) ? json.contactos : [];
}

/** Las revisiones del inventario de camisas. Solo carga cuando la pestaña está a la vista. */
export function useCamisas(activa: boolean) {
  const [revisiones, setRevisiones] = useState<RevisionCamisas[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel("/api/dotacion/camisas");
      const json = await jsonOError<{ revisiones: RevisionCamisas[] }>(res, "No se pudo cargar el inventario de camisas");
      setRevisiones(Array.isArray(json.revisiones) ? json.revisiones : []);
    } catch (e: any) {
      setError(e?.message || "No se pudo cargar el inventario de camisas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activa) cargar();
  }, [activa, cargar]);

  const crear = useCallback(
    async (datos: DatosRevisionCamisas) => {
      const res = await fetchPanel("/api/dotacion/camisas", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(datos),
      });
      await jsonOError(res, "No se pudo guardar la revisión");
      await cargar();
    },
    [cargar]
  );

  const eliminar = useCallback(
    async (id: number) => {
      const res = await fetchPanel(`/api/dotacion/camisas/${id}`, { method: "DELETE" });
      await jsonOError(res, "No se pudo eliminar la revisión");
      await cargar();
    },
    [cargar]
  );

  return { revisiones, loading, error, recargar: cargar, crear, eliminar };
}

/** Los artículos de inventario que no son chalecos ni camisas, con su existencia. */
export function useArticulosInventario(activa: boolean) {
  const [articulos, setArticulos] = useState<ArticuloInventario[]>([]);
  const [loading, setLoading] = useState(true);
  const [cargado, setCargado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel("/api/dotacion/inventario");
      const json = await jsonOError<{ articulos: ArticuloInventario[] }>(res, "No se pudo cargar el inventario");
      setArticulos(Array.isArray(json.articulos) ? json.articulos : []);
      setCargado(true);
    } catch (e: any) {
      setError(e?.message || "No se pudo cargar el inventario");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activa) cargar();
  }, [activa, cargar]);

  const crear = useCallback(
    async (datos: DatosArticulo): Promise<number> => {
      const res = await fetchPanel("/api/dotacion/inventario", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(datos),
      });
      const json = await jsonOError<{ id: number }>(res, "No se pudo crear el artículo");
      await cargar();
      return json.id;
    },
    [cargar]
  );

  const actualizar = useCallback(
    async (id: number, datos: DatosArticulo | { archivado: boolean }) => {
      const res = await fetchPanel(`/api/dotacion/inventario/${id}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify(datos),
      });
      await jsonOError(res, "No se pudo guardar el artículo");
      await cargar();
    },
    [cargar]
  );

  return { articulos, loading, cargado, error, recargar: cargar, crear, actualizar };
}

/** El historial de entradas, salidas y ajustes de un artículo. */
export function useMovimientosInventario(articuloId: number | null) {
  const [movimientos, setMovimientos] = useState<MovimientoInventario[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enVuelo = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    enVuelo.current?.abort();
    if (articuloId === null) {
      setMovimientos([]);
      return;
    }
    const control = new AbortController();
    enVuelo.current = control;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel(`/api/dotacion/inventario/${articuloId}/movimientos`, { signal: control.signal });
      const json = await jsonOError<{ movimientos: MovimientoInventario[] }>(res, "No se pudieron cargar los movimientos");
      setMovimientos(Array.isArray(json.movimientos) ? json.movimientos : []);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudieron cargar los movimientos");
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, [articuloId]);

  useEffect(() => {
    setMovimientos([]);
    cargar();
    return () => enVuelo.current?.abort();
  }, [cargar]);

  const registrar = useCallback(
    async (datos: unknown) => {
      const res = await fetchPanel(`/api/dotacion/inventario/${articuloId}/movimientos`, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(datos),
      });
      await jsonOError(res, "No se pudo registrar el movimiento");
      await cargar();
    },
    [articuloId, cargar]
  );

  const anular = useCallback(
    async (movimientoId: number) => {
      const res = await fetchPanel(`/api/dotacion/inventario/${articuloId}/movimientos/${movimientoId}`, { method: "DELETE" });
      await jsonOError(res, "No se pudo anular el movimiento");
      await cargar();
    },
    [articuloId, cargar]
  );

  return { movimientos, loading, error, recargar: cargar, registrar, anular };
}

/** Los niveles por servicios guardados (o los iniciales mientras cargan o si no se pueden traer). */
export function useNivelesRango(): NivelRango[] {
  const [niveles, setNiveles] = useState<NivelRango[]>(NIVELES_INICIALES);
  useEffect(() => {
    const control = new AbortController();
    fetchPanel("/api/dotacion/rangos", { signal: control.signal })
      .then((res) => jsonOError<{ niveles: NivelRango[] }>(res, ""))
      .then((json) => {
        if (Array.isArray(json.niveles) && json.niveles.length > 0) setNiveles(json.niveles);
      })
      .catch(() => {});
    return () => control.abort();
  }, []);
  return niveles;
}
