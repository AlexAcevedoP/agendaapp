"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  PackageCheck,
  RotateCcw,
  Truck,
} from "lucide-react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { getMonthMatrix, getWeekDays } from "../../../calendarioComun/utils/date";
import { useReservasRango, type DiaReservas } from "../hooks/useReservasRango";
import { ESTADOS_BLOQUEANTES } from "../types/reservas";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";
import { diaKeyHoy, formatearDiaKey } from "../utils/fechasReserva";

interface CalendarioReservasProps {
  unidades: UnidadEquipo[];
  onVerDia: (diaKey: string) => void;
  onVerHistorial?: (cotizacionId: string) => void;
}

type Vista = "mes" | "semana" | "lista";

function claveDe(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function mismoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function cotizacionesDe(dia: DiaReservas | undefined) {
  if (!dia) return [];
  const mapa = new Map<
    string,
    { cotizacionId: string; clienteNombre: string | null; equipos: number; estados: Set<string> }
  >();
  for (const r of dia.reservas) {
    const g = mapa.get(r.cotizacionId) || {
      cotizacionId: r.cotizacionId,
      clienteNombre: r.clienteNombre,
      equipos: 0,
      estados: new Set<string>(),
    };
    g.equipos += r.cantidad;
    g.estados.add(r.estado);
    if (!g.clienteNombre && r.clienteNombre) g.clienteNombre = r.clienteNombre;
    mapa.set(r.cotizacionId, g);
  }
  return Array.from(mapa.values()).sort((a, b) =>
    a.cotizacionId.localeCompare(b.cotizacionId, "es", { numeric: true })
  );
}

function claseFicha(estados: Set<string>): string {
  if (estados.has("entregada")) {
    return "border-violet-300 dark:border-violet-800 bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-200";
  }
  if (estados.has("confirmada")) {
    return "border-blue-300 dark:border-blue-800 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200";
  }
  return "border-amber-300 dark:border-amber-800 bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200";
}

export default function CalendarioReservas({
  unidades,
  onVerDia,
  onVerHistorial,
}: CalendarioReservasProps) {
  const [vista, setVista] = useEstadoSesion<Vista>("calendarioReservas:vista", "mes");
  const [cursor, setCursor] = useEstadoSesion("calendarioReservas:cursor", () => new Date());

  const hoy = new Date();
  const hoyKey = diaKeyHoy();

  const matriz = useMemo(() => getMonthMatrix(cursor), [cursor]);

  const dias = useMemo(
    () => (vista === "semana" ? getWeekDays(cursor) : matriz.flat()),
    [vista, cursor, matriz]
  );

  const clavesDias = useMemo(() => dias.map(claveDe), [dias]);
  const { porDia, loading, error, refrescar } = useReservasRango(clavesDias, unidades);

  const totales = useMemo(() => {
    let comprometidos = 0;
    let tentativos = 0;
    let diasConSobrecupo = 0;
    const cotizaciones = new Set<string>();
    for (const clave of clavesDias) {
      const dia = porDia.get(clave);
      if (!dia) continue;
      comprometidos += dia.comprometidos;
      tentativos += dia.tentativos;
      if (dia.sobrecupos.length > 0) diasConSobrecupo++;
      for (const r of dia.reservas) cotizaciones.add(r.cotizacionId);
    }
    return { comprometidos, tentativos, diasConSobrecupo, cotizaciones: cotizaciones.size };
  }, [porDia, clavesDias]);

  const mover = (delta: number) => {
    const siguiente = new Date(cursor);
    if (vista === "semana") siguiente.setDate(siguiente.getDate() + delta * 7);
    else siguiente.setMonth(siguiente.getMonth() + delta);
    setCursor(siguiente);
  };

  const titulo =
    vista === "semana"
      ? `Semana del ${dias[0]?.toLocaleDateString("es-CO", { day: "numeric", month: "long" })} al ${dias[6]?.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" })}`
      : cursor.toLocaleDateString("es-CO", { month: "long", year: "numeric" });

  const encabezadosSemana = useMemo(
    () =>
      getWeekDays(cursor).map((d) => {
        const nombre = d.toLocaleDateString("es-CO", { weekday: "long" });
        return nombre.charAt(0).toUpperCase() + nombre.slice(1);
      }),
    [cursor]
  );

  const diasConReservas = useMemo(
    () =>
      clavesDias
        .map((clave) => porDia.get(clave))
        .filter((d): d is DiaReservas => !!d && d.reservas.length > 0),
    [clavesDias, porDia]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => mover(-1)}
            title={vista === "semana" ? "Semana anterior" : "Mes anterior"}
            aria-label={vista === "semana" ? "Semana anterior" : "Mes anterior"}
            className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date())}
            className="h-9 px-3 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => mover(1)}
            title={vista === "semana" ? "Semana siguiente" : "Mes siguiente"}
            aria-label={vista === "semana" ? "Semana siguiente" : "Mes siguiente"}
            className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <h3 className="text-base font-semibold text-foreground capitalize ml-2">{titulo}</h3>
          {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground ml-1" />}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refrescar()}
            title="Refrescar"
            aria-label="Refrescar"
            className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <div className="inline-flex items-center rounded-lg border border-border bg-muted p-1 gap-1">
            {(["mes", "semana", "lista"] as Vista[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVista(v)}
                className={`px-3 py-1 rounded-md text-sm font-medium capitalize transition-colors cursor-pointer area-tactil ${
                  vista === v
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5" />
          {totales.cotizaciones} cotización(es) con equipo
        </span>
        <span className="inline-flex items-center gap-1.5">
          <PackageCheck className="w-3.5 h-3.5" />
          {totales.comprometidos} equipo(s) comprometido(s)
        </span>
        {totales.tentativos > 0 && (
          <span className="text-amber-600 dark:text-amber-400">
            {totales.tentativos} tentativo(s)
          </span>
        )}
        {totales.diasConSobrecupo > 0 && (
          <span className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 font-medium">
            <AlertTriangle className="w-3.5 h-3.5" />
            {totales.diasConSobrecupo} día(s) con sobrecupo
          </span>
        )}
      </div>

      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {vista === "lista" ? (
        <ListaDias
          dias={diasConReservas}
          onVerDia={onVerDia}
          onVerHistorial={onVerHistorial}
          hoyKey={hoyKey}
        />
      ) : (
        <>
          <div className="hidden md:grid md:grid-cols-7 gap-2 text-xs text-muted-foreground px-1">
            {encabezadosSemana.map((d) => (
              <div key={d} className="text-center font-semibold">
                {d}
              </div>
            ))}
          </div>

          <div className={vista === "semana" ? "grid grid-cols-1 md:grid-cols-7 gap-2" : "space-y-2"}>
            {vista === "semana"
              ? dias.map((d) => (
                  <CeldaDia
                    key={claveDe(d)}
                    fecha={d}
                    dia={porDia.get(claveDe(d))}
                    esHoy={mismoDia(d, hoy)}
                    deOtroMes={false}
                    maxFichas={6}
                    onVerDia={onVerDia}
                  />
                ))
              : matriz.map((semana, i) => (
                  <div
                    key={i}
                    className={`grid grid-cols-1 md:grid-cols-7 gap-2 ${
                      semana.every((d) => d.getMonth() !== cursor.getMonth()) ? "movil-md:hidden" : ""
                    }`}
                  >
                    {semana.map((d) => (
                      <CeldaDia
                        key={claveDe(d)}
                        fecha={d}
                        dia={porDia.get(claveDe(d))}
                        esHoy={mismoDia(d, hoy)}
                        deOtroMes={d.getMonth() !== cursor.getMonth()}
                        maxFichas={3}
                        onVerDia={onVerDia}
                      />
                    ))}
                  </div>
                ))}
          </div>
        </>
      )}

      <p className="text-[11px] text-muted-foreground border-t border-border pt-3">
        Clic en un día para abrirlo en <strong>Reservas del día</strong> y trabajarlo. Las fichas
        toman el color del estado: ámbar tentativa, azul confirmada, violeta ya salió de bodega.
        <span className="hidden pointer-coarse:inline">
          {" "}El camión cuenta los equipos fuera de bodega y la caja, las líneas sin equipos asignados.
        </span>
      </p>
    </div>
  );
}

function CeldaDia({
  fecha,
  dia,
  esHoy,
  deOtroMes,
  maxFichas,
  onVerDia,
}: {
  fecha: Date;
  dia: DiaReservas | undefined;
  esHoy: boolean;
  deOtroMes: boolean;
  maxFichas: number;
  onVerDia: (diaKey: string) => void;
}) {
  const [expandido, setExpandido] = useState(false);
  const clave = claveDe(fecha);
  const cotizaciones = cotizacionesDe(dia);
  const visibles = expandido ? cotizaciones : cotizaciones.slice(0, maxFichas);
  const conSobrecupo = (dia?.sobrecupos.length || 0) > 0;
  const vacio = !dia || dia.reservas.length === 0;

  return (
    <div
      className={`min-h-[140px] border rounded-lg p-2 transition-colors ${
        deOtroMes ? "opacity-50 movil-md:hidden" : ""
      } ${
        conSobrecupo
          ? "border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/10"
          : esHoy
            ? "border-primary/60 bg-primary/5"
            : "border-border hover:bg-muted/30"
      } movil-md:min-h-0`}
    >
      <div className={`flex items-center justify-between gap-1 mb-1.5 ${vacio ? "movil-md:mb-0" : ""}`}>
        <button
          type="button"
          onClick={() => onVerDia(clave)}
          title={`Abrir ${formatearDiaKey(clave, false)} en Reservas del día`}
          className="text-xs font-medium text-foreground hover:text-primary hover:underline cursor-pointer pointer-coarse:min-h-11 movil-md:text-sm movil-md:font-semibold"
        >
          <span className="hidden movil-md:inline movil-md:mr-1 capitalize">
            {fecha.toLocaleDateString("es-CO", { weekday: "long" })}
          </span>
          {fecha.toLocaleDateString("es-CO", { day: "numeric", month: "short" })}
        </button>
        {esHoy && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary font-medium">
            Hoy
          </span>
        )}
        {vacio && <span className="hidden movil-md:inline ml-auto text-xs text-muted-foreground">Sin reservas</span>}
      </div>

      {dia && dia.reservas.length > 0 ? (
        <div className="space-y-1">
          {visibles.map((c) => (
            <button
              key={c.cotizacionId}
              type="button"
              onClick={() => onVerDia(clave)}
              title={`${c.cotizacionId}${c.clienteNombre ? ` · ${c.clienteNombre}` : ""} — ${c.equipos} equipo(s)`}
              className={`w-full text-left rounded-md border px-1.5 py-1 cursor-pointer hover:brightness-95 transition pointer-coarse:min-h-11 ${claseFicha(
                c.estados
              )}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold truncate">{c.cotizacionId}</span>
                <span className="text-[10px] shrink-0 tabular-nums">{c.equipos}</span>
              </div>
              {c.clienteNombre && (
                <div className="text-[10px] leading-tight truncate opacity-80">
                  {c.clienteNombre}
                </div>
              )}
            </button>
          ))}

          {cotizaciones.length > maxFichas && (
            <button
              type="button"
              onClick={() => setExpandido((v) => !v)}
              className="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer area-tactil pointer-coarse:min-h-11"
            >
              {expandido ? "Ver menos" : `+${cotizaciones.length - maxFichas} más`}
            </button>
          )}

          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {dia.fuera > 0 && (
              <span
                className="text-[10px] text-violet-700 dark:text-violet-300 inline-flex items-center gap-0.5"
                title={`${dia.fuera} equipo(s) fuera de bodega`}
              >
                <Truck className="w-3 h-3" />
                {dia.fuera}
                <span className="hidden movil-md:inline ml-0.5">fuera de bodega</span>
              </span>
            )}
            {dia.sinAsignar > 0 && (
              <span
                className="text-[10px] text-amber-700 dark:text-amber-300 inline-flex items-center gap-0.5"
                title={`${dia.sinAsignar} línea(s) sin equipos asignados`}
              >
                <PackageCheck className="w-3 h-3" />
                {dia.sinAsignar}
                <span className="hidden movil-md:inline ml-0.5">sin equipos asignados</span>
              </span>
            )}
            {conSobrecupo && (
              <>
                <span
                  className="text-[10px] text-red-700 dark:text-red-300 inline-flex items-center gap-0.5 font-medium"
                  title={dia.sobrecupos
                    .map(
                      (s) =>
                        `${TIPO_ACTIVO_LABELS[s.tipo]}: ${s.comprometidas} comprometido(s) y ${s.activas} en bodega — faltan ${s.exceso}`
                    )
                    .join("\n")}
                >
                  <AlertTriangle className="w-3 h-3" />
                  Sobrecupo
                </span>
                <span className="hidden movil-md:block basis-full text-[10px] text-red-700 dark:text-red-300">
                  {dia.sobrecupos
                    .map((s) => `${TIPO_ACTIVO_LABELS[s.tipo]}: faltan ${s.exceso}`)
                    .join(" · ")}
                </span>
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground movil-md:hidden">—</p>
      )}
    </div>
  );
}

