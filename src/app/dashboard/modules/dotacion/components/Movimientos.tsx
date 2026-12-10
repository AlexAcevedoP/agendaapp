"use client";

import React from "react";
import { Loader2, Lock, Trash2 } from "lucide-react";
import { MOTIVO_ANULACION, descuentosConSaldo, type DescuentoDotacion } from "@/lib/dotacion";
import { formatearPesos } from "@/lib/rutas-tarifas";
import { TONO, chip } from "./comunes";

const ORIGEN: Record<DescuentoDotacion["origen"], string> = {
  talentohumano: "Talento Humano",
  manual: "Manual",
  automatico: "Automático",
};

export function fechaCorta(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });
}

/** Lo que se sabe de un descuento, en una línea: cuenta, fecha y quién. */
function detalle(d: DescuentoDotacion): string {
  const partes = [d.cuenta_cobro || "Sin cuenta de cobro"];
  // Los que vinieron de Talento Humano no traían fecha ni autor: solo se sabe la cuenta.
  if (d.origen !== "talentohumano") {
    partes.push(fechaCorta(d.creado_at));
    if (d.creado_por_nombre) partes.push(d.origen === "automatico" ? `aprobó ${d.creado_por_nombre}` : d.creado_por_nombre);
  }
  return partes.filter(Boolean).join(" · ");
}

function comoSeAnulo(d: DescuentoDotacion): string {
  const fecha = fechaCorta(d.anulado_at);
  const quien = d.anulado_por_nombre;
  if (!d.anulado_motivo || d.anulado_motivo === "manual") return `Anulado el ${fecha}${quien ? ` por ${quien}` : ""}`;
  return `Anulado el ${fecha}: ${MOTIVO_ANULACION[d.anulado_motivo].toLowerCase()}${quien ? ` (${quien})` : ""}`;
}

/**
 * Los descuentos de un prestador, que son su historia: de qué cuenta salió cada
 * uno, cuándo, quién y cuánto quedó debiendo después. Los anulados no cuentan,
 * pero se pueden ver con el motivo.
 */
export default function Movimientos({
  valorTotal, descuentos, onAnular, anulando = null, deshabilitado = false,
}: {
  /** Lo que vale la dotación: con él se saca lo que quedó debiendo después de cada descuento. */
  valorTotal: number;
  descuentos: DescuentoDotacion[];
  /** Si se pasa, los descuentos puestos a mano se pueden anular. */
  onAnular?: (d: DescuentoDotacion) => void;
  /** El id del que se está anulando ahora. */
  anulando?: number | null;
  deshabilitado?: boolean;
}) {
  const vigentes = descuentosConSaldo(valorTotal, descuentos);
  const anulados = descuentos.filter((d) => d.anulado_at);

  if (descuentos.length === 0) {
    return <p className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">Todavía no se le ha descontado nada.</p>;
  }

  return (
    <div className="space-y-2">
      {vigentes.length === 0 ? (
        <p className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm text-muted-foreground">No tiene descuentos vigentes.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {vigentes.map(({ descuento: d, saldo }) => (
            <li key={d.id} className="px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold tabular-nums text-foreground">{formatearPesos(d.valor)}</span>
                <span className="flex items-center gap-1">
                  <span className={`${chip} ${d.origen === "automatico" ? TONO.azul : TONO.gris}`}>{ORIGEN[d.origen]}</span>
                  {onAnular &&
                    (d.origen === "automatico" ? (
                      <span
                        className="inline-grid h-8 w-8 place-items-center text-muted-foreground/60"
                        title={`Sigue a la cuenta ${d.cuenta_cobro}: se anula solo si la cuenta se desaprueba o se le quita lo retenido`}
                      >
                        <Lock className="h-4 w-4" aria-hidden />
                        <span className="sr-only">Sigue a la cuenta {d.cuenta_cobro}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAnular(d)}
                        disabled={deshabilitado}
                        aria-label={`Anular el descuento de ${formatearPesos(d.valor)}`}
                        title="Anular"
                        className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 area-tactil"
                      >
                        {anulando === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    ))}
                </span>
              </div>
              <p className="text-muted-foreground break-words">{detalle(d)}</p>
              <p className="text-[12px] tabular-nums text-muted-foreground">
                {saldo > 0 ? `Quedó debiendo ${formatearPesos(saldo)}` : "Quedó a paz y salvo"}
                {d.retenido != null && d.retenido > d.valor && ` · la cuenta retuvo ${formatearPesos(d.retenido)}`}
              </p>
            </li>
          ))}
        </ul>
      )}

      {anulados.length > 0 && (
        <details className="rounded-lg border border-dashed border-border px-3 py-2 text-sm">
          <summary className="cursor-pointer select-none text-muted-foreground hover:text-foreground">
            {anulados.length === 1 ? "1 descuento anulado" : `${anulados.length} descuentos anulados`} (no cuentan)
          </summary>
          <ul className="mt-2 space-y-2">
            {anulados.map((d) => (
              <li key={d.id} className="text-[13px] text-muted-foreground">
                <div className="flex items-center justify-between gap-3">
                  <span className="tabular-nums line-through">{formatearPesos(d.valor)}</span>
                  <span className={`${chip} ${TONO.gris}`}>{ORIGEN[d.origen]}</span>
                </div>
                <p className="break-words">{detalle(d)}</p>
                <p className="text-[12px]">{comoSeAnulo(d)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
