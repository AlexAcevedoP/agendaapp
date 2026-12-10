"use client";

import { Clock, UserCheck } from "lucide-react";
import { fechaConfirmacionTexto } from "@/components/ConfirmacionAsesorias";
import { useEsAsesorias } from "../hooks/useComercialFijo";

type Meta = Record<string, any> | null | undefined;

function detalle(meta: Meta) {
  const cuando = fechaConfirmacionTexto(meta?.fechaConfirmacionCliente);
  return { quien: meta?.confirmadoClientePor || "—", cuando };
}

export function ConfirmacionClienteEnTarjeta({ meta, compacta = false }: { meta: Meta; compacta?: boolean }) {
  const esAsesorias = useEsAsesorias();
  if (!esAsesorias || meta?.confirmadoCliente !== "si") return null;
  const { quien, cuando } = detalle(meta);
  return (
    <div
      className="mt-1 flex w-fit max-w-full items-center gap-1 rounded-md border border-violet-300 bg-violet-50/95 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:border-violet-800 dark:bg-violet-950/70 dark:text-violet-300 movil-md:text-xs"
      title={`Confirmada al cliente por ${quien}${cuando ? ` · ${cuando}` : ""}`}
    >
      <UserCheck className={compacta ? "h-3 w-3 shrink-0 movil-md:h-4 movil-md:w-4" : "h-3.5 w-3.5 shrink-0 movil-md:h-4 movil-md:w-4"} aria-hidden="true" />
      Confirmada al cliente
    </div>
  );
}

export function ConfirmacionClienteEnCelda({ meta }: { meta: Meta }) {
  if (meta?.confirmadoCliente !== "si") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 whitespace-nowrap"
        title="Aún no se ha confirmado al cliente"
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        Pendiente
      </span>
    );
  }
  const { quien, cuando } = detalle(meta);
  return (
    <div className="flex min-w-[160px] max-w-[260px] flex-col items-start gap-1 movil:min-w-0">
      <span
        className="inline-flex max-w-full items-center gap-1 rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300"
        title={`Confirmada al cliente por ${quien}${cuando ? ` · ${cuando}` : ""}`}
      >
        <UserCheck className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate pointer-coarse:whitespace-normal pointer-coarse:break-words">{quien}</span>
      </span>
      {cuando && <span className="text-[11px] opacity-70 whitespace-nowrap">{cuando}</span>}
    </div>
  );
}
