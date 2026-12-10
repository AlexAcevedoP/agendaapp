"use client";

import React from "react";
import { AlertTriangle, PackageSearch } from "lucide-react";
import { TIPO_ACTIVO_ICONS } from "@/app/dashboard/modules/agendaLogistica/inventario/utils/iconosTipoActivo";
import type { TipoActivo } from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";

export type EstadoSemaforo =
  | "disponible"
  | "en_espera"
  | "agotado"
  | "sobrecupo"
  | "sin_equipo";

export interface SemaforoEquipo {
  tipoActivo: TipoActivo;
  etiqueta: string;
  activas: number;
  comprometidas: number;
  tentativas: number;
  libres: number;
  sinReserva: number;
}

export function estadoSemaforo(e: SemaforoEquipo): EstadoSemaforo {
  if (e.activas <= 0) return "sin_equipo";
  if (e.libres < 0) return "sobrecupo";
  if (e.libres === 0) return "agotado";
  if (e.sinReserva > 0) return "disponible";
  return "en_espera";
}

const ORDEN_GRAVEDAD: EstadoSemaforo[] = [
  "sin_equipo",
  "disponible",
  "en_espera",
  "agotado",
  "sobrecupo",
];

export function peorEstado(estados: EstadoSemaforo[]): EstadoSemaforo {
  if (estados.length === 0) return "sin_equipo";
  return estados.reduce((peor, e) =>
    ORDEN_GRAVEDAD.indexOf(e) > ORDEN_GRAVEDAD.indexOf(peor) ? e : peor
  );
}

export const SEMAFORO_META: Record<
  EstadoSemaforo,
  {
    label: string;
    punto: string;
    lampara: string;
    texto: string;
    tarjeta: string;
  }
> = {
  disponible: {
    label: "Disponible",
    punto: "bg-[#0ca30c]",
    lampara:
      "bg-[#0ca30c]/12 dark:bg-[#0ca30c]/25 border-[#0ca30c]/45 dark:border-[#0ca30c]/60",
    texto: "text-green-700 dark:text-green-300",
    tarjeta: "bg-[#0ca30c]/5 dark:bg-[#0ca30c]/10 border-[#0ca30c]/40 dark:border-[#0ca30c]/45",
  },
  en_espera: {
    label: "En espera",
    punto: "bg-[#eda100]",
    lampara:
      "bg-[#eda100]/20 dark:bg-[#c98500]/30 border-[#eda100]/50 dark:border-[#c98500]/60",
    texto: "text-amber-700 dark:text-amber-300",
    tarjeta: "bg-[#eda100]/8 dark:bg-[#c98500]/12 border-[#eda100]/50 dark:border-[#c98500]/50",
  },
  agotado: {
    label: "Sin equipo libre",
    punto: "bg-[#d03b3b]",
    lampara: "bg-[#d03b3b]/15 dark:bg-[#d03b3b]/25 border-[#d03b3b]/50",
    texto: "text-red-700 dark:text-red-300",
    tarjeta: "bg-[#d03b3b]/6 dark:bg-[#d03b3b]/12 border-[#d03b3b]/45",
  },
  sobrecupo: {
    label: "Sobrecupo",
    punto: "bg-[#d03b3b]",
    lampara: "bg-[#d03b3b]/25 dark:bg-[#d03b3b]/35 border-[#d03b3b]/70",
    texto: "text-red-700 dark:text-red-300",
    tarjeta: "bg-[#d03b3b]/12 dark:bg-[#d03b3b]/20 border-[#d03b3b]/60",
  },
  sin_equipo: {
    label: "Sin unidades",
    punto: "bg-muted-foreground/40",
    lampara: "bg-muted border-border",
    texto: "text-muted-foreground",
    tarjeta: "bg-muted/40 border-border",
  },
};

