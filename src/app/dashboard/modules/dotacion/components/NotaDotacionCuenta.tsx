"use client";

import React, { useEffect, useState } from "react";
import { fetchPanel } from "@/lib/fetch-panel";
import type { DotacionDeCuenta } from "@/lib/dotacion";
import { formatearPesos } from "@/lib/rutas-tarifas";

/**
 * Dentro de una cuenta de cobro, junto a «Retener / Descontar»: cuánto debe el
 * prestador de dotación y cuánto le abonó esta cuenta. Si el prestador no tiene
 * dotación (o no hay permiso para verla) no muestra nada.
 */
export default function NotaDotacionCuenta({
  cuentaId, aprobada, retenido, version, aviso,
}: {
  cuentaId: string;
  aprobada: boolean;
  /** Lo que la cuenta tiene hoy en «Retener / Descontar». */
  retenido: number;
  /** Cambia cada vez que se guarda la cuenta, para volver a consultar. */
  version: number;
  /** Si al guardar la cuenta no se pudo actualizar la dotación, el mensaje. */
  aviso?: string | null;
}) {
  const [d, setD] = useState<DotacionDeCuenta | null>(null);

  useEffect(() => {
    const control = new AbortController();
    (async () => {
      try {
        const res = await fetchPanel(`/api/dotacion/de-cuenta/${encodeURIComponent(cuentaId)}`, {
          signal: control.signal,
          cache: "no-store",
        });
        if (!res.ok) {
          setD(null);
          return;
        }
        setD((await res.json())?.dotacion ?? null);
      } catch (e: any) {
        if (e?.name !== "AbortError") setD(null);
      }
    })();
    return () => control.abort();
  }, [cuentaId, version, aprobada]);

  let texto: string | null = null;
  if (d) {
    if (d.registradoAMano != null) {
      texto = `Dotación: esta cuenta ya tiene un descuento de ${formatearPesos(d.registradoAMano)} anotado a mano.`;
    } else if (d.abonado > 0) {
      texto =
        `Dotación: esta cuenta le abonó ${formatearPesos(d.abonado)}. ` +
        (d.saldo > 0 ? `Queda debiendo ${formatearPesos(d.saldo)}.` : "Quedó a paz y salvo.") +
        (d.retenido != null && d.retenido > d.abonado ? " Lo demás retenido no es de dotación." : "");
    } else if (d.saldo > 0) {
      const debe = `Dotación: debe ${formatearPesos(d.saldo)}.`;
      if (d.anterior) {
        // Las cuentas que ya existían cuando empezó el abono automático no suman solas.
        texto = `${debe} Esta cuenta es anterior al abono automático: si le retienes dotación, anótalo a mano en Dotación.`;
      } else if (aprobada) {
        texto = debe + (retenido > 0 ? "" : " Esta cuenta no le retiene nada.");
      } else if (retenido > 0) {
        texto = `${debe} Al aprobar se le abonan ${formatearPesos(Math.min(retenido, d.saldo))}.`;
      } else {
        texto = `${debe} Lo que pongas en «Retener / Descontar» se le abona al aprobar.`;
      }
    }
  }
  if (!texto && !aviso) return null;

  return (
    <span className="flex flex-col gap-0.5 text-right text-xs text-gray-600 dark:text-gray-400">
      {texto && <span>{texto}</span>}
      {aviso && <span className="text-amber-700 dark:text-amber-400">{aviso}</span>}
    </span>
  );
}
