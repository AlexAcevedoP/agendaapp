"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { EntradaBitacora, EvidenciaRuta } from "@/lib/rutas-fases";
import type { CoberturaServicio } from "@/lib/rutas";
import type { Fase, Ruta } from "../types";

export type { CoberturaServicio, EntradaBitacora, EvidenciaRuta };

export function useSeguimientoRuta(rutaId: number, firma: string) {
  const [evidencias, setEvidencias] = useState<Record<string, EvidenciaRuta[]>>({});
  const [bitacora, setBitacora] = useState<EntradaBitacora[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const enVuelo = useRef<AbortController | null>(null);

  const cargar = useCallback(async () => {
    enVuelo.current?.abort();
    const control = new AbortController();
    enVuelo.current = control;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPanel(`/api/rutas/${rutaId}/seguimiento`, { signal: control.signal });
      const json = await jsonOError<{ evidencias: Record<string, EvidenciaRuta[]>; bitacora: EntradaBitacora[] }>(
        res,
        "No se pudo cargar el seguimiento de la ruta"
      );
      setEvidencias(json.evidencias ?? {});
      setBitacora(Array.isArray(json.bitacora) ? json.bitacora : []);
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudo cargar el seguimiento de la ruta");
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, [rutaId, firma]);

  useEffect(() => {
    cargar();
    return () => enVuelo.current?.abort();
  }, [cargar]);

  return { evidencias, bitacora, loading, error, recargar: cargar };
}

const LOTE_COBERTURA = 400;

export function useCobertura(cots: string[], excluirRutaId?: number | null) {
  const [cobertura, setCobertura] = useState<Record<string, CoberturaServicio>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claveLista, setClaveLista] = useState<string | null>(null);
  const clave = [...new Set(cots)].sort().join("|");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!clave) {
      setCobertura({});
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
        for (let i = 0; i < todos.length; i += LOTE_COBERTURA) lotes.push(todos.slice(i, i + LOTE_COBERTURA));
        const respuestas = await Promise.all(
          lotes.map(async (lote) => {
            const res = await fetchPanel("/api/rutas/cobertura", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ cots: lote, excluirRutaId: excluirRutaId ?? null }),
            });
            return jsonOError<{ cobertura: Record<string, CoberturaServicio> }>(
              res,
              "No se pudo consultar qué rutas cubren estos servicios"
            );
          })
        );
        if (ignorar) return;
        setCobertura(Object.assign({}, ...respuestas.map((r) => r.cobertura ?? {})));
        setClaveLista(clave);
      } catch (e: any) {
        if (!ignorar) setError(e?.message || "No se pudo consultar la cobertura");
      } finally {
        if (!ignorar) setLoading(false);
      }
    })();
    return () => {
      ignorar = true;
    };
  }, [clave, excluirRutaId, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  return { cobertura, loading, error, listo: claveLista === clave && !error, recargar };
}

export interface RegistroLogistica {
  resultado: "hecha" | "novedad";
  persona: string | null;
  telefono: string | null;
  notas: string | null;
  conteo: Array<{ reservaId: string; recogido: number }> | null;
  fotos: Blob[];
  firma: Blob | null;
  firmaAt: Date | null;
}

export class ErrorRegistro extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function registrarFaseLogistica(
  rutaId: number,
  cot: string,
  fase: Fase,
  registro: RegistroLogistica
): Promise<Ruta> {
  const form = new FormData();
  form.append("resultado", registro.resultado);
  if (registro.persona) form.append("persona", registro.persona);
  if (registro.telefono) form.append("telefono", registro.telefono);
  if (registro.notas) form.append("notas", registro.notas);
  if (registro.conteo) form.append("detalle", JSON.stringify(registro.conteo));
  registro.fotos.forEach((f, i) => form.append("fotos", f, `foto-${i + 1}.jpg`));
  if (registro.firma) {
    form.append("firma", registro.firma, "firma.png");
    if (registro.firmaAt) form.append("firma_at", registro.firmaAt.toISOString());
  }

  const res = await fetchPanel(`/api/rutas/${rutaId}/paradas/${encodeURIComponent(cot)}/${fase}`, {
    method: "POST",
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ErrorRegistro(
      (json as any)?.error ||
        (res.status === 413 ? "Las fotos pesan demasiado. Quita alguna e intenta de nuevo." : `No se pudo registrar la ${fase}`),
      res.status
    );
  }
  return (json as { ruta: Ruta }).ruta;
}

export interface CorreccionHorasResultado {
  ruta: Ruta;
  /** Cuenta de cobro del conductor, todavía sin aprobar, que lleva la ruta. */
  cuenta: string | null;
  minutos_antes: number | null;
  minutos_despues: number | null;
}

export async function corregirHorasLogistica(
  rutaId: number,
  datos: { iniciada_at?: string; finalizada_at?: string; explicacion: string | null }
): Promise<CorreccionHorasResultado> {
  const res = await fetchPanel(`/api/rutas/${rutaId}/horas`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });
  return jsonOError<CorreccionHorasResultado>(res, "No se pudieron corregir las horas");
}

export async function deshacerFaseLogistica(
  rutaId: number,
  cot: string,
  fase: Fase,
  motivo: string
): Promise<Ruta> {
  const res = await fetchPanel(`/api/rutas/${rutaId}/paradas/${encodeURIComponent(cot)}/${fase}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motivo }),
  });
  const json = await jsonOError<{ ruta: Ruta }>(res, `No se pudo deshacer la ${fase}`);
  return json.ruta;
}
