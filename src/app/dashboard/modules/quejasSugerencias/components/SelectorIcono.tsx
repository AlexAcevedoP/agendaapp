"use client";

import React, { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { ICONOS_PQRS, type IconoPqrs } from "@/lib/pqrs/iconos";
import { etiquetaClass } from "../../agendaLogistica/rutas/components/ui";
import IconoPqrsSvg from "./IconoPqrs";

export default function SelectorIcono({
  id,
  valor,
  onCambio,
  permitirNinguno = true,
}: {
  id: string;
  valor: IconoPqrs | null;
  onCambio: (icono: IconoPqrs | null) => void;
  permitirNinguno?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const actual = ICONOS_PQRS.find((i) => i.nombre === valor);

  const elegir = (icono: IconoPqrs | null) => {
    onCambio(icono);
    setAbierto(false);
  };

  return (
    <div>
      <span className={etiquetaClass} id={`${id}-label`}>Ícono</span>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls={`${id}-cuadricula`}
        aria-labelledby={`${id}-label ${id}-actual`}
        className="inline-flex h-10 items-center gap-2.5 rounded-lg border border-input bg-background px-3 text-sm text-foreground hover:bg-muted cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
      >
        <span className="grid h-7 w-7 place-items-center rounded-md bg-muted">
          {valor ? <IconoPqrsSvg nombre={valor} className="h-4 w-4" /> : <X className="h-4 w-4 text-muted-foreground" />}
        </span>
        <span id={`${id}-actual`}>{actual?.label ?? "Sin ícono"}</span>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>

      {abierto && (
        <div
          id={`${id}-cuadricula`}
          role="radiogroup"
          aria-labelledby={`${id}-label`}
          className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 rounded-xl border border-border bg-muted/30 p-2"
        >
          {permitirNinguno && (
            <button
              type="button"
              role="radio"
              aria-checked={valor === null}
              onClick={() => elegir(null)}
              title="Sin ícono"
              aria-label="Sin ícono"
              className={`grid h-11 place-items-center rounded-lg cursor-pointer ${
                valor === null ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <X className="h-5 w-5" />
            </button>
          )}
          {ICONOS_PQRS.map((i) => (
            <button
              key={i.nombre}
              type="button"
              role="radio"
              aria-checked={valor === i.nombre}
              onClick={() => elegir(i.nombre)}
              title={i.label}
              aria-label={i.label}
              className={`grid h-11 place-items-center rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                valor === i.nombre ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
              }`}
            >
              <IconoPqrsSvg nombre={i.nombre} className="h-5 w-5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
