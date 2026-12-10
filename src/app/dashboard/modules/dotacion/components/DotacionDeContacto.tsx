"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, Shirt } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { FALTA_CAMISA, estadoPago, saldoDotacion, type PrestadorDotacion } from "@/lib/dotacion";
import { formatearPesos } from "@/lib/rutas-tarifas";
import { serviciosTotales } from "@/lib/rangos";
import { TONO, chip } from "./comunes";
import Movimientos from "./Movimientos";

/**
 * La dotación de un prestador dentro de su ficha en el directorio: chaleco,
 * camisa, lo que vale, lo que se le ha descontado (con de qué cuenta de cobro
 * salió cada descuento) y lo que debe. Si el contacto no tiene dotación, no
 * aparece nada.
 */
export default function DotacionDeContacto({
  contactId, onAbrir,
}: {
  contactId: string;
  /** Lleva a la sección Dotación con este prestador abierto para editarlo. */
  onAbrir: (dotacionId: number) => void;
}) {
  const [dotacion, setDotacion] = useState<PrestadorDotacion | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(
    async (signal?: AbortSignal) => {
      setError(null);
      try {
        const res = await fetchPanel(`/api/dotacion/de-contacto/${encodeURIComponent(contactId)}`, { signal });
        const json = await jsonOError<{ dotacion: PrestadorDotacion | null }>(res, "No se pudo cargar la dotación");
        setDotacion(json.dotacion ?? null);
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        setDotacion(null);
        setError(e?.message || "No se pudo cargar la dotación");
      }
    },
    [contactId]
  );

  useEffect(() => {
    const control = new AbortController();
    setDotacion(null);
    cargar(control.signal);
    return () => control.abort();
  }, [cargar]);

  if (error) {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground shadow-sm">
        No se pudo consultar la dotación de este contacto.{" "}
        <button type="button" onClick={() => cargar()} className="cursor-pointer font-medium text-foreground underline">
          Reintentar
        </button>
      </section>
    );
  }
  if (!dotacion) return null;

  const saldo = saldoDotacion(dotacion);
  const pago = estadoPago(dotacion);
  const debeChaleco = !dotacion.activo && !!dotacion.numero_chaleco && !dotacion.chaleco_devuelto;

  return (
    <section aria-labelledby="dotacion-contacto-titulo" className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="grid h-7 w-7 flex-shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <Shirt className="h-4 w-4" />
          </div>
          <h2 id="dotacion-contacto-titulo" className="text-sm font-semibold">Dotación</h2>
          <span className={`${chip} ${dotacion.activo ? TONO.verde : TONO.rojo}`}>{dotacion.activo ? "Activo" : "Inactivo"}</span>
        </div>
        <button
          type="button"
          onClick={() => onAbrir(dotacion.id)}
          className="inline-flex h-8 flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 area-tactil"
        >
          Editar
          <ArrowRight className="h-4 w-4" />
        </button>
      </header>

      <div className="space-y-4 p-5">
        <div
          className={`rounded-lg px-3 py-2.5 ${
            pago === "pagada"
              ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
              : pago === "sin-valor"
                ? "bg-muted/60 text-muted-foreground"
                : "bg-rose-500/10 text-rose-800 dark:text-rose-300"
          }`}
        >
          <p className="text-[12px] font-medium uppercase tracking-wider opacity-80">
            {pago === "pagada" ? "Dotación pagada" : pago === "sin-valor" ? "Sin valor por cobrar" : "Debe de dotación"}
          </p>
          {pago !== "sin-valor" && (
            <p className="text-xl font-semibold tabular-nums">
              {pago === "pagada" ? formatearPesos(dotacion.valor_descontado) : formatearPesos(saldo)}
            </p>
          )}
          {pago !== "sin-valor" && (
            <p className="text-[12px] tabular-nums opacity-80">
              {formatearPesos(dotacion.valor_descontado)} descontados de {formatearPesos(dotacion.valor_total)}
            </p>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Dato etiqueta="Chaleco">
            {dotacion.numero_chaleco ? (
              <>
                <span className="font-medium tabular-nums">{dotacion.numero_chaleco}</span>
                {dotacion.talla_chaleco && <span className="text-muted-foreground"> · talla {dotacion.talla_chaleco}</span>}
                {debeChaleco && <span className={`${chip} ${TONO.ambar} ml-1.5`}>Sin devolver</span>}
              </>
            ) : (
              <span className="text-muted-foreground">No tiene</span>
            )}
          </Dato>
          <Dato etiqueta="Camisa">
            {dotacion.talla_camisa === FALTA_CAMISA ? (
              <span className={`${chip} ${TONO.ambar}`}>Falta camisa</span>
            ) : dotacion.talla_camisa ? (
              <>Talla {dotacion.talla_camisa}</>
            ) : (
              <span className="text-muted-foreground">Sin registrar</span>
            )}
          </Dato>
          <Dato etiqueta="Servicios">
            <span className="font-medium tabular-nums">{serviciosTotales(dotacion)}</span>
          </Dato>
        </dl>

        <div>
          <h3 className="mb-2 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">Descuentos</h3>
          <Movimientos valorTotal={dotacion.valor_total} descuentos={dotacion.descuentos} />
          <p className="mt-2 text-[12px] text-muted-foreground">
            Lo que se retenga en sus cuentas de cobro entra aquí solo cuando la cuenta se aprueba.
          </p>
        </div>
      </div>
    </section>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5 text-foreground break-words">{children}</dd>
    </div>
  );
}