function ListaDias({
  dias,
  onVerDia,
  onVerHistorial,
  hoyKey,
}: {
  dias: DiaReservas[];
  onVerDia: (diaKey: string) => void;
  onVerHistorial?: (cotizacionId: string) => void;
  hoyKey: string;
}) {
  if (dias.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
        <CalendarDays className="w-10 h-10 text-muted-foreground/50 mb-3" />
        <p className="text-sm font-medium text-foreground">Sin equipo comprometido en este período</p>
        <p className="text-xs text-muted-foreground mt-1">
          Cambia de mes o de semana con las flechas de arriba.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {dias.map((dia) => {
        const cotizaciones = cotizacionesDe(dia);
        return (
          <div
            key={dia.diaKey}
            className={`border rounded-xl bg-card overflow-hidden ${
              dia.sobrecupos.length > 0
                ? "border-red-300 dark:border-red-800"
                : dia.diaKey === hoyKey
                  ? "border-primary/60"
                  : "border-border"
            }`}
          >
            <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => onVerDia(dia.diaKey)}
                  className="font-semibold text-sm text-foreground hover:text-primary hover:underline cursor-pointer area-tactil"
                >
                  {formatearDiaKey(dia.diaKey)}
                </button>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {dia.cotizaciones} cotización(es) · {dia.comprometidos} equipo(s) comprometido(s)
                  {dia.tentativos > 0 ? ` · ${dia.tentativos} tentativo(s)` : ""}
                  {dia.fuera > 0 ? ` · ${dia.fuera} fuera de bodega` : ""}
                </p>
              </div>
              {dia.sobrecupos.length > 0 && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Sobrecupo:{" "}
                  {dia.sobrecupos
                    .map((s) => `${TIPO_ACTIVO_LABELS[s.tipo]} faltan ${s.exceso}`)
                    .join(" · ")}
                </span>
              )}
            </div>

            <div className="divide-y divide-border">
              {cotizaciones.map((c) => {
                const lineas = dia.reservas.filter((r) => r.cotizacionId === c.cotizacionId);
                return (
                  <div
                    key={c.cotizacionId}
                    className="px-4 py-2.5 flex flex-wrap items-center gap-3 text-sm"
                  >
                    <div className="min-w-[200px] flex-1">
                      <span className="font-medium text-foreground">{c.cotizacionId}</span>
                      {c.clienteNombre && (
                        <span className="text-muted-foreground"> · {c.clienteNombre}</span>
                      )}
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {lineas
                          .map(
                            (r) =>
                              `${r.cantidad} × ${TIPO_ACTIVO_LABELS[r.tipoActivo as TipoActivo]}${
                                ESTADOS_BLOQUEANTES.includes(r.estado) &&
                                r.unidadIds.length < r.cantidad
                                  ? " (sin asignar)"
                                  : ""
                              }`
                          )
                          .join(" · ")}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full border shrink-0 ${claseFicha(
                        c.estados
                      )}`}
                    >
                      {c.equipos} equipo(s)
                    </span>
                    {onVerHistorial && (
                      <button
                        type="button"
                        onClick={() => onVerHistorial(c.cotizacionId)}
                        className="text-xs text-muted-foreground hover:text-foreground hover:underline cursor-pointer shrink-0 area-tactil"
                      >
                        Historial
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
