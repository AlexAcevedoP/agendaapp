"use client";

import { Check, CircleCheck, TriangleAlert } from "lucide-react";
import { COLUMNAS_COMERCIAL_FIJAS, COMERCIAL_BASE } from "@/lib/checklist";
import { useItemsComercial } from "../hooks/useChecklist";
import { useComercialFijo, useEsAsesorias } from "../hooks/useComercialFijo";
import { iconoComercial } from "../utils/checklist";

function useFijos(cotizacion: unknown) {
  const activo = useEsAsesorias();
  const marcas = useComercialFijo(cotizacion, activo);
  const items = useItemsComercial();
  if (!marcas) return null;
  return COLUMNAS_COMERCIAL_FIJAS.map((columna) => {
    const item = items.find((i) => i.columna === columna) ?? COMERCIAL_BASE.find((i) => i.columna === columna)!;
    return { columna, nombre: item.nombre, Icono: iconoComercial(item), marcado: marcas[columna] === true };
  });
}

export function ComercialEnTarjeta({ cotizacion, compacta = false }: { cotizacion: unknown; compacta?: boolean }) {
  const fijos = useFijos(cotizacion);
  if (!fijos) return null;
  const faltan = fijos.filter((f) => !f.marcado).map((f) => f.nombre);
  if (faltan.length === 0) {
    return (
      <div
        className={`${compacta ? "mt-1" : "mt-1.5"} inline-flex max-w-full items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50/95 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 movil-md:text-xs`}
      >
        <CircleCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Comercial completo
      </div>
    );
  }
  if (compacta) {
    return (
      <div className="mt-1 flex items-start gap-1 rounded-md border border-amber-300 bg-amber-50/95 px-1.5 py-0.5 text-[10px] leading-snug text-amber-900 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200 movil-md:text-xs">
        <TriangleAlert className="mt-px h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <span>
          <span className="font-semibold">Falta:</span> {faltan.join(" · ")}
        </span>
      </div>
    );
  }
  return (
    <div className="mt-1.5 rounded-md border border-amber-300 bg-amber-50/95 px-1.5 py-1 text-[10px] leading-snug text-amber-900 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-200 movil-md:px-2.5 movil-md:py-2 movil-md:text-xs">
      <div className="flex items-center gap-1 font-semibold">
        <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400 movil-md:h-4 movil-md:w-4" aria-hidden="true" />
        Falta en Comercial
      </div>
      <div className="mt-0.5">{faltan.join(" · ")}</div>
    </div>
  );
}

export function ComercialEnCelda({ cotizacion }: { cotizacion: unknown }) {
  const fijos = useFijos(cotizacion);
  if (!fijos) return <span className="text-muted-foreground text-xs">Cargando...</span>;
  const faltan = fijos.filter((f) => !f.marcado).map((f) => f.nombre);
  return (
    <div className="flex min-w-[260px] flex-col gap-1 movil-md:min-w-0 movil-md:items-end">
      <div className="flex flex-wrap gap-1 movil-md:justify-end">
        {fijos.map(({ columna, nombre, Icono, marcado }) => (
          <span
            key={columna}
            title={`${nombre}: ${marcado ? "marcado" : "falta"}`}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium movil-md:text-xs ${marcado ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300" : "border-dashed border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"}`}
          >
            {marcado ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Icono className="h-3.5 w-3.5" aria-hidden="true" />}
            {nombre}
          </span>
        ))}
      </div>
      {faltan.length === 0 ? (
        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Completo</span>
      ) : (
        <span className="text-[11px] leading-snug text-amber-800 dark:text-amber-300 movil-md:text-right">Falta: {faltan.join(", ")}</span>
      )}
    </div>
  );
}
