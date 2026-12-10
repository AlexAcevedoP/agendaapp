"use client";

import React, { useId, useState } from "react";
import { AlertTriangle, Check, CircleCheck, ExternalLink, MapPin, Navigation, Pencil, Search, Undo2 } from "lucide-react";

import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { formatearDistancia } from "@/lib/ubicacion";
import type { RespuestaServicio } from "@/lib/ubicacion-db";

/** Se dispara al confirmar o cambiar la ubicación de un servicio, para que las demás vistas abiertas recalculen. */
export const EVENTO_UBICACION_SERVICIO = "candelario:ubicacion-servicio";

export function avisarCambioUbicacion(cot: string, ubicacion: RespuestaServicio) {
  window.dispatchEvent(new CustomEvent(EVENTO_UBICACION_SERVICIO, { detail: { cot, ubicacion } }));
}

const boton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40";
const botonSecundario = `${boton} border border-border bg-background hover:bg-muted`;
const botonPrincipal = `${boton} bg-emerald-600 text-white hover:bg-emerald-700`;
const botonTexto = `${boton} text-muted-foreground hover:text-foreground`;

function fechaCorta(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("es-CO", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "America/Bogota",
      });
}

/**
 * El punto del servicio contra el que se mide la distancia de cada operario.
 * Por defecto es la dirección del cliente en Alegra; RH puede confirmarla o
 * poner otra. Al guardar, el padre vuelve a pedir la lista y las distancias se
 * actualizan sin recargar la página.
 */
