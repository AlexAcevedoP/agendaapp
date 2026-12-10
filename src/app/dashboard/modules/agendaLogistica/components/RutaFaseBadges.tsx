"use client";

import React from "react";
import { PackageCheck, PackageOpen } from "lucide-react";
import type { CoberturaFase, CoberturaServicio, Fase } from "@/lib/rutas";

type Estado = "libre" | "asignada" | "hecha" | "novedad";

function estadoDeFase(lista: CoberturaFase[]): Estado {
  if (lista.length === 0) return "libre";
  if (lista.some((f) => f.estado === "novedad")) return "novedad";
  if (lista.some((f) => f.estado === "hecha")) return "hecha";
  return "asignada";
}

const CLASES: Record<Estado, string> = {
  libre: "bg-muted text-muted-foreground ring-border",
  asignada: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-400/30",
  hecha: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-400/30",
  novedad: "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-400/30",
};

const TEXTO: Record<Estado, string> = {
  libre: "sin asignar",
  asignada: "asignada",
  hecha: "hecha",
  novedad: "con novedad",
};

const NOMBRE: Record<Fase, string> = { entrega: "Entrega", recogida: "Recogida" };

function descripcion(fase: Fase, lista: CoberturaFase[]): string {
  const estado = estadoDeFase(lista);
  if (estado === "libre") return `${NOMBRE[fase]}: sin asignar a ninguna ruta`;
  const rutas = lista
    .map((f) => `${f.codigo ?? `#${f.ruta_id}`}${f.conductor_nombre ? ` (${f.conductor_nombre})` : ""}`)
    .join(", ");
  return `${NOMBRE[fase]} ${TEXTO[estado]} · ${rutas}`;
}

function textoVisible(fase: Fase, lista: CoberturaFase[]): string {
  const estado = estadoDeFase(lista);
  return estado === "libre" ? `${NOMBRE[fase]} ${TEXTO[estado]}` : descripcion(fase, lista);
}

export default function RutaFaseBadges({
  cobertura,
  compacto = false,
}: {
  cobertura: CoberturaServicio | null | undefined;
  compacto?: boolean;
}) {
  if (cobertura === null) {
    return (
      <span
        title="Consultando las rutas de este servicio…"
        className={`inline-flex items-center rounded-full ring-1 ring-border bg-muted/50 text-muted-foreground ${
          compacto ? "px-1 py-0 text-[9px]" : "px-1.5 py-0.5 text-[10px]"
        }`}
      >
        Ruta…
      </span>
    );
  }

  const entrega = cobertura?.entrega ?? [];
  const recogida = cobertura?.recogida ?? [];
  const fases: Array<[Fase, CoberturaFase[], typeof PackageCheck]> = [
    ["entrega", entrega, PackageCheck],
    ["recogida", recogida, PackageOpen],
  ];

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {fases.map(([fase, lista, Icono]) => {
        const estado = estadoDeFase(lista);
        return (
          <React.Fragment key={fase}>
            <span
              title={descripcion(fase, lista)}
              className={`inline-flex items-center gap-0.5 rounded-full ring-1 font-medium ${CLASES[estado]} ${
                compacto ? "px-1 py-0 text-[9px] movil-md:hidden" : "px-1.5 py-0.5 text-[10px] pointer-coarse:hidden movil-md:hidden"
              }`}
            >
              <Icono className={compacto ? "h-2.5 w-2.5" : "h-3 w-3"} aria-hidden="true" />
              {compacto ? NOMBRE[fase].slice(0, 3) : `${NOMBRE[fase]} ${TEXTO[estado]}`}
            </span>
            <span
              className={`hidden items-start gap-1 rounded-xl px-1.5 py-0.5 text-[10px] font-medium ring-1 ${CLASES[estado]} ${
                compacto ? "movil-md:inline-flex" : "pointer-coarse:inline-flex movil-md:inline-flex"
              }`}
            >
              <Icono className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="min-w-0">{textoVisible(fase, lista)}</span>
            </span>
          </React.Fragment>
        );
      })}
    </span>
  );
}