export function cifraSemaforo(
  e: SemaforoEquipo,
  estado: EstadoSemaforo
): { cifra: string; unidad: string } {
  switch (estado) {
    case "disponible":
      return { cifra: String(e.sinReserva), unidad: "sin reserva" };
    case "en_espera":
      return { cifra: String(e.libres), unidad: "libres, ya pedidas" };
    case "agotado":
      return { cifra: "0", unidad: "libres" };
    case "sobrecupo":
      return { cifra: `−${-e.libres}`, unidad: "de más" };
    default:
      return { cifra: "—", unidad: "en bodega" };
  }
}

export function fraseSemaforo(e: SemaforoEquipo, estado: EstadoSemaforo): string {
  const u = (n: number) => `${n} unidad${n === 1 ? "" : "es"}`;
  switch (estado) {
    case "disponible":
      return `${u(e.sinReserva)} no las pide ninguna reserva: se pueden prometer sin pisarle el equipo a otra cotización.`;
    case "en_espera":
      return `Quedan ${u(e.libres)} libres, pero las cotizaciones en espera ya piden ${e.tentativas}. Prometer este equipo es competir con otra cotización de esta lista.`;
    case "agotado":
      return `Las cotizaciones aprobadas se llevan las ${u(e.activas)} de bodega: no queda ninguna libre ese día.`;
    case "sobrecupo":
      return `Ya hay ${u(-e.libres)} prometidas de más para ese día. Se resuelve en Agendas › Logística › Reservas; aprobar más cotizaciones lo empeora.`;
    default:
      return "No hay unidades activas de este tipo en bodega.";
  }
}

