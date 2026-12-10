"use client";

import React, { useMemo } from "react";
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  History,
  Loader2,
  PackageCheck,
  Plug,
  RotateCcw,
  Search,
  Ticket,
  Trash2,
  Truck,
  Undo2,
  XCircle,
} from "lucide-react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { useHistorialReservas } from "../hooks/useHistorialReservas";
import {
  EVENTO_FUENTE_LABELS,
  EVENTO_RESERVA_TIPOS,
  acentoEvento,
  etiquetaEvento,
  type EventoReserva,
  type EventoReservaTipo,
} from "../types/historial";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import type { TipoActivo } from "../types/unidades";
import { diaKeyHoy } from "../utils/fechasReserva";
import { inputClass } from "./formStyles";
import { MuestraColor } from "../../rutas/components/ColorCanasta";

/** Los nombres separados por coma, cada canasta con sus puntos de color. */
function NombresConColor({ nombres }: { nombres: string[] }) {
  return (
    <>
      {nombres.map((nombre, i) => (
        <React.Fragment key={`${nombre}-${i}`}>
          {i > 0 && ", "}
          <MuestraColor nombreUnidad={nombre} className="mr-1" />
          {nombre}
        </React.Fragment>
      ))}
    </>
  );
}

interface HistorialReservasProps {
  cotizacionInicial?: string | null;
  onLimpiarCotizacion?: () => void;
}

function iconoEvento(e: EventoReserva) {
  if (e.tipo === "creada") return ClipboardList;
  if (e.tipo === "eliminada") return Trash2;
  if (e.tipo === "equipos") return PackageCheck;
  if (e.tipo === "cantidad") return ArrowRight;
  if (e.tipo === "fechas") return CalendarClock;
  if (e.tipo === "notas") return ClipboardList;
  if (e.tipo === "fichos") return Ticket;
  if (e.tipo === "adicionales") return Plug;
  if (e.tipo === "estado") {
    if (e.estadoNuevo === "entregada") return Truck;
    if (e.estadoNuevo === "devuelta") return Undo2;
    if (e.estadoNuevo === "cancelada") return XCircle;
    if (e.estadoNuevo === "confirmada" && e.estadoAnterior === "entregada") return RotateCcw;
  }
  return History;
}

const FILTRO_TIPO_LABELS: Record<EventoReservaTipo, string> = {
  creada: "Creadas",
  estado: "Estados",
  equipos: "Equipos",
  cantidad: "Cantidades",
  fechas: "Fechas",
  notas: "Notas",
  eliminada: "Eliminadas",
  fichos: "Fichos",
  adicionales: "Extensiones y cables",
};

function diaKeyMenos(dias: number): string {
  const [a, m, d] = diaKeyHoy().split("-").map(Number);
  const fecha = new Date(a, m - 1, d);
  fecha.setDate(fecha.getDate() - dias);
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function formatearFechaHora(iso: string | null): { dia: string; hora: string } {
  if (!iso) return { dia: "Sin fecha", hora: "" };
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) return { dia: "Sin fecha", hora: "" };
  return {
    dia: f.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    hora: f.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }),
  };
}

