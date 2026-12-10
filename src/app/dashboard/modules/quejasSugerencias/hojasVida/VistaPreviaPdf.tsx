"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { generarPdfHojaDeVida } from "@/lib/hojas-vida/pdf";
import type { CampoHv } from "@/lib/hojas-vida/tipos";
import { botonSecundarioCompacto } from "../../agendaLogistica/rutas/components/ui";
import { fotosEjemplo, respuestasEjemplo, SERVICIO_EJEMPLO } from "./ejemplo";

export default function VistaPreviaPdf({
  titulo,
  logoIzquierdo,
  logoDerecho,
  campos,
}: {
  titulo: string;
  logoIzquierdo: string | null;
  logoDerecho: string | null;
  campos: CampoHv[];
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [generando, setGenerando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const actual = useRef<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    setGenerando(true);
    const t = setTimeout(async () => {
      try {
        const visibles = campos.filter((c) => c.activo);
        const buf = await generarPdfHojaDeVida({
          titulo: titulo || "Hoja de vida sin título",
          logoIzquierdo,
          logoDerecho,
          campos: visibles,
          respuestas: respuestasEjemplo(visibles),
          imagenes: Object.fromEntries(visibles.filter((c) => c.tipo === "imagen").map((c) => [c.clave, fotosEjemplo(c.maxFotos)])),
          fecha: new Date(),
          pie: `COT-${SERVICIO_EJEMPLO.cot} · ${SERVICIO_EJEMPLO.unidad} · Vista previa`,
        });
        if (cancelado) return;
        const nueva = URL.createObjectURL(new Blob([buf], { type: "application/pdf" }));
        if (actual.current) URL.revokeObjectURL(actual.current);
        actual.current = nueva;
        setUrl(nueva);
        setError(null);
      } catch (e) {
        if (!cancelado) setError((e as Error).message || "No se pudo generar el PDF");
      } finally {
        if (!cancelado) setGenerando(false);
      }
    }, 500);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [titulo, logoIzquierdo, logoDerecho, campos]);

  useEffect(
    () => () => {
      if (actual.current) URL.revokeObjectURL(actual.current);
    },
    []
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 movil:flex-wrap">
        <p className="text-[13px] text-muted-foreground">
          {generando ? (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Actualizando…
            </span>
          ) : (
            "Con respuestas de ejemplo, como queda en los informes."
          )}
        </p>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
            <ExternalLink className="h-4 w-4" />
            Ver en grande
          </a>
        )}
      </div>
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      ) : url ? (
        <iframe
          title="Vista previa del PDF"
          src={`${url}#toolbar=0&navpanes=0&view=FitH`}
          className="h-[44rem] w-full rounded-xl border border-border bg-white movil-md:h-[70dvh]"
        />
      ) : (
        <div className="grid h-[44rem] place-items-center rounded-xl border border-border bg-muted/30 movil-md:h-[70dvh]">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