function desglose(e: SemaforoEquipo): string {
  return [
    `${e.activas} en bodega`,
    e.comprometidas > 0 ? `${e.comprometidas} ocupadas` : null,
    e.tentativas > 0 ? `${e.tentativas} en espera` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

interface SemaforoEquiposProps {
  equipos: SemaforoEquipo[];
  diaLegible: string;
  seleccionado?: TipoActivo | null;
  onSeleccionar?: (tipo: TipoActivo) => void;
  className?: string;
}

export default function SemaforoEquipos({
  equipos,
  diaLegible,
  seleccionado = null,
  onSeleccionar,
  className = "",
}: SemaforoEquiposProps) {
  if (equipos.length === 0) {
    return (
      <p className="py-4 text-xs text-muted-foreground">
        No hay unidades activas registradas en bodega.
      </p>
    );
  }

  return (
    <ul
      className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-7 gap-2 ${className}`}
      aria-label={`Disponibilidad por tipo de equipo el ${diaLegible}`}
    >
      {equipos.map((equipo) => (
        <li key={equipo.tipoActivo}>
          <TarjetaSemaforo
            equipo={equipo}
            diaLegible={diaLegible}
            seleccionada={seleccionado === equipo.tipoActivo}
            onSeleccionar={onSeleccionar}
          />
        </li>
      ))}
    </ul>
  );
}

function TarjetaSemaforo({
  equipo,
  diaLegible,
  seleccionada,
  onSeleccionar,
}: {
  equipo: SemaforoEquipo;
  diaLegible: string;
  seleccionada: boolean;
  onSeleccionar?: (tipo: TipoActivo) => void;
}) {
  const estado = estadoSemaforo(equipo);
  const meta = SEMAFORO_META[estado];
  const { cifra, unidad } = cifraSemaforo(equipo, estado);
  const Icono = TIPO_ACTIVO_ICONS[equipo.tipoActivo] || PackageSearch;

  const descripcion =
    `${equipo.etiqueta} · ${diaLegible} · ${meta.label}. ` +
    `${fraseSemaforo(equipo, estado)} ${desglose(equipo)}.`;

  const clasesTarjeta =
    "w-full h-full flex flex-col gap-2 rounded-xl border p-2.5 text-left transition " +
    "hover:brightness-95 dark:hover:brightness-125";

  return (
    <button
      type="button"
      onClick={() => onSeleccionar?.(equipo.tipoActivo)}
      title={descripcion}
      aria-label={descripcion}
      aria-pressed={seleccionada}
      className={`${clasesTarjeta} ${meta.tarjeta} ${
        seleccionada ? "ring-2 ring-inset ring-foreground/40" : ""
      }`}
    >
      <div className="flex items-start gap-2">
        <span
          className={`inline-flex w-9 h-9 shrink-0 items-center justify-center rounded-lg border ${meta.lampara} ${meta.texto}`}
          aria-hidden="true"
        >
          <Icono className="w-[18px] h-[18px]" />
        </span>
        <span className="min-w-0 pt-0.5 text-[11px] font-medium text-foreground leading-tight">
          {equipo.etiqueta}
        </span>
      </div>

      <p className="flex items-baseline gap-1.5 leading-none">
        <span className={`text-2xl font-semibold tabular-nums ${meta.texto}`}>{cifra}</span>
        <span className="text-[10px] text-muted-foreground leading-tight">{unidad}</span>
      </p>

      <p className={`flex items-center gap-1.5 text-[11px] font-medium ${meta.texto}`}>
        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.punto}`} aria-hidden="true" />
        {meta.label}
        {estado === "sobrecupo" && (
          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        )}
      </p>

      <p className="text-[10px] text-muted-foreground leading-tight mt-auto">{desglose(equipo)}</p>
    </button>
  );
}

export function TiraDiasSemaforo({
  dias,
  seleccionado,
  hoy,
  onSeleccionar,
}: {
  dias: { dia: string; estado: EstadoSemaforo; etiquetaSemana: string; numero: number }[];
  seleccionado: string;
  hoy: string;
  onSeleccionar: (dia: string) => void;
}) {
  return (
    <div
      className="flex items-center gap-1 overflow-x-auto pb-1"
      role="group"
      aria-label="Día que muestra el semáforo"
    >
      {dias.map(({ dia, estado, etiquetaSemana, numero }) => {
        const activo = dia === seleccionado;
        const meta = SEMAFORO_META[estado];
        return (
          <button
            key={dia}
            type="button"
            onClick={() => onSeleccionar(dia)}
            aria-pressed={activo}
            aria-label={`${etiquetaSemana} ${numero}${dia === hoy ? " (hoy)" : ""}: ${meta.label}`}
            title={`${etiquetaSemana} ${numero}${dia === hoy ? " · hoy" : ""} · ${meta.label}`}
            className={`shrink-0 w-11 rounded-md border px-1 py-1 leading-tight transition-colors pointer-coarse:min-h-11 ${
              activo
                ? "border-foreground/40 bg-muted"
                : "border-border hover:bg-muted/50"
            }`}
          >
            <span className="block text-[9px] text-muted-foreground">{etiquetaSemana}</span>
            <span
              className={`block text-[11px] tabular-nums ${
                dia === hoy ? "font-semibold text-foreground" : "text-muted-foreground"
              }`}
            >
              {numero}
            </span>
            <span
              className={`mx-auto mt-0.5 block w-1.5 h-1.5 rounded-full ${meta.punto}`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}

const ESTADOS_CON_LEYENDA: EstadoSemaforo[] = [
  "disponible",
  "en_espera",
  "agotado",
  "sobrecupo",
];

export function LeyendaSemaforo({
  conteo,
  className = "",
}: {
  conteo?: Partial<Record<EstadoSemaforo, number>>;
  className?: string;
}) {
  return (
    <ul
      className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground ${className}`}
    >
      {ESTADOS_CON_LEYENDA.map((estado) => (
        <li key={estado} className="flex items-center gap-1.5">
          <span
            className={`w-2.5 h-2.5 rounded-full ${SEMAFORO_META[estado].punto}`}
            aria-hidden="true"
          />
          {conteo && (
            <span className="font-medium tabular-nums text-foreground">
              {conteo[estado] || 0}
            </span>
          )}
          {SEMAFORO_META[estado].label}
        </li>
      ))}
    </ul>
  );
}
