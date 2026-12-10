"use client";

import React, { useEffect, useRef } from "react";
import { Check, Loader2, PaintBucket, Settings2, X } from "lucide-react";
import { estiloTagLogistica, mismoTagLogistica, usaTagLogistica, type UsoTagLogistica } from "@/lib/logistica-tags";
import {
  abrirGestionTagsLogistica,
  buscarTagLogistica,
  useCatalogoLogistica,
  type CatalogoLogistica,
} from "../hooks/useCatalogoLogistica";

const NEUTRO = "bg-muted text-foreground border-border";

export function rellenoTagLogistica(
  catalogo: CatalogoLogistica,
  token: string | null | undefined,
  sinColor: string
): { className: string; style?: React.CSSProperties } {
  if (!token) return { className: sinColor };
  const tag = buscarTagLogistica(catalogo, token);
  if (tag) return { className: "", style: estiloTagLogistica(tag) };
  return { className: catalogo.cargado ? NEUTRO : sinColor };
}

export function LogisticaTagBadge({ name, className = "", icono }: { name: string; className?: string; icono?: React.ReactNode }) {
  const tag = buscarTagLogistica(useCatalogoLogistica(), name);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${tag ? "" : NEUTRO} ${className}`}
      style={tag ? estiloTagLogistica(tag) : undefined}
    >
      {icono}
      {tag?.nombre ?? name}
    </span>
  );
}

export function LogisticaTagsPicker({
  selected,
  onToggle,
  uso = "columna",
}: {
  selected: string[];
  onToggle: (clave: string) => void;
  uso?: UsoTagLogistica;
}) {
  const catalogo = useCatalogoLogistica();
  if (!catalogo.cargado) {
    return catalogo.error ? (
      <p className="text-xs text-red-600">{catalogo.error}</p>
    ) : (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Cargando tags…
      </div>
    );
  }

  const marcado = (clave: string) => selected.some((s) => mismoTagLogistica(s, clave));
  const visibles = catalogo.tags.filter((t) => usaTagLogistica(t, uso) || marcado(t.clave));
  const sueltos = selected.filter((s) => !buscarTagLogistica(catalogo, s));
  const base = "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3.5 pointer-coarse:text-sm";

  return (
    <div className="flex flex-wrap gap-2">
      {visibles.map((t) => {
        const isOn = marcado(t.clave);
        return (
          <button
            key={t.id}
            type="button"
            onClick={(e) => { e.stopPropagation(); onToggle(t.clave); }}
            aria-pressed={isOn}
            className={`${base} ${isOn ? "ring-2 ring-offset-1 ring-foreground/40 opacity-100" : "opacity-50 hover:opacity-90"}`}
            style={estiloTagLogistica(t)}
            title={isOn ? `Quitar "${t.nombre}"` : `Agregar "${t.nombre}"`}
          >
            {isOn && <Check className="w-3 h-3" />}
            {t.nombre}
          </button>
        );
      })}
      {sueltos.map((s) => (
        <button
          key={`suelto-${s}`}
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggle(s); }}
          aria-pressed
          className={`${base} ${NEUTRO} ring-2 ring-offset-1 ring-foreground/40`}
          title={`"${s}" ya no está en el catálogo. Clic para quitarlo`}
        >
          <Check className="w-3 h-3" />
          {s}
        </button>
      ))}
      {visibles.length === 0 && sueltos.length === 0 && (
        <span className="text-xs text-muted-foreground">
          No hay tags para {uso === "fila" ? "colorear filas" : "la columna"} todavía.
        </span>
      )}
    </div>
  );
}

export function LogisticaTagsPopover({
  x,
  y,
  selected,
  onToggle,
  onClose,
  title = "Tags Logística",
  uso = "columna",
  colorFila,
}: {
  x: number;
  y: number;
  selected: string[];
  onToggle: (clave: string) => void;
  onClose: () => void;
  title?: string;
  uso?: UsoTagLogistica;
  colorFila?: { seleccionado: string | null; onElegir: (clave: string | null) => void; titulo?: string };
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const maxLeft = typeof window !== 'undefined' ? window.innerWidth - 340 : x;
  const left = Math.max(8, Math.min(x, maxLeft));
  const maxTop = typeof window !== 'undefined' ? window.innerHeight - (colorFila ? 500 : 400) : y;
  const top = Math.max(8, Math.min(y, maxTop));

  return (
    <div className="fixed inset-0 z-[60] movil:bg-black/40">
      <div
        ref={ref}
        className={`absolute flex w-[320px] ${colorFila ? "max-h-[480px] hoja:max-h-[min(480px,calc(100dvh_-_1rem))]" : "max-h-[380px] hoja:max-h-[min(380px,calc(100dvh_-_1rem))]"} flex-col rounded-xl border border-border bg-card shadow-2xl movil:left-0! movil:right-0 movil:top-auto! movil:bottom-0 movil:w-auto movil:max-h-[85dvh] movil:rounded-b-none movil:border-x-0 movil:border-b-0`}
        style={{ left, top }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-3 pt-3 pb-2 pointer-coarse:pt-1.5 pointer-coarse:pb-0.5 pointer-coarse:pr-1">
          <span className="text-sm font-semibold text-foreground">{title}</span>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-sm px-1 pointer-coarse:inline-flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center pointer-coarse:text-base"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 movil:overscroll-contain">
          {colorFila && <p className="mb-1.5 text-xs font-medium text-muted-foreground">Etiquetas</p>}
          <LogisticaTagsPicker selected={selected} onToggle={onToggle} uso={uso} />
          {colorFila && (
            <SelectorColorFila
              className="mt-3 border-t border-border pt-3"
              titulo={colorFila.titulo}
              seleccionado={colorFila.seleccionado}
              onElegir={colorFila.onElegir}
            />
          )}
        </div>
        <div className="border-t border-border px-3 py-2 pointer-coarse:py-0.5">
          <button
            type="button"
            onClick={() => { onClose(); abrirGestionTagsLogistica(colorFila ? undefined : uso); }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-1 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:px-2 pointer-coarse:text-sm"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Gestionar tags
          </button>
        </div>
      </div>
    </div>
  );
}

export function SelectorColorFila({
  seleccionado,
  onElegir,
  titulo = "Color de la fila",
  className = "",
}: {
  seleccionado: string | null;
  onElegir: (clave: string | null) => void;
  titulo?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <PaintBucket className="h-3.5 w-3.5" />
          {titulo}
        </span>
        {seleccionado && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onElegir(null); }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:px-2.5"
          >
            <X className="h-3 w-3" />
            Quitar color
          </button>
        )}
      </div>
      <LogisticaTagsPicker
        selected={seleccionado ? [seleccionado] : []}
        onToggle={(clave) => onElegir(mismoTagLogistica(clave, seleccionado) ? null : clave)}
        uso="fila"
      />
    </div>
  );
}
