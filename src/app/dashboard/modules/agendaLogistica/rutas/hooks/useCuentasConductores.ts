"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import type { CuentaConductor, EstadoRevisionCuentas } from "@/lib/rutas-cobros";
import { avisarCambioCuentasConductores } from "@/components/CampanaCuentasConductores";

export type { CuentaConductor };
export type EstadoCuentas = EstadoRevisionCuentas;
export type ConteosCuentas = Record<EstadoCuentas, number>;

const ESTADOS: readonly EstadoCuentas[] = ["por_aprobar", "devueltas", "aprobadas"];
const SIN_CONTEOS: ConteosCuentas = { por_aprobar: 0, devueltas: 0, aprobadas: 0 };

export function useCuentasConductores(activa: boolean) {
  const [estado, setEstado] = usePestanaUrl("cobros", ESTADOS, "por_aprobar");
  const [cuentas, setCuentas] = useState<CuentaConductor[]>([]);
  const [conteos, setConteos] = useState<ConteosCuentas>(SIN_CONTEOS);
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
      const res = await fetchPanel(`/api/rutas/cuentas-cobro?estado=${estado}`, { signal: control.signal });
      const json = await jsonOError<{ cuentas: CuentaConductor[]; conteos?: ConteosCuentas }>(
        res,
        "No se pudieron cargar las cuentas de cobro"
      );
      setCuentas(Array.isArray(json.cuentas) ? json.cuentas : []);
      setConteos({ ...SIN_CONTEOS, ...json.conteos });
      avisarCambioCuentasConductores();
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setError(e?.message || "No se pudieron cargar las cuentas de cobro");
      setCuentas([]);
    } finally {
      if (!control.signal.aborted) setLoading(false);
    }
  }, [estado]);

  useEffect(() => {
    if (activa) cargar();
    return () => enVuelo.current?.abort();
  }, [activa, cargar]);

  const cambiarAprobacion = useCallback(
    async (id: string, aprobar: boolean) => {
      const res = await fetchPanel(`/api/rutas/cuentas-cobro/${encodeURIComponent(id)}/aprobacion`, {
        method: aprobar ? "POST" : "DELETE",
      });
      await jsonOError(res, aprobar ? "No se pudo aprobar la cuenta" : "No se pudo quitar la aprobación");
      await cargar();
    },
    [cargar]
  );

  const devolver = useCallback(
    async (id: string, motivo: string, pedirSugerido: number[] = []) => {
      const res = await fetchPanel(`/api/rutas/cuentas-cobro/${encodeURIComponent(id)}/devolucion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo, pedir_sugerido: pedirSugerido }),
      });
      await jsonOError(res, "No se pudo devolver la cuenta");
      await cargar();
    },
    [cargar]
  );

  const cambiarValor = useCallback(
    async (id: string, rutaId: number, datos: { valor: number; valor_actual: number; explicacion: string | null }) => {
      const res = await fetchPanel(
        `/api/rutas/cuentas-cobro/${encodeURIComponent(id)}/lineas/${encodeURIComponent(String(rutaId))}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(datos),
        }
      );
      const json = await jsonOError<{ antes: number; despues: number; total: number }>(res, "No se pudo cambiar el valor");
      await cargar();
      return json;
    },
    [cargar]
  );

  return { estado, setEstado, cuentas, conteos, loading, error, recargar: cargar, cambiarAprobacion, devolver, cambiarValor };
}
