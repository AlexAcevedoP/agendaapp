"use client";

import React from "react";
import { FileText, Handshake, Layers, Tag, Wrench } from "lucide-react";
import { fechaDelServicio, horaDeTarjeta, type ServicioDelDia, type UnidadDelDia } from "@/lib/servicios-unidad";

export function ChipServiciosUnidad({ cantidad, className = "" }: { cantidad: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-semibold leading-none text-background ${className}`}>
      <Layers className="h-3 w-3" aria-hidden="true" />
      {cantidad} servicios
    </span>
  );
}

function tipoDe(tipo?: string | null) {
  const s = (tipo || "").toLowerCase();
  if (s.includes("reseller")) return "reseller";
  if (s.includes("alquiler")) return "alquiler";
  if (s.includes("servicio")) return "servicio";
  return "otro";
}

function iconoTipo(tipo?: string | null) {
  switch (tipoDe(tipo)) {
    case "reseller": return { Icon: Handshake, className: "text-teal-700 dark:text-teal-300" };
    case "alquiler": return { Icon: FileText, className: "text-stone-700 dark:text-stone-300" };
    case "servicio": return { Icon: Wrench, className: "text-orange-700 dark:text-orange-300" };
    default: return { Icon: Tag, className: "text-foreground" };
  }
}

function nombreTipo(tipo?: string | null) {
  const t = String(tipo ?? "").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Evento";
}

export function resumenServiciosUnidad<E extends ServicioDelDia>(eventos: E[], idDe: (e: E) => string) {
  return eventos.map((e) => `${idDe(e)} ${nombreTipo(e.serviceType)}${e.isSecondConvocation ? " (2da convocatoria)" : ""}`).join(" · ");
}

export interface TagDeUnidad<E> {
  texto: string;
  de: E;
  icono: React.ReactNode;
}

export function TarjetaUnidad<E extends ServicioDelDia>({
  grupo,
  idDe,
  vista,
  clases,
  estilo,
  iconosEnColor = true,
  tagsDe,
  nombreTag = (tag) => tag,
  pintarTags,
  marcaDe,
  detalleDe,
  onAbrir,
  onContextMenuDe,
  accion,
}: {
  grupo: UnidadDelDia<E>;
  idDe: (e: E) => string;
  vista: "semana" | "mes";
  clases: string;
  estilo?: React.CSSProperties;
  iconosEnColor?: boolean;
  tagsDe: (e: E) => string[];
  nombreTag?: (tag: string) => string;
  pintarTags: (tags: TagDeUnidad<E>[]) => React.ReactNode;
  marcaDe?: (e: E) => React.ReactNode;
  detalleDe?: (e: E) => React.ReactNode;
  onAbrir: (e: E) => void;
  onContextMenuDe?: (e: E) => ((ev: React.MouseEvent) => void) | undefined;
  accion?: React.ReactNode;
}) {
  const semana = vista === "semana";
  const principal = grupo.eventos[0];
  const tiposDistintos = new Set(grupo.eventos.map((e) => tipoDe(e.serviceType))).size > 1;

  const listas = grupo.eventos.map((e) => tagsDe(e).map((texto) => ({ texto, de: e })));
  const enOrden = semana
    ? listas.flat()
    : Array.from({ length: Math.max(0, ...listas.map((l) => l.length)) }, (_, i) => listas.map((l) => l[i]).filter(Boolean)).flat();
  const vistos = new Set<string>();
  const tags: TagDeUnidad<E>[] = [];
  for (const { texto, de } of enOrden) {
    if (vistos.has(texto)) continue;
    vistos.add(texto);
    const { Icon } = iconoTipo(de.serviceType);
    tags.push({ texto, de, icono: tiposDistintos ? <Icon className="h-3 w-3 shrink-0" aria-hidden="true" /> : null });
  }

  return (
    <div
      className={`${semana ? "rounded-xl shadow-sm px-3 py-2 hover:brightness-95" : "rounded-lg px-2 py-1 hover:brightness-[.98]"} border cursor-pointer relative overflow-hidden transition ${clases}`}
      style={estilo}
      onClick={() => onAbrir(principal)}
      onContextMenu={onContextMenuDe?.(principal)}
      title={resumenServiciosUnidad(grupo.eventos, idDe)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
        <ChipServiciosUnidad cantidad={grupo.cotizaciones} />
        {grupo.hora && <span className={`whitespace-nowrap opacity-80 ${semana ? "text-xs" : "text-[10px]"}`}>{grupo.hora}</span>}
        {accion}
      </div>
      {grupo.eventos.map((e) => {
        const { Icon, className } = iconoTipo(e.serviceType);
        const suyos = tagsDe(e);
        return (
          <React.Fragment key={e.isSecondConvocation ? `${idDe(e)}-2da` : idDe(e)}>
            <button
              type="button"
              onClick={(ev) => {
                ev.stopPropagation();
                onAbrir(e);
              }}
              onContextMenu={onContextMenuDe?.(e)}
              title={`Abrir ${idDe(e)} · ${nombreTipo(e.serviceType)}${suyos.length ? ` · ${suyos.map(nombreTag).join(", ")}` : ""}`}
              className={`mt-1 flex w-full min-w-0 flex-wrap items-center gap-x-1 text-left text-[11px] font-semibold leading-tight cursor-pointer hover:underline ${e.isSecondConvocation ? "text-red-700" : ""} pointer-coarse:min-h-8`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${e.isSecondConvocation ? "text-red-600" : iconosEnColor ? className : ""}`} aria-hidden="true" />
              <span className="whitespace-nowrap">{idDe(e)}</span>
              {e.isSecondConvocation && <span className="shrink-0 text-red-600">2da</span>}
              {marcaDe?.(e)}
              {!grupo.hora && <span className="ml-auto shrink-0 whitespace-nowrap pl-1 text-[10px] font-normal opacity-80">{horaDeTarjeta(e)}</span>}
            </button>
            {detalleDe?.(e)}
          </React.Fragment>
        );
      })}
      <div className={`mt-1 ${semana ? "text-xs leading-snug" : "text-[11px] leading-tight line-clamp-2 movil-md:line-clamp-none"} ${principal.isSecondConvocation ? "text-red-600" : ""}`}>
        {grupo.unidad}
      </div>
      {tags.length > 0 && pintarTags(tags)}
    </div>
  );
}

