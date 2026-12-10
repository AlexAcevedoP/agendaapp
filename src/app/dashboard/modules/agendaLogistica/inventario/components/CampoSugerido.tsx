"use client";

import React, { useId, useMemo, useState } from "react";
import { Copy, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizarTexto, type ValorFrecuente } from "../types/ficha";
import { inputClass, textareaClass } from "./formStyles";

export type MarcaCampo = "copiado" | "habitual";

export interface Atajo {
  texto: string;
  valor: string;
  detalle?: string;
}

const MAX_OPCIONES = 6;

export const claseMarcada = "border-sky-300 bg-sky-50 dark:border-sky-800 dark:bg-sky-950/40";

export function EtiquetaMarca({ marca, className }: { marca: MarcaCampo; className?: string }) {
  const Icono = marca === "copiado" ? Copy : Sparkles;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[10px] font-medium text-sky-700 dark:text-sky-300 pointer-events-none",
        className
      )}
    >
      <Icono className="w-3 h-3" />
      {marca}
    </span>
  );
}

function Resaltado({ texto, busqueda }: { texto: string; busqueda: string }) {
  const i = busqueda ? texto.toLowerCase().indexOf(busqueda.toLowerCase()) : -1;
  if (i < 0) return <>{texto}</>;
  return (
    <>
      {texto.slice(0, i)}
      <b className="font-semibold">{texto.slice(i, i + busqueda.length)}</b>
      {texto.slice(i + busqueda.length)}
    </>
  );
}

interface CampoSugeridoProps {
  value: string;
  onChange: (valor: string) => void;
  opciones?: ValorFrecuente[];
  atajos?: Atajo[];
  marca?: MarcaCampo;
  multilinea?: boolean;
  placeholder?: string;
  maxLength?: number;
  encabezado: string;
  ariaLabel: string;
}

export default function CampoSugerido({
  value,
  onChange,
  opciones = [],
  atajos = [],
  marca,
  multilinea,
  placeholder,
  maxLength,
  encabezado,
  ariaLabel,
}: CampoSugeridoProps) {
  const idLista = useId();
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);

  const busqueda = value.trim();
  const coincidencias = useMemo(() => {
    const q = normalizarTexto(busqueda);
    const lista = q
      ? opciones.filter((o) => {
          const n = normalizarTexto(o.valor);
          return n !== q && n.includes(q);
        })
      : opciones;
    return lista.slice(0, MAX_OPCIONES);
  }, [busqueda, opciones]);

  const visible = abierto && coincidencias.length > 0;
  const elegir = (valor: string) => {
    onChange(valor);
    setAbierto(false);
    setActivo(-1);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!coincidencias.length) return;
      e.preventDefault();
      setAbierto(true);
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setActivo((i) => (i + paso + coincidencias.length) % coincidencias.length);
    } else if (e.key === "Enter" && visible && activo >= 0) {
      e.preventDefault();
      elegir(coincidencias[activo].valor);
    } else if (e.key === "Escape" && visible) {
      e.preventDefault();
      e.stopPropagation();
      setAbierto(false);
    }
  };

  const atajosVisibles = !busqueda ? atajos : [];

  return (
    <div>
      <div className="relative">
        {multilinea ? (
          <textarea
            className={cn(textareaClass, marca && claseMarcada)}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            maxLength={maxLength}
            aria-label={ariaLabel}
          />
        ) : (
          <input
            className={cn(inputClass, marca && claseMarcada, marca && "pr-24")}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setAbierto(true);
              setActivo(-1);
            }}
            onFocus={() => busqueda && setAbierto(true)}
            onBlur={() => setAbierto(false)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            maxLength={maxLength}
            autoComplete="off"
            role="combobox"
            aria-label={ariaLabel}
            aria-autocomplete="list"
            aria-expanded={visible}
            aria-controls={idLista}
            aria-activedescendant={visible && activo >= 0 ? `${idLista}-${activo}` : undefined}
          />
        )}
        {marca && (
          <EtiquetaMarca
            marca={marca}
            className={cn("absolute right-2.5", multilinea ? "top-2" : "top-1/2 -translate-y-1/2")}
          />
        )}
        {visible && (
          <div
            id={idLista}
            role="listbox"
            className="absolute z-30 left-0 right-0 mt-1 rounded-md border border-border bg-popover shadow-lg py-1 max-h-64 overflow-y-auto"
          >
            <p className="px-3 pt-1 pb-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">{encabezado}</p>
            {coincidencias.map((o, i) => (
              <div
                key={o.valor}
                id={`${idLista}-${i}`}
                role="option"
                aria-selected={i === activo}
                onMouseDown={(e) => {
                  e.preventDefault();
                  elegir(o.valor);
                }}
                onMouseEnter={() => setActivo(i)}
                className={cn(
                  "flex items-center gap-3 px-3 py-1.5 text-sm cursor-pointer pointer-coarse:py-2.5",
                  i === activo && "bg-muted"
                )}
              >
                <span className="min-w-0 flex-1 truncate" title={o.valor}>
                  <Resaltado texto={o.valor} busqueda={busqueda} />
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {o.unidades} {o.unidades === 1 ? "unidad" : "unidades"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {atajosVisibles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {atajosVisibles.map((a) => (
            <button
              key={a.texto + a.valor}
              type="button"
              onClick={() => elegir(a.valor)}
              title={a.valor}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs text-foreground hover:bg-muted cursor-pointer pointer-coarse:py-2"
            >
              <span className="truncate">{a.texto}</span>
              {a.detalle && <span className="shrink-0 text-muted-foreground">· {a.detalle}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
