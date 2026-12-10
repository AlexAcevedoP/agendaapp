"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, Percent, RefreshCw } from "lucide-react";
import {
  META_COEFICIENTES, estadoCoeficientes, formatearCoeficiente, type CoeficientesCotizacion as Datos,
} from "@/lib/coeficientes-cotizacion";
import { useCoeficientesCotizacion } from "../hooks/useCoeficientesCotizacion";

const TONO = {
  completo: {
    chip: "border-green-200 bg-green-100 text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300",
    barra: "bg-green-500",
  },
  falta: {
    chip: "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
    barra: "bg-amber-500",
  },
  excede: {
    chip: "border-rose-200 bg-rose-100 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300",
    barra: "bg-rose-500",
  },
} as const;

function Resumen({ datos }: { datos: Datos }) {
  const estado = estadoCoeficientes(datos);
  if (estado.tipo === "vacio") {
    return <p className="text-sm text-muted-foreground">Esta cotización todavía no tiene usuarios cargados.</p>;
  }
  const tono = TONO[estado.tipo];
  const ancho = Math.max(0, Math.min(datos.total, META_COEFICIENTES));

  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-3xl font-semibold tabular-nums">{formatearCoeficiente(datos.total)}</span>
            <span className="text-sm text-muted-foreground">de {META_COEFICIENTES} %</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Suma de los coeficientes de {datos.usuarios.toLocaleString("es-CO")} {datos.usuarios === 1 ? "usuario" : "usuarios"}
            {datos.sinCoeficiente > 0 && (
              <>
                {" · "}
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {datos.sinCoeficiente.toLocaleString("es-CO")} sin coeficiente
                </span>
              </>
            )}
          </p>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium ${tono.chip}`}>
          {estado.tipo === "completo" ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              Completo
            </>
          ) : (
            <>
              <AlertTriangle className="w-4 h-4" />
              {estado.tipo === "falta" ? "Falta" : "Excede en"} {formatearCoeficiente(estado.diferencia)}
            </>
          )}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Suma de coeficientes"
        aria-valuemin={0}
        aria-valuemax={META_COEFICIENTES}
        aria-valuenow={datos.total}
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted"
      >
        <div className={`h-full rounded-full ${tono.barra}`} style={{ width: `${ancho}%` }} />
      </div>
    </div>
  );
}

export default function CoeficientesCotizacion({ cotizacion }: { cotizacion: string }) {
  const { datos, loading, error, recargar } = useCoeficientesCotizacion(cotizacion);

  return (
    <div className="bg-muted/20 rounded-lg p-4">
      <div className="mb-4 flex items-center gap-2">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Percent className="w-5 h-5" />
          Coeficientes
        </h3>
        {cotizacion && (
          <button
            type="button"
            onClick={recargar}
            disabled={loading}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-3"
          >
            <RefreshCw className={loading ? "w-3.5 h-3.5 animate-spin" : "w-3.5 h-3.5"} />
            Actualizar
          </button>
        )}
      </div>

      {!cotizacion ? (
        <p className="text-sm text-muted-foreground">Sin número de cotización no se pueden sumar los coeficientes.</p>
      ) : (
        <div className="space-y-3">
          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
              <AlertTriangle className="mt-0.5 w-4 h-4 shrink-0" />
              {error}
            </p>
          )}
          {datos ? (
            <Resumen datos={datos} />
          ) : (
            loading && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                Sumando los coeficientes de los usuarios…
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
}