export default function HistorialReservas({
  cotizacionInicial,
  onLimpiarCotizacion,
}: HistorialReservasProps) {
  const [desde, setDesde] = useEstadoSesion("historialReservas:desde", () => diaKeyMenos(30));
  const [hasta, setHasta] = useEstadoSesion("historialReservas:hasta", () => diaKeyHoy());
  const [busqueda, setBusqueda] = useEstadoSesion("historialReservas:busqueda", "");
  const [tiposOcultos, setTiposOcultos] = useEstadoSesion<Set<EventoReservaTipo>>("historialReservas:tiposOcultos", () => new Set());

  const porCotizacion = !!cotizacionInicial;
  const { eventos, truncado, loading, error, refrescar } = useHistorialReservas({
    cotizacionId: cotizacionInicial || null,
    desde: porCotizacion ? null : desde,
    hasta: porCotizacion ? null : hasta,
    limit: 500,
  });

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return eventos.filter((e) => {
      if (tiposOcultos.has(e.tipo)) return false;
      if (!texto) return true;
      const etiquetaTipo = e.tipoActivo ? TIPO_ACTIVO_LABELS[e.tipoActivo as TipoActivo] || "" : "";
      return [
        e.cotizacionId,
        e.clienteNombre || "",
        etiquetaTipo,
        e.resumen,
        e.usuario,
        etiquetaEvento(e),
        ...e.unidadNombres,
        ...e.unidadesAgregadas,
        ...e.unidadesQuitadas,
      ]
        .join(" ")
        .toLowerCase()
        .includes(texto);
    });
  }, [eventos, busqueda, tiposOcultos]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, EventoReserva[]>();
    for (const e of visibles) {
      const { dia } = formatearFechaHora(e.fecha);
      const lista = mapa.get(dia) || [];
      lista.push(e);
      mapa.set(dia, lista);
    }
    return Array.from(mapa.entries());
  }, [visibles]);

  const alternarTipo = (tipo: EventoReservaTipo) =>
    setTiposOcultos((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(tipo)) siguiente.delete(tipo);
      else siguiente.add(tipo);
      return siguiente;
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {porCotizacion ? (
          <div className="flex items-center gap-2 rounded-lg border border-primary bg-primary/5 px-3 py-2">
            <History className="w-4 h-4 text-primary shrink-0" />
            <span className="text-sm text-foreground">
              Historial completo de la cotización{" "}
              <strong>{cotizacionInicial}</strong>
            </span>
            <button
              type="button"
              onClick={onLimpiarCotizacion}
              title="Ver el historial de todas las cotizaciones"
              aria-label="Ver el historial de todas las cotizaciones"
              className="text-muted-foreground hover:text-foreground cursor-pointer area-tactil"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <div className="movil:min-w-0 movil:grow movil:basis-[calc(50%_-_0.375rem)]">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Desde</label>
              <input
                type="date"
                value={desde}
                max={hasta}
                onChange={(e) => setDesde(e.target.value)}
                className={`${inputClass} w-auto movil:w-full movil:min-w-0`}
              />
            </div>
            <div className="movil:min-w-0 movil:grow movil:basis-[calc(50%_-_0.375rem)]">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Hasta</label>
              <input
                type="date"
                value={hasta}
                min={desde}
                onChange={(e) => setHasta(e.target.value)}
                className={`${inputClass} w-auto movil:w-full movil:min-w-0`}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setDesde(diaKeyMenos(30));
                setHasta(diaKeyHoy());
              }}
              className="h-9 px-3 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11 movil:grow"
            >
              Últimos 30 días
            </button>
          </>
        )}

        <div className="flex-1 min-w-[220px]">
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            Buscar cotización, cliente, equipo o usuario
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Ej: 115075, Saint Michel, Epson 07, luis.forero@…"
              className={`${inputClass} pl-8`}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => refrescar()}
          className="h-9 px-3 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer inline-flex items-center gap-1.5 pointer-coarse:h-11"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Refrescar
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground mr-1">Mostrar:</span>
        {EVENTO_RESERVA_TIPOS.map((tipo) => {
          const activo = !tiposOcultos.has(tipo);
          return (
            <button
              key={tipo}
              type="button"
              onClick={() => alternarTipo(tipo)}
              aria-pressed={activo}
              className={`text-[11px] px-2 py-0.5 rounded-full border cursor-pointer transition-colors pointer-coarse:min-h-11 pointer-coarse:px-3.5 pointer-coarse:text-sm ${
                activo
                  ? "border-primary text-primary bg-primary/5"
                  : "border-border text-muted-foreground line-through hover:bg-muted"
              }`}
            >
              {FILTRO_TIPO_LABELS[tipo]}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {truncado && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          Hay más movimientos de los que caben en una consulta. Acota el rango de fechas para verlos
          todos.
        </p>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Cargando historial…</p>
        </div>
      ) : visibles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
          <History className="w-10 h-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">Sin movimientos registrados</p>
          <p className="text-xs text-muted-foreground mt-1 text-center max-w-md">
            {eventos.length > 0
              ? "Ningún movimiento coincide con la búsqueda o los tipos seleccionados."
              : "El historial se registra desde que se activó esta bitácora: lo que pasó antes no quedó guardado. Todo movimiento nuevo (asignar, sacar, devolver, mover fechas, cancelar) aparece aquí."}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {porDia.map(([dia, delDia]) => (
            <div key={dia}>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                {dia} · {delDia.length} {delDia.length === 1 ? "movimiento" : "movimientos"}
              </h4>
              <div className="space-y-2">
                {delDia.map((e) => {
                  const Icono = iconoEvento(e);
                  const { hora } = formatearFechaHora(e.fecha);
                  const etiquetaTipoEquipo = e.tipoActivo
                    ? TIPO_ACTIVO_LABELS[e.tipoActivo as TipoActivo] || e.tipoActivo
                    : null;

                  return (
                    <div
                      key={e.id}
                      className="border border-border rounded-xl bg-card p-3 flex items-start gap-3"
                    >
                      <div className={`p-2 rounded-lg shrink-0 border ${acentoEvento(e)}`}>
                        <Icono className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-medium text-sm text-foreground">
                            {etiquetaEvento(e)}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">{hora}</span>
                          {etiquetaTipoEquipo && (
                            <span className="text-xs text-muted-foreground">
                              · {e.cantidad ? `${e.cantidad} × ` : ""}
                              {etiquetaTipoEquipo}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-muted-foreground mt-0.5">{e.resumen}</p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] text-muted-foreground">
                          <span className="text-foreground/80">
                            Cot. {e.cotizacionId}
                            {e.clienteNombre ? ` · ${e.clienteNombre}` : ""}
                          </span>
                          <span>
                            {e.usuario} · {EVENTO_FUENTE_LABELS[e.fuente] || e.fuente}
                          </span>
                          {e.unidadesAgregadas.length > 0 && (
                            <span className="text-blue-700 dark:text-blue-300">
                              + <NombresConColor nombres={e.unidadesAgregadas} />
                            </span>
                          )}
                          {e.unidadesQuitadas.length > 0 && (
                            <span className="text-amber-700 dark:text-amber-300">
                              − <NombresConColor nombres={e.unidadesQuitadas} />
                            </span>
                          )}
                          {e.tipo !== "equipos" && e.unidadNombres.length > 0 && (
                            <span>Equipos: <NombresConColor nombres={e.unidadNombres} /></span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <p className="text-[11px] text-muted-foreground border-t border-border pt-3">
            {visibles.length} de {eventos.length} movimiento(s) cargado(s). El historial es de solo
            lectura: cada entrada la escribe la misma operación que movió la reserva, y no se edita
            ni se borra.
          </p>
        </div>
      )}
    </div>
  );
}
