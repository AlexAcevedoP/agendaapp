"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import {
  FILTROS_INICIALES,
  TAMANOS_PAGINA,
  type DetalleInformeAprobado,
  type FiltrosInformesAprobados,
  type InformeAprobado,
  type PaginaInformesAprobados,
} from "@/lib/informes-aprobados/tipos";

export function useInformesAprobados() {
  const [guardados, setFiltros] = useEstadoSesion<FiltrosInformesAprobados>("informes:filtros", FILTROS_INICIALES);
  const filtros = useMemo(() => ({ ...FILTROS_INICIALES, ...guardados }), [guardados]);
  const [pagina, setPagina] = useEstadoSesion<number>("informes:pagina", 1);
  const [tamano, setTamano] = useEstadoSesion<number>("informes:tamano", TAMANOS_PAGINA[0]);
  const [q, setQ] = useState(filtros.q);
  const [datos, setDatos] = useState<PaginaInformesAprobados | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [guardandoEnvio, setGuardandoEnvio] = useState<Set<string>>(() => new Set());
  const pedido = useRef(0);

  useEffect(() => {
    if (filtros.q === q) return;
    const t = setTimeout(() => {
      setQ(filtros.q);
      setPagina(1);
    }, 350);
    return () => clearTimeout(t);
  }, [filtros.q, q, setPagina]);

  const cargar = useCallback(async () => {
    const n = ++pedido.current;
    setLoading(true);
    try {
      const sp = new URLSearchParams({ pagina: String(pagina), tamano: String(tamano) });
      if (q.trim()) sp.set("q", q.trim());
      if (filtros.desde) sp.set("desde", filtros.desde);
      if (filtros.hasta) sp.set("hasta", filtros.hasta);
      if (filtros.aprobadoPor) sp.set("aprobadoPor", filtros.aprobadoPor);
      if (filtros.tipo) sp.set("tipo", filtros.tipo);
      if (filtros.envio) sp.set("envio", filtros.envio);
      const res = await fetchPanel(`/api/informes-aprobados?${sp.toString()}`);
      const data = await jsonOError<PaginaInformesAprobados>(res, "No se pudieron cargar los informes aprobados");
      if (n !== pedido.current) return;
      setDatos(data);
      setError(null);
      if (data.pagina !== pagina) setPagina(data.pagina);
    } catch (e) {
      if (n === pedido.current) setError((e as Error).message);
    } finally {
      if (n === pedido.current) setLoading(false);
    }
  }, [q, filtros.desde, filtros.hasta, filtros.aprobadoPor, filtros.tipo, filtros.envio, pagina, tamano, setPagina]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cambiarFiltros = useCallback(
    (cambio: Partial<FiltrosInformesAprobados>) => {
      setFiltros((prev) => ({ ...FILTROS_INICIALES, ...prev, ...cambio }));
      if (!("q" in cambio)) setPagina(1);
    },
    [setFiltros, setPagina]
  );

  const quitarFiltros = useCallback(() => {
    setFiltros(FILTROS_INICIALES);
    setQ("");
    setPagina(1);
  }, [setFiltros, setPagina]);

  const cambiarTamano = useCallback(
    (nuevo: number) => {
      setTamano(nuevo);
      setPagina(1);
    },
    [setTamano, setPagina]
  );

  const marcarEnviado = useCallback(
    async (informe: InformeAprobado, enviado: boolean) => {
      const cot = informe.cotizacion;
      const aplicar = (enviadoPor: string | null, enviadoEn: string | null) =>
        setDatos((prev) => {
          if (!prev) return prev;
          const antes = prev.informes.find((i) => i.cotizacion === cot);
          if (!antes) return prev;
          const delta = (enviadoPor ? 1 : 0) - (antes.enviadoPor ? 1 : 0);
          return {
            ...prev,
            enviados: prev.enviados + delta,
            informes: prev.informes.map((i) => (i.cotizacion === cot ? { ...i, enviadoPor, enviadoEn } : i)),
          };
        });

      setErrorEnvio(null);
      setGuardandoEnvio((prev) => new Set(prev).add(cot));
      aplicar(enviado ? "Tú" : null, enviado ? new Date().toISOString() : null);
      try {
        const res = await fetchPanel("/api/informes-aprobados/enviado", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cotizacion: cot, enviado }),
        });
        const data = await jsonOError<{ enviadoPor: string | null; enviadoEn: string | null }>(
          res,
          "No se pudo guardar la marca de enviado"
        );
        aplicar(data.enviadoPor, data.enviadoEn);
        if (filtros.envio) cargar();
      } catch (e) {
        aplicar(informe.enviadoPor, informe.enviadoEn);
        setErrorEnvio((e as Error).message);
      } finally {
        setGuardandoEnvio((prev) => {
          const sig = new Set(prev);
          sig.delete(cot);
          return sig;
        });
      }
    },
    [cargar, filtros.envio]
  );

  const hayFiltros = (Object.keys(FILTROS_INICIALES) as (keyof FiltrosInformesAprobados)[]).some(
    (k) => filtros[k].trim() !== FILTROS_INICIALES[k]
  );

  return {
    filtros,
    cambiarFiltros,
    quitarFiltros,
    hayFiltros,
    pagina,
    setPagina,
    tamano,
    cambiarTamano,
    datos,
    loading,
    error,
    recargar: cargar,
    marcarEnviado,
    guardandoEnvio,
    errorEnvio,
    cerrarErrorEnvio: () => setErrorEnvio(null),
  };
}

export function useDetalleInformeAprobado(cotizacion: string) {
  const [detalle, setDetalle] = useState<DetalleInformeAprobado | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const res = await fetchPanel(`/api/informes-aprobados?cotizacion=${encodeURIComponent(cotizacion)}`);
        const data = await jsonOError<DetalleInformeAprobado>(res, "No se pudieron abrir los informes");
        if (!cancelado) setDetalle(data);
      } catch (e) {
        if (!cancelado) setError((e as Error).message);
      } finally {
        if (!cancelado) setLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [cotizacion]);

  return { detalle, loading, error };
}