export function UbicacionServicio({
  cot,
  ubicacion,
  editable,
  onCambio,
  compacto = false,
}: {
  cot: string;
  /** `undefined` mientras carga. */
  ubicacion: RespuestaServicio | null | undefined;
  editable: boolean;
  onCambio: (nueva: RespuestaServicio) => void;
  /** Para paneles angostos (vista de día): los botones van uno debajo del otro. */
  compacto?: boolean;
}) {
  const id = useId();
  const [editando, setEditando] = useState(false);
  const [enlace, setEnlace] = useState("");
  const [guardando, setGuardando] = useState<null | "confirmar" | "poner" | "quitar">(null);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (accion: "confirmar" | "poner" | "quitar") => {
    setGuardando(accion);
    setError(null);
    try {
      const res =
        accion === "quitar"
          ? await fetchPanel(`/api/candelario/servicio/ubicacion?cot=${encodeURIComponent(cot)}`, { method: "DELETE" })
          : await fetchPanel("/api/candelario/servicio/ubicacion", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(accion === "confirmar" ? { cot, confirmar: true } : { cot, enlace }),
            });
      const json = await jsonOError<{ data: RespuestaServicio }>(res, "No se pudo guardar la ubicación del servicio");
      onCambio(json.data);
      avisarCambioUbicacion(cot, json.data);
      setEditando(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(null);
    }
  };

  if (ubicacion === undefined) {
    return (
      <div className="rounded-lg border border-border px-3 py-2.5 text-sm text-muted-foreground animate-pulse">
        Cargando la ubicación del servicio…
      </div>
    );
  }

  const fuente = ubicacion?.fuente ?? null;
  const direccion = ubicacion?.direccion ?? null;
  const busqueda = ubicacion?.busqueda ?? null;
  const filaBotones = compacto
    ? "grid grid-cols-1 gap-2 *:w-full"
    : "flex flex-wrap items-center gap-2 max-sm:grid max-sm:w-full max-sm:grid-cols-1";

  if (editando) {
    return (
      <div className="rounded-lg border-2 border-primary/40 bg-background p-3 space-y-2">
        <label htmlFor={`${id}-enlace`} className="block text-xs font-medium text-foreground">
          Ubicación del servicio en Google Maps
        </label>
        {direccion && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
            <span>
              Dirección del servicio: <span className="text-foreground">{direccion}</span>
            </span>
          </p>
        )}
        <input
          id={`${id}-enlace`}
          type="text"
          inputMode="url"
          autoFocus
          value={enlace}
          maxLength={2000}
          onChange={(e) => {
            setEnlace(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && enlace.trim()) {
              e.preventDefault();
              enviar("poner");
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setEditando(false);
            }
          }}
          placeholder="https://maps.app.goo.gl/…  o  6.2442, -75.5812"
          className="w-full border rounded-lg px-3 py-2 text-sm bg-background pointer-coarse:min-h-11"
          aria-invalid={!!error}
          aria-describedby={`${id}-ayuda`}
        />
        <p id={`${id}-ayuda`} className="text-xs text-muted-foreground">
          Busca el sitio en Google Maps, toca <strong className="font-medium text-foreground">Compartir</strong> y pega
          aquí el enlace.
        </p>
        {error && (
          <p className="flex items-start gap-1.5 text-sm font-medium text-red-600 dark:text-red-400" role="alert">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            {error}
          </p>
        )}
        <div className={compacto ? "grid grid-cols-1 gap-2" : "flex flex-wrap items-center justify-between gap-2 max-sm:grid max-sm:grid-cols-1"}>
          {busqueda ? (
            <a href={busqueda} target="_blank" rel="noopener noreferrer" className={botonSecundario}>
              <Search className="h-4 w-4" />
              Buscar la dirección en Google Maps
              <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          ) : (
            <span />
          )}
          <div className={compacto ? "grid grid-cols-2 gap-2" : "flex gap-2 max-sm:grid max-sm:grid-cols-2"}>
            <button type="button" className={botonTexto} onClick={() => setEditando(false)} disabled={!!guardando}>
              Cancelar
            </button>
            <button type="button" className={botonPrincipal} onClick={() => enviar("poner")} disabled={!!guardando || !enlace.trim()}>
              <Check className="h-4 w-4" />
              {guardando === "poner" ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const enRutas = ubicacion?.confirmadaEnRutas ?? null;
  const porRutas = fuente === "cliente" && !!enRutas;
  const tono =
    fuente === "vinculada" || fuente === "confirmada" || porRutas
      ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/20"
      : fuente === "cliente"
        ? "border-sky-300 bg-sky-50/70 dark:border-sky-800 dark:bg-sky-950/20"
        : "border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/20";

  const chip =
    fuente === "confirmada" || porRutas
      ? { texto: "Confirmada", clase: "bg-emerald-600 text-white", Icono: CircleCheck }
      : fuente === "vinculada"
        ? { texto: "Ubicación puesta", clase: "bg-emerald-600 text-white", Icono: CircleCheck }
        : fuente === "cliente"
          ? { texto: "Por defecto", clase: "bg-sky-600/10 text-sky-800 dark:text-sky-300 ring-1 ring-sky-400/40", Icono: MapPin }
          : { texto: "Sin punto en el mapa", clase: "bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-1 ring-amber-400/40", Icono: AlertTriangle };

  const quien = [ubicacion?.actualizadaPor && `por ${ubicacion.actualizadaPor}`, fechaCorta(ubicacion?.actualizadaAt ?? null)]
    .filter(Boolean)
    .join(" · ");
  const detalle =
    fuente === "confirmada"
      ? `Confirmada ${quien}`.trim()
      : fuente === "vinculada"
        ? `Puesta ${quien}`.trim()
        : porRutas && enRutas
          ? `Confirmada en Rutas${enRutas.por ? ` por ${enRutas.por}` : ""} · ${fechaCorta(enRutas.at)}`
        : fuente === "cliente"
          ? "Tomada de la dirección del cliente en Alegra. Confírmala o pon otra si el servicio es en otro sitio."
          : "La dirección no tiene punto en el mapa. Pon la ubicación para ver primero a los más cercanos.";

  return (
    <div className={`rounded-lg border px-3 py-2.5 ${tono}`}>
      <div className={compacto ? "space-y-2" : "flex flex-wrap items-start justify-between gap-x-3 gap-y-2"}>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ubicación del servicio</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${chip.clase}`}>
              <chip.Icono className="h-3 w-3" />
              {chip.texto}
            </span>
          </div>
          <p className="flex items-start gap-1.5 text-sm">
            <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5 text-muted-foreground" />
            <span className={`break-words ${direccion ? "font-medium text-foreground" : "text-muted-foreground"}`}>
              {direccion || "Sin dirección registrada"}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">{detalle}</p>
          {enRutas && !fuente && (
            <p className="flex items-start gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CircleCheck className="h-3.5 w-3.5 flex-shrink-0 mt-px" />
              <span>
                Ya confirmada en Rutas{enRutas.por ? ` por ${enRutas.por}` : ""} · {fechaCorta(enRutas.at)}
              </span>
            </p>
          )}
        </div>
        <div className={filaBotones}>
          {editable && fuente === "cliente" && !porRutas && (
            <button type="button" className={botonPrincipal} onClick={() => enviar("confirmar")} disabled={!!guardando}>
              <Check className="h-4 w-4" />
              {guardando === "confirmar" ? "Confirmando…" : "Confirmar"}
            </button>
          )}
          {editable && (
            <button
              type="button"
              className={fuente ? botonSecundario : botonPrincipal}
              disabled={!!guardando}
              onClick={() => {
                setEnlace("");
                setError(null);
                setEditando(true);
              }}
            >
              <Pencil className="h-4 w-4" />
              {fuente === "vinculada" ? "Cambiar" : fuente ? "Poner otra" : "Poner ubicación"}
            </button>
          )}
          {ubicacion?.enlace && (
            <a href={ubicacion.enlace} target="_blank" rel="noopener noreferrer" className={botonSecundario}>
              <ExternalLink className="h-4 w-4" />
              Ver en Google Maps
              <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          )}
          {editable && (fuente === "vinculada" || fuente === "confirmada") && (
            <button type="button" className={botonTexto} onClick={() => enviar("quitar")} disabled={!!guardando}>
              <Undo2 className="h-4 w-4" />
              {guardando === "quitar" ? "Quitando…" : "Volver a la por defecto"}
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-red-600 dark:text-red-400" role="alert">
          <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          {error}
        </p>
      )}
    </div>
  );
}

/** La distancia de un operario disponible al servicio. */
export function DistanciaOperario({
  km,
  fuente,
  hayServicio,
  masCercano,
}: {
  km: number | null | undefined;
  fuente: "perfil" | "alegra" | null | undefined;
  hayServicio: boolean;
  masCercano?: boolean;
}) {
  if (!hayServicio) return <span className="text-muted-foreground">—</span>;
  if (km === null || km === undefined) {
    return (
      <span className="text-xs text-muted-foreground" title="El operario no ha registrado su ubicación en Prestadores">
        Sin ubicación
      </span>
    );
  }
  const cerca = km <= 5;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 movil-md:justify-end">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
          cerca
            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300"
            : "bg-muted text-foreground"
        }`}
      >
        <Navigation className="h-3 w-3" />
        {formatearDistancia(km)}
      </span>
      {masCercano && <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Más cercano</span>}
      {fuente === "alegra" && (
        <span className="text-[11px] text-muted-foreground" title="Calculada con la dirección de Alegra: el operario no ha registrado su ubicación en Prestadores">
          aprox.
        </span>
      )}
    </span>
  );
}