export function GrupoUnidad({
  unidad,
  cotizaciones,
  hora,
  resumen,
  children,
}: {
  unidad: string;
  cotizaciones: number;
  hora?: string;
  resumen?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border-2 border-foreground/15 bg-muted/50 p-1.5" title={resumen}>
      <div className="px-1.5 pt-1 mb-1.5">
        <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <ChipServiciosUnidad cantidad={cotizaciones} />
          {hora && <span className="whitespace-nowrap text-xs text-muted-foreground">{hora}</span>}
        </span>
        <span className="mt-1 block text-sm font-bold">{unidad}</span>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function horaDe(e: ServicioDelDia) {
  const fecha = fechaDelServicio(e);
  return fecha ? fecha.toLocaleTimeString("en-US", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit", hour12: true }) : "";
}

export function SelectorServiciosUnidad<E extends ServicioDelDia>({
  servicios,
  actual,
  idDe,
  onElegir,
}: {
  servicios: E[];
  actual: E;
  idDe: (e: E) => string;
  onElegir: (e: E) => void;
}) {
  const esActual = (e: E) => idDe(e) === idDe(actual) && !!e.isSecondConvocation === !!actual.isSecondConvocation;
  const cotizaciones = new Set(servicios.map(idDe)).size;
  const fecha = fechaDelServicio(actual);
  const dia = fecha
    ? fecha.toLocaleDateString("es-CO", { timeZone: "America/Bogota", weekday: "long", day: "numeric", month: "long" }).replace(",", "")
    : "";

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-6 py-3 pointer-coarse:gap-y-5 movil-md:px-4">
      <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <Layers className="h-4 w-4" aria-hidden="true" />
        Esta unidad tiene {cotizaciones} servicios{dia ? ` el ${dia}` : ""}:
      </span>
      {servicios.map((e) => {
        const activo = esActual(e);
        const { Icon, className } = iconoTipo(e.serviceType);
        const hora = horaDe(e);
        const tags: string[] = Array.isArray(e.meta?.tags) ? e.meta!.tags : [];
        return (
          <button
            key={`${idDe(e)}${e.isSecondConvocation ? "-2da" : ""}`}
            type="button"
            onClick={() => !activo && onElegir(e)}
            aria-pressed={activo}
            title={activo ? "La que estás viendo" : `Ver ${idDe(e)}${tags.length ? ` · ${tags.join(", ")}` : ""}`}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
              activo
                ? "cursor-default border-foreground bg-foreground font-semibold text-background"
                : "cursor-pointer border-border bg-card text-foreground hover:bg-muted"
            } area-tactil`}
          >
            <Icon className={`h-3.5 w-3.5 ${activo ? "" : className}`} aria-hidden="true" />
            <span>{nombreTipo(e.serviceType)}</span>
            <span className="opacity-50">·</span>
            <span>{idDe(e)}</span>
            {hora && (
              <>
                <span className="opacity-50">·</span>
                <span>{hora}</span>
              </>
            )}
            {e.isSecondConvocation && <span className={activo ? "" : "font-semibold text-red-600"}>2da</span>}
          </button>
        );
      })}
    </div>
  );
}
