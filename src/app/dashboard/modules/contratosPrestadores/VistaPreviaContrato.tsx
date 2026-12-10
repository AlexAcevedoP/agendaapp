"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { generarPdfContrato } from "@/lib/contratos-prestadores/pdf";
import type { BloqueContrato, CampoContrato } from "@/lib/contratos-prestadores/tipos";
import { botonSecundarioCompacto } from "../agendaLogistica/rutas/components/ui";

let firmaGuardada: string | null = null;

/** Un garabato para ver dónde queda la firma. */
function firmaDeEjemplo(): string {
  if (firmaGuardada) return firmaGuardada;
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 120;
  const ctx = canvas.getContext("2d")!;
  ctx.strokeStyle = "#1d2a6b";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(20, 82);
  ctx.bezierCurveTo(60, 8, 82, 112, 120, 60);
  ctx.bezierCurveTo(150, 22, 162, 98, 196, 70);
  ctx.bezierCurveTo(230, 44, 252, 92, 290, 54);
  ctx.bezierCurveTo(312, 36, 332, 62, 346, 48);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 98);
  ctx.quadraticCurveTo(200, 84, 330, 94);
  ctx.stroke();
  firmaGuardada = canvas.toDataURL("image/png");
  return firmaGuardada;
}

function valoresDeEjemplo(campos: CampoContrato[]): Record<string, string> {
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  return Object.fromEntries(
    campos.map((c) => [c.clave, c.tipo === "firma" ? firmaDeEjemplo() : c.tipo === "fecha" ? hoy : `[${c.etiqueta}]`])
  );
}

export default function VistaPreviaContrato({ bloques, campos }: { bloques: BloqueContrato[]; campos: CampoContrato[] }) {
  const [conEjemplo, setConEjemplo] = useEstadoSesion("contratos:conEjemplo", true);
  const [url, setUrl] = useState<string | null>(null);
  const [generando, setGenerando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const actual = useRef<string | null>(null);
  const valores = useMemo(() => (conEjemplo ? valoresDeEjemplo(campos) : {}), [conEjemplo, campos]);

  useEffect(() => {
    let cancelado = false;
    setGenerando(true);
    const t = setTimeout(async () => {
      try {
        const buf = await generarPdfContrato({ bloques, campos, valores });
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
  }, [bloques, campos, valores]);

  useEffect(
    () => () => {
      if (actual.current) URL.revokeObjectURL(actual.current);
    },
    []
  );

  return (
    <div className="space-y-2">
      <div className="inline-flex w-full items-center gap-1 rounded-lg border border-border bg-muted p-1" role="tablist" aria-label="Datos en la vista previa">
        {[
          { k: true, t: "Con datos de ejemplo" },
          { k: false, t: "En blanco" },
        ].map((o) => (
          <button
            key={o.t}
            type="button"
            role="tab"
            aria-selected={conEjemplo === o.k}
            onClick={() => setConEjemplo(o.k)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium cursor-pointer pointer-coarse:min-h-11 ${conEjemplo === o.k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {o.t}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 movil:flex-wrap">
        <p className="text-[13px] text-muted-foreground">
          {generando ? (
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Actualizando…
            </span>
          ) : conEjemplo ? (
            "Entre [corchetes], lo que escribe el prestador."
          ) : (
            "Así queda para llenar a mano."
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
          title="Vista previa del contrato"
          src={`${url}#toolbar=0&navpanes=0&view=FitH`}
          className="h-[46rem] w-full rounded-xl border border-border bg-white movil-md:h-[70dvh]"
        />
      ) : (
        <div className="grid h-[46rem] place-items-center rounded-xl border border-border bg-muted/30 movil-md:h-[70dvh]">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
