"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Filter, Loader2, X } from "lucide-react";
import { estiloTagLogistica, mismoTagLogistica, type TagLogistica } from "@/lib/logistica-tags";
import { buscarTagLogistica, useCatalogoLogistica } from "../hooks/useCatalogoLogistica";

export default function FiltroTagsLogistica({
  seleccionados,
  onCambiar,
}: {
  seleccionados: string[];
  onCambiar: (claves: string[]) => void;
}) {
  const catalogo = useCatalogoLogistica();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!catalogo.cargado || seleccionados.length === 0) return;
    const vigentes = seleccionados.filter((s) => buscarTagLogistica(catalogo, s));
    if (vigentes.length !== seleccionados.length) onCambiar(vigentes);
  }, [catalogo, seleccionados, onCambiar]);

  useEffect(() => {
    if (!abierto) return;
    const alPresionar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("mousedown", alPresionar);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("mousedown", alPresionar);
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  const marcado = (clave: string) => seleccionados.some((s) => mismoTagLogistica(s, clave));
  const alternar = (clave: string) =>
    onCambiar(marcado(clave) ? seleccionados.filter((s) => !mismoTagLogistica(s, clave)) : [...seleccionados, clave]);
  const elegidos = seleccionados.map((s) => buscarTagLogistica(catalogo, s)).filter((t): t is TagLogistica => !!t);
  const activo = elegidos.length > 0;

  return (
    <div ref={ref} className="relative movil-md:w-full">
      <div
        className={`flex h-10 items-stretch overflow-hidden rounded-md border text-sm pointer-coarse:h-11 ${
          activo ? "border-primary/50 bg-primary/5" : "border-input bg-background"
        }`}
      >
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          className="flex cursor-pointer items-center gap-2 whitespace-nowrap px-3 text-foreground hover:bg-muted movil-md:min-w-0 movil-md:flex-1 movil-md:justify-center"
          title="Mostrar solo los servicios que tengan ciertos tags"
        >
          <Filter className="h-4 w-4" />
          {activo ? (
            <span className="flex items-center gap-1">
              {elegidos.slice(0, 2).map((t) => (
                <span
                  key={t.id}
                  className="max-w-[9rem] truncate rounded-full border px-2 py-0.5 text-[11px] font-medium"
                  style={estiloTagLogistica(t)}
                >
                  {t.nombre}
                </span>
              ))}
              {elegidos.length > 2 && (
                <span className="text-xs text-muted-foreground">+{elegidos.length - 2}</span>
              )}
            </span>
          ) : (
            "Filtrar por tag"
          )}
          <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${abierto ? "rotate-180" : ""}`} />
        </button>
        {activo && (
          <button
            type="button"
            onClick={() => onCambiar([])}
            aria-label="Quitar el filtro de tags"
            title="Quitar el filtro"
            className="flex cursor-pointer items-center border-l border-primary/30 px-2 text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:px-3.5"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {abierto && (
        <div className="absolute right-0 top-full z-50 mt-1 w-[320px] rounded-xl border border-border bg-card p-3 shadow-2xl movil-md:left-0 movil-md:w-auto">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">Filtrar por tag</span>
            {activo && (
              <button
                type="button"
                onClick={() => onCambiar([])}
                className="cursor-pointer rounded-md px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:px-3"
              >
                Limpiar
              </button>
            )}
          </div>
          {!catalogo.cargado ? (
            catalogo.error ? (
              <p className="text-xs text-red-600">{catalogo.error}</p>
            ) : (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Cargando tags…
              </div>
            )
          ) : catalogo.tags.length === 0 ? (
            <p className="text-xs text-muted-foreground">Todavía no hay tags.</p>
          ) : (
            <div className="flex max-h-[300px] flex-wrap gap-2 overflow-y-auto hoja:max-h-[min(300px,40dvh)]">
              {catalogo.tags.map((t) => {
                const on = marcado(t.clave);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => alternar(t.clave)}
                    aria-pressed={on}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-all pointer-coarse:min-h-11 pointer-coarse:px-3.5 pointer-coarse:text-sm ${
                      on ? "ring-2 ring-foreground/40 ring-offset-1" : "opacity-50 hover:opacity-90"
                    }`}
                    style={estiloTagLogistica(t)}
                  >
                    {on && <Check className="h-3 w-3" />}
                    {t.nombre}
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Muestra los servicios que tengan cualquiera de los tags elegidos, en la columna o como color de fila.
          </p>
        </div>
      )}
    </div>
  );
}
