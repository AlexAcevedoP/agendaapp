"use client";

import React, { useCallback, useEffect, useMemo } from "react";
import {
  AlertCircle, AlertTriangle, CalendarDays, CheckCircle2, Circle, Clock, Loader2, MapPin, Package, PackageCheck,
  PackageOpen, Plug, Plus, RefreshCw, Search, SlidersHorizontal, Truck, X, XCircle,
} from "lucide-react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import type { CoberturaFase, CoberturaServicio } from "@/lib/rutas";
import type { EquipoDeParada } from "@/lib/rutas-equipos";
import type { Fase, ParadaInput, TipoParada } from "../types";
import { diaRelativo, formatearDiaLargo, formatearRango, hoyISO } from "../types";
import { useEventosDelRango, type EventoAgenda } from "../hooks/useRutas";
import { useCobertura } from "../hooks/useSeguimiento";
import { useEquiposDeServicios } from "../hooks/useEquiposRuta";
import type { PreseleccionRuta } from "./RutaModal";
import { UnidadConColor } from "./ColorCanasta";
import FranjaCifras from "./FranjaCifras";
import { inputClass } from "../../inventario/components/formStyles";
import { RESERVA_ESTADO_LABELS, textoAdicionales } from "../../inventario/types/reservas";
import {
  botonPrimario, botonSecundario, botonTactil, botonTexto, campoTactil, chipClass, etiquetaClass, rotuloClass,
} from "./ui";

interface Props {
  activa: boolean;
  onCrearRuta: (p: PreseleccionRuta) => void;
  rutasCreadas: number;
}

type Seleccion = Record<string, { entrega: boolean; recogida: boolean }>;

const COLUMNAS =
  "@4xl:grid-cols-[minmax(13rem,1.2fr)_minmax(13rem,1fr)_minmax(12rem,1fr)_minmax(12rem,1fr)]";

const PASOS = [
  { titulo: "Elige las fechas", texto: "Por defecto se ven los próximos 7 días." },
  {
    titulo: "Marca lo que falta",
    texto: "Toca Entrega o Recogida: casi siempre van en rutas distintas. Un clic en el nombre del servicio marca lo siguiente que le falta.",
  },
  { titulo: "Crea la ruta", texto: "Abajo aparece el botón para armarla y elegir el conductor." },
];

function sumarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + dias);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function llevaLogistica(ev: EventoAgenda, equipos: EquipoDeParada[] | undefined): boolean {
  return ev.conductoresPedidos > 0 || ev.sonidoPedido > 0 || (equipos?.length ?? 0) > 0;
}

function asignada(c: CoberturaServicio | undefined, fase: Fase): boolean {
  return (c?.[fase].length ?? 0) > 0;
}

function completo(c: CoberturaServicio | undefined): boolean {
  return asignada(c, "entrega") && asignada(c, "recogida");
}

function horaColombia(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit" });
}

function fechaHoraCortaColombia(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = d.toLocaleDateString("es-CO", { timeZone: "America/Bogota", weekday: "short", day: "numeric", month: "short" });
  return `${dia}, ${horaColombia(iso)}`;
}

function tipoDeSeleccion(s: { entrega: boolean; recogida: boolean }): TipoParada | null {
  if (s.entrega && s.recogida) return "entrega_recogida";
  if (s.entrega) return "entrega";
  if (s.recogida) return "recogida";
  return null;
}

function tituloDelDia(dia: string): string {
  if (dia === "sin-fecha") return "Sin fecha";
  const largo = formatearDiaLargo(dia);
  const rel = diaRelativo(dia);
  return rel ? `${rel}, ${largo}` : largo.charAt(0).toUpperCase() + largo.slice(1);
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export default function PlaneacionRutas({ activa, onCrearRuta, rutasCreadas }: Props) {
  const [desde, setDesde] = useEstadoSesion("planeacion:desde", () => hoyISO());
  const [hasta, setHasta] = useEstadoSesion("planeacion:hasta", () => sumarDias(hoyISO(), 7));
  const [ocultarAsignados, setOcultarAsignados] = useEstadoSesion("planeacion:ocultarAsignados", true);
  const [ocultarSinLogistica, setOcultarSinLogistica] = useEstadoSesion("planeacion:ocultarSinLogistica", true);
  const [buscar, setBuscar] = useEstadoSesion("planeacion:buscar", "");
  const [seleccion, setSeleccion] = useEstadoSesion<Seleccion>("planeacion:seleccion", {});
  const [masFiltros, setMasFiltros] = useEstadoSesion("planeacion:masFiltros", false);

  const rangoValido = !!desde && !!hasta && desde <= hasta;
  const { eventos, loading, error } = useEventosDelRango(
    activa && rangoValido ? desde : null,
    activa && rangoValido ? hasta : null
  );
  const cots = useMemo(() => eventos.map((e) => e.cot), [eventos]);
  const {
    cobertura, loading: cargandoCobertura, error: errorCobertura, listo, recargar,
  } = useCobertura(cots);
  const {
    equipos, loading: cargandoEquipos, error: errorEquipos, listo: equiposListos, recargar: recargarEquipos,
  } = useEquiposDeServicios(cots);

  const actualizar = () => {
    recargar();
    recargarEquipos();
  };

  useEffect(() => {
    if (activa) {
      recargar();
      recargarEquipos();
    }
  }, [activa, recargar, recargarEquipos]);

  useEffect(() => {
    if (rutasCreadas > 0) setSeleccion({});
  }, [rutasCreadas]);

  const equiposDe = useCallback(
    (ev: EventoAgenda) => (equiposListos && equipos ? equipos[ev.cot] ?? [] : undefined),
    [equipos, equiposListos]
  );

  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return eventos.filter((ev) => {
      if (ocultarSinLogistica && !llevaLogistica(ev, equiposDe(ev))) return false;
      if (ocultarAsignados && listo && completo(cobertura[ev.cot])) return false;
      if (!q) return true;
      return [ev.cot, ev.titulo, ev.empresa, ev.direccion].some((v) => (v || "").toLowerCase().includes(q));
    });
  }, [eventos, cobertura, listo, equiposDe, ocultarAsignados, ocultarSinLogistica, buscar]);

  const ocultos = useMemo(() => {
    const sinLogistica = equiposListos ? eventos.filter((ev) => !llevaLogistica(ev, equiposDe(ev))).length : null;
    const asignados = listo
      ? eventos.filter(
          (ev) => (!ocultarSinLogistica || llevaLogistica(ev, equiposDe(ev))) && completo(cobertura[ev.cot])
        ).length
      : null;
    return { sinLogistica, asignados };
  }, [eventos, cobertura, listo, equiposDe, equiposListos, ocultarSinLogistica]);

  const porDia = useMemo(() => {
    const mapa = new Map<string, EventoAgenda[]>();
    for (const ev of visibles) {
      const dia = ev.dia || "sin-fecha";
      mapa.set(dia, [...(mapa.get(dia) ?? []), ev]);
    }
    return [...mapa.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [visibles]);

  const resumen = useMemo(() => {
    const conLogistica = eventos.filter((ev) => llevaLogistica(ev, equiposDe(ev)));
    return {
      servicios: conLogistica.length,
      entregasSueltas: listo ? conLogistica.filter((e) => !asignada(cobertura[e.cot], "entrega")).length : null,
      recogidasSueltas: listo ? conLogistica.filter((e) => !asignada(cobertura[e.cot], "recogida")).length : null,
      noSePudo: conLogistica.filter((e) => cobertura[e.cot]?.cancelada).length,
    };
  }, [eventos, cobertura, listo, equiposDe]);

  const elegidos = useMemo(
    () =>
      Object.entries(seleccion)
        .map(([cot, s]) => ({ cot, s, tipo: tipoDeSeleccion(s) }))
        .filter((x) => x.tipo !== null),
    [seleccion]
  );

  const alternar = (cot: string, fase: Fase) =>
    listo &&
    setSeleccion((prev) => {
      const actual = prev[cot] ?? { entrega: false, recogida: false };
      return { ...prev, [cot]: { ...actual, [fase]: !actual[fase] } };
    });

  const alternarServicio = (ev: EventoAgenda) =>
    listo &&
    setSeleccion((prev) => {
      const actual = prev[ev.cot];
      if (actual && (actual.entrega || actual.recogida)) {
        const { [ev.cot]: _, ...resto } = prev;
        return resto;
      }
      const c = cobertura[ev.cot];
      const yaEmpezo = !!ev.dia && ev.dia < desde;
      const recoger = !asignada(c, "recogida") && (asignada(c, "entrega") || yaEmpezo);
      return { ...prev, [ev.cot]: { entrega: !recoger, recogida: recoger } };
    });

  const crear = () => {
    const porCot = new Map(eventos.map((e) => [e.cot, e]));
    const paradas: ParadaInput[] = [];
    const dias: string[] = [];
    for (const { cot, s, tipo } of elegidos) {
      const ev = porCot.get(cot);
      if (!ev || !tipo) continue;
      if (s.entrega && ev.dia) dias.push(ev.dia);
      if (s.recogida && ev.diaFin) dias.push(ev.diaFin);
      paradas.push({
        cot_id: cot,
        clase: "servicio",
        descripcion: null,
        contacto: null,
        cliente: ev.empresa,
        lugar: ev.empresa,
        direccion: ev.direccion,
        municipio: null,
        barrio: null,
        instrucciones: null,
        tipo,
        mapa_url: null,
        direccion_confirmada: false,
      });
    }
    if (!paradas.length) return;
    dias.sort();
    onCrearRuta({
      fechaInicio: dias[0] ?? desde,
      fechaFin: dias[dias.length - 1] ?? hasta,
      paradas,
    });
  };

  const totalEntregas = elegidos.filter((e) => e.s.entrega).length;
  const totalRecogidas = elegidos.filter((e) => e.s.recogida).length;

  const filtrosPuestos =
    (desde !== hoyISO() || hasta !== sumarDias(hoyISO(), 7) ? 1 : 0) + (ocultarAsignados ? 0 : 1) + (ocultarSinLogistica ? 0 : 1);
  const escondidos = [
    ocultarAsignados && ocultos.asignados ? `${ocultos.asignados} con ruta` : "",
    ocultarSinLogistica && ocultos.sinLogistica ? `${ocultos.sinLogistica} sin equipo ni conductor` : "",
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary grid place-items-center flex-shrink-0">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">Planeación de rutas</h2>
            <p className="mt-0.5 text-sm text-muted-foreground max-w-2xl">
              Qué entregas y recogidas faltan por asignar. Marca lo que falta y crea la ruta de una vez.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={actualizar}
          disabled={cargandoCobertura || cargandoEquipos}
          className={`${botonSecundario} max-sm:h-11 max-sm:w-full`}
        >
          <RefreshCw className={`h-4 w-4 ${cargandoCobertura || cargandoEquipos ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-3 max-sm:grid-cols-3 rounded-xl border border-border bg-card divide-y md:divide-y-0 md:divide-x max-sm:divide-y-0 max-sm:divide-x divide-border">
        {PASOS.map((paso, i) => (
          <li
            key={paso.titulo}
            className="flex items-start gap-3 px-4 py-3.5 max-sm:flex-col max-sm:items-center max-sm:gap-1.5 max-sm:px-2 max-sm:py-2.5 max-sm:text-center"
          >
            <span
              className="h-7 w-7 rounded-full bg-primary text-primary-foreground grid place-items-center text-[13px] font-semibold flex-shrink-0 max-sm:h-6 max-sm:w-6 max-sm:text-xs"
              aria-hidden
            >
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground max-sm:text-[13px] max-sm:leading-tight">
                {paso.titulo}
              </span>
              <span className="block text-[13px] text-muted-foreground max-sm:hidden">{paso.texto}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className={masFiltros ? "" : "max-sm:hidden"}>
          <label className={etiquetaClass} htmlFor="pl-desde">Desde</label>
          <input
            id="pl-desde"
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className={`${inputClass} ${campoTactil}`}
          />
        </div>
        <div className={masFiltros ? "" : "max-sm:hidden"}>
          <label className={etiquetaClass} htmlFor="pl-hasta">Hasta</label>
          <input
            id="pl-hasta"
            type="date"
            value={hasta}
            min={desde || undefined}
            onChange={(e) => setHasta(e.target.value)}
            className={`${inputClass} ${campoTactil}`}
          />
        </div>
        <div className="max-sm:col-span-2 max-sm:order-first">
          <label className={`${etiquetaClass} max-sm:sr-only`} htmlFor="pl-buscar">Buscar</label>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                id="pl-buscar"
                type="text"
                value={buscar}
                onChange={(e) => setBuscar(e.target.value)}
                className={`${inputClass} pl-8 ${campoTactil}`}
                placeholder="COT, cliente o dirección"
              />
            </div>
            <button
              type="button"
              onClick={() => setMasFiltros((v) => !v)}
              aria-expanded={masFiltros}
              className={`${botonTactil} sm:hidden`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filtros
              {filtrosPuestos > 0 && (
                <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-xs font-semibold leading-5 text-primary-foreground">
                  {filtrosPuestos}
                </span>
              )}
            </button>
          </div>
        </div>
        {!masFiltros && (
          <p className="col-span-2 order-first text-[13px] text-muted-foreground sm:hidden">
            {rangoValido ? formatearRango(desde, hasta) : "Revisa las fechas"}
            {escondidos.length > 0 && <> · Ocultos: {escondidos.join(", ")}</>}
          </p>
        )}
        <div className={`sm:col-span-3 border-t border-border pt-4 max-sm:col-span-2 ${masFiltros ? "" : "max-sm:hidden"}`}>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-foreground">Ocultar de la lista</legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <OpcionOcultar
                activa={ocultarAsignados}
                onCambiar={setOcultarAsignados}
                titulo="Los que ya tienen ruta"
                detalle="Su entrega y su recogida ya están en una ruta. Si les falta una de las dos, se siguen viendo."
                ocultos={ocultos.asignados}
              />
              <OpcionOcultar
                activa={ocultarSinLogistica}
                onCambiar={setOcultarSinLogistica}
                titulo="Los que no llevan equipo ni conductor"
                detalle="No piden conductor ni sonido y no tienen equipo reservado en bodega (p. ej. los solo virtuales)."
                ocultos={ocultos.sinLogistica}
              />
            </div>
          </fieldset>
        </div>
      </div>

      <FranjaCifras
        cifras={[
          { etiqueta: "Con logística", valor: resumen.servicios },
          {
            etiqueta: "Entregas sin asignar",
            valor: resumen.entregasSueltas,
            tono: (resumen.entregasSueltas ?? 0) > 0 ? "text-amber-700 dark:text-amber-300" : undefined,
          },
          {
            etiqueta: "Recogidas sin asignar",
            valor: resumen.recogidasSueltas,
            tono: (resumen.recogidasSueltas ?? 0) > 0 ? "text-amber-700 dark:text-amber-300" : undefined,
          },
          {
            etiqueta: '"No se pudo"',
            valor: resumen.noSePudo,
            tono: resumen.noSePudo > 0 ? "text-rose-700 dark:text-rose-300" : undefined,
          },
        ]}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-sm:hidden">
        <Cifra icono={<CalendarDays className="h-5 w-5" />} etiqueta="Servicios con logística" valor={resumen.servicios} />
        <Cifra
          icono={<PackageCheck className="h-5 w-5" />}
          etiqueta="Entregas sin asignar"
          valor={resumen.entregasSueltas}
          alerta={(resumen.entregasSueltas ?? 0) > 0}
        />
        <Cifra
          icono={<PackageOpen className="h-5 w-5" />}
          etiqueta="Recogidas sin asignar"
          valor={resumen.recogidasSueltas}
          alerta={(resumen.recogidasSueltas ?? 0) > 0}
        />
        <Cifra
          icono={<XCircle className="h-5 w-5" />}
          etiqueta={'Quedaron en "no se pudo"'}
          valor={resumen.noSePudo}
          alerta={resumen.noSePudo > 0}
          tonoAlerta="rosa"
        />
      </div>

      {errorCobertura && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-100 flex flex-wrap items-center gap-3">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="flex-1">
            No se pudo consultar qué está asignado ({errorCobertura}). Mientras tanto no se puede marcar nada.
          </span>
          <button type="button" onClick={recargar} className="font-medium underline cursor-pointer">Reintentar</button>
        </div>
      )}

      {errorEquipos && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-100 flex flex-wrap items-center gap-3">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="flex-1">
            No se pudo consultar el equipo reservado ({errorEquipos}). Los servicios se ven, pero sin el detalle del
            equipo.
          </span>
          <button type="button" onClick={recargarEquipos} className="font-medium underline cursor-pointer">
            Reintentar
          </button>
        </div>
      )}

      {!rangoValido ? (
        <p className="text-sm font-medium text-red-600 dark:text-red-400">La fecha inicial no puede ser posterior a la final.</p>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-200">
          {error}
        </div>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Buscando servicios del rango…</p>
        </div>
      ) : porDia.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <p className="text-base font-medium text-foreground">
            {eventos.length === 0
              ? "No hay servicios agendados en este rango"
              : ocultarAsignados
                ? "Todo lo del rango ya tiene entrega y recogida asignadas"
                : "Ningún servicio coincide con el filtro"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Prueba con otras fechas o quita alguno de los filtros.</p>
        </div>
      ) : (
        <div className="@container space-y-4 sm:space-y-5 pb-24">
          {porDia.map(([dia, lista]) => (
            <section key={dia}>
              <div className="flex items-center gap-3 mb-3 @max-2xl:flex-wrap @max-2xl:gap-x-2 @max-2xl:gap-y-1">
                <h3 className="text-base font-semibold text-foreground">{tituloDelDia(dia)}</h3>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[13px] font-medium text-muted-foreground">
                  {plural(lista.length, "servicio", "servicios")}
                </span>
                {dia !== "sin-fecha" && dia < desde && (
                  <span className="text-[13px] text-muted-foreground">
                    Empezaron antes de las fechas elegidas: su 2ª convocatoria cae dentro
                  </span>
                )}
                <span className="h-px flex-1 bg-border @max-2xl:hidden" aria-hidden />
              </div>

              <div
                className={`hidden @4xl:grid ${COLUMNAS} gap-3 px-4 pb-1.5 text-[13px] font-medium text-muted-foreground`}
                aria-hidden
              >
                <span>Servicio</span>
                <span>Qué pide</span>
                <span>Entrega del equipo</span>
                <span>Recogida del equipo</span>
              </div>

              <ul className="space-y-2.5">
                {lista.map((ev) => (
                  <FilaServicio
                    key={ev.cot}
                    ev={ev}
                    listo={listo}
                    cobertura={cobertura[ev.cot]}
                    equipos={equiposDe(ev)}
                    cargandoEquipos={!equiposListos}
                    seleccion={seleccion[ev.cot]}
                    onAlternarServicio={() => alternarServicio(ev)}
                    onAlternar={(fase) => alternar(ev.cot, fase)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {elegidos.length > 0 && (
        <div className="sticky bottom-4 max-sm:bottom-3 z-20">
          <div className="mx-auto max-w-4xl rounded-xl border-2 border-primary/30 bg-card shadow-xl px-5 py-4 flex flex-wrap items-center gap-4 max-sm:px-4 max-sm:py-3 max-sm:gap-x-2 max-sm:gap-y-2.5">
            <div className="min-w-0 flex-1 max-sm:basis-full">
              <p className="text-base font-semibold text-foreground">
                {plural(elegidos.length, "servicio marcado", "servicios marcados")}
              </p>
              <p className="text-sm text-muted-foreground">
                {plural(totalEntregas, "entrega", "entregas")} y {plural(totalRecogidas, "recogida", "recogidas")} para la
                nueva ruta
              </p>
            </div>
            <button type="button" onClick={() => setSeleccion({})} className={`${botonTexto} max-sm:h-11`}>
              <X className="h-4 w-4" />
              <span className="sm:hidden">Limpiar</span>
              <span className="max-sm:hidden">Limpiar selección</span>
            </button>
            <button type="button" onClick={crear} className={`${botonPrimario} max-sm:h-11 max-sm:flex-1 max-sm:px-3`}>
              <Plus className="h-4 w-4" /> Crear ruta con esto
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilaServicio({
  ev, listo, cobertura, equipos, cargandoEquipos, seleccion, onAlternarServicio, onAlternar,
}: {
  ev: EventoAgenda;
  listo: boolean;
  cobertura: CoberturaServicio | undefined;
  equipos: EquipoDeParada[] | undefined;
  cargandoEquipos: boolean;
  seleccion: { entrega: boolean; recogida: boolean } | undefined;
  onAlternarServicio: () => void;
  onAlternar: (fase: Fase) => void;
}) {
  const marcado = !!seleccion && (seleccion.entrega || seleccion.recogida);
  const hora = horaColombia(ev.inicio);
  return (
    <li
      className={`rounded-xl border bg-card transition-colors ${
        marcado ? "border-primary ring-2 ring-primary/15" : "border-border"
      }`}
    >
      <div className={`grid grid-cols-2 @2xl:grid-cols-2 ${COLUMNAS} gap-3 p-4 @max-2xl:p-3.5`}>
        <button
          type="button"
          onClick={onAlternarServicio}
          className="min-w-0 self-start -m-1 p-1 rounded-lg text-left hover:bg-muted/50 cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @max-2xl:col-span-2"
          aria-pressed={marcado}
          title="Marcar todo lo que le falta a este servicio"
        >
          <span className={`${rotuloClass} @4xl:sr-only @max-2xl:sr-only`}>Servicio</span>
          <span className="block text-[15px] font-semibold text-foreground break-words">{ev.empresa || ev.titulo}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[13px] text-muted-foreground">
            <span className="font-mono">{ev.cot}</span>
            {hora && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 flex-shrink-0" /> {hora}
              </span>
            )}
          </span>
          {ev.segundaConvocatoria && (
            <span className="mt-0.5 block text-[13px] text-muted-foreground">
              2ª convocatoria: {fechaHoraCortaColombia(ev.segundaConvocatoria)}
            </span>
          )}
          <span className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span className="break-words">{ev.direccion || "Sin dirección"}</span>
          </span>
        </button>

        <div className="flex flex-wrap content-start gap-1.5 @max-2xl:col-span-2">
          <span className={`${rotuloClass} w-full @4xl:sr-only`}>Qué pide</span>
          {ev.conductoresPedidos > 0 && (
            <span className={`${chipClass} bg-sky-500/10 text-sky-800 dark:text-sky-300 ring-sky-400/30`}>
              <Truck className="h-3.5 w-3.5 flex-shrink-0" /> {plural(ev.conductoresPedidos, "conductor", "conductores")}
            </span>
          )}
          {!llevaLogistica(ev, equipos) && !cargandoEquipos && (
            <span className="text-sm text-muted-foreground">Sin equipo ni conductor</span>
          )}
          {cobertura?.cancelada && (
            <span className={`${chipClass} bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-400/30`}>
              <XCircle className="h-3.5 w-3.5 flex-shrink-0" /> Quedó en &quot;no se pudo&quot;
            </span>
          )}
          <EquipoReservado equipos={equipos} cargando={cargandoEquipos} pideSonido={ev.sonidoPedido > 0} />
        </div>

        {(["entrega", "recogida"] as const).map((fase) => (
          <CasillaFase
            key={fase}
            fase={fase}
            listo={listo}
            asignaciones={cobertura?.[fase] ?? []}
            marcada={!!seleccion?.[fase]}
            onAlternar={() => onAlternar(fase)}
          />
        ))}
      </div>
    </li>
  );
}

function EquipoReservado({
  equipos, cargando, pideSonido,
}: {
  equipos: EquipoDeParada[] | undefined;
  cargando: boolean;
  pideSonido: boolean;
}) {
  if (cargando) {
    return (
      <span className="w-full inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Cargando equipo…
      </span>
    );
  }
  if (!equipos) return null;
  if (equipos.length === 0) {
    return pideSonido ? (
      <span className="w-full text-[13px] font-medium text-amber-800 dark:text-amber-300">
        Todavía no tiene equipo reservado en bodega
      </span>
    ) : null;
  }
  return (
    <ul className="w-full mt-0.5 space-y-1.5">
      {equipos.map((e) => {
        const faltan = Math.max(0, e.cantidad - e.unidades.length);
        return (
          <li
            key={e.reservaId}
            className="rounded-lg border border-border bg-muted/30 px-2.5 py-1.5"
            title={`Reserva ${RESERVA_ESTADO_LABELS[e.estado]?.toLowerCase() ?? e.estado}`}
          >
            <span className="flex items-start gap-1.5 text-sm text-foreground">
              <Package className="h-3.5 w-3.5 mt-[3px] flex-shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words">
                <span className="font-semibold tabular-nums">{e.cantidad}×</span> {e.nombre}
                {textoAdicionales(e) && (
                  <span className="ml-1.5 inline-flex items-center gap-1 text-[13px] font-medium text-teal-700 dark:text-teal-300">
                    <Plug className="h-3.5 w-3.5" />+ {textoAdicionales(e)}
                  </span>
                )}
              </span>
            </span>
            {e.unidades.length > 0 && (
              <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 pl-5 text-[13px] text-muted-foreground">
                {e.unidades.map((unidad) => (
                  <UnidadConColor key={unidad} nombreUnidad={unidad} />
                ))}
              </span>
            )}
            {faltan > 0 && (
              <span className="mt-0.5 block pl-5 text-[13px] font-medium text-amber-800 dark:text-amber-300">
                {e.unidades.length === 0
                  ? "Bodega aún no asigna cuáles"
                  : `${faltan === 1 ? "Falta 1" : `Faltan ${faltan}`} por asignar`}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const ESTADO_TEXTO: Record<string, string> = { pendiente: "pendiente", hecha: "hecha", novedad: "con novedad" };

function CasillaFase({
  fase, listo, asignaciones, marcada, onAlternar,
}: {
  fase: Fase;
  listo: boolean;
  asignaciones: CoberturaFase[];
  marcada: boolean;
  onAlternar: () => void;
}) {
  const libre = asignaciones.length === 0;
  const nombre = fase === "entrega" ? "Entrega" : "Recogida";
  return (
    <label
      className={`flex items-start gap-3 rounded-lg border-2 px-3.5 py-3 transition-colors @max-2xl:gap-2.5 @max-2xl:px-3 ${
        listo ? "cursor-pointer" : "cursor-wait"
      } ${
        marcada
          ? "border-primary bg-primary/5"
          : libre
            ? "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20 hover:border-amber-400"
            : "border-border bg-muted/30 hover:border-foreground/25"
      }`}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 flex-shrink-0 accent-primary cursor-pointer disabled:cursor-wait"
        checked={marcada}
        disabled={!listo}
        onChange={onAlternar}
        aria-label={`${nombre} en la nueva ruta`}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-muted-foreground">{nombre}</span>
        {!listo ? (
          <span className="block text-sm text-muted-foreground">Consultando…</span>
        ) : libre ? (
          <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <AlertCircle className="h-4 w-4 flex-shrink-0" /> Sin asignar
          </span>
        ) : (
          asignaciones.map((a) => (
            <span key={a.ruta_id} className="flex flex-wrap items-center gap-x-1.5 text-sm text-foreground">
              {a.estado === "pendiente" ? (
                <Circle className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
              ) : a.estado === "hecha" ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
              )}
              <span className="font-mono font-semibold">{a.codigo ?? `#${a.ruta_id}`}</span>
              {a.conductor_nombre && <span>{a.conductor_nombre.split(" ")[0]}</span>}
              <span className="text-muted-foreground">({ESTADO_TEXTO[a.estado] ?? a.estado})</span>
            </span>
          ))
        )}
        {marcada && libre && (
          <span className="mt-1 block text-[13px] font-medium text-foreground">Va en la nueva ruta</span>
        )}
        {marcada && !libre && (
          <span className="mt-1 block text-[13px] font-semibold text-amber-800 dark:text-amber-300">
            Ya está en otra ruta: quedaría doble
          </span>
        )}
        {!marcada && listo && libre && (
          <span className="mt-0.5 block text-[13px] text-muted-foreground @max-2xl:hidden">
            Márcala para incluirla en la nueva ruta
          </span>
        )}
      </span>
    </label>
  );
}

function OpcionOcultar({
  activa, onCambiar, titulo, detalle, ocultos,
}: {
  activa: boolean;
  onCambiar: (v: boolean) => void;
  titulo: string;
  detalle: string;
  ocultos: number | null;
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-lg border px-3.5 py-3 cursor-pointer transition-colors ${
        activa ? "border-primary/40 bg-primary/5" : "border-border hover:bg-muted/40"
      }`}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 flex-shrink-0 accent-primary cursor-pointer"
        checked={activa}
        onChange={(e) => onCambiar(e.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-foreground">
          {titulo}
          {activa && ocultos !== null && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[13px] font-medium text-muted-foreground">
              {ocultos === 0 ? "ninguno oculto" : plural(ocultos, "oculto", "ocultos")}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{detalle}</span>
      </span>
    </label>
  );
}

const TONOS_ALERTA = {
  ambar: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  rosa: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
} as const;

const BORDES_ALERTA = {
  ambar: "border-amber-300/70 dark:border-amber-900/70",
  rosa: "border-rose-300/70 dark:border-rose-900/70",
} as const;

function Cifra({
  icono, etiqueta, valor, alerta = false, tonoAlerta = "ambar",
}: {
  icono: React.ReactNode;
  etiqueta: string;
  valor: number | null;
  alerta?: boolean;
  tonoAlerta?: keyof typeof TONOS_ALERTA;
}) {
  return (
    <div className={`rounded-xl border bg-card p-5 ${alerta ? BORDES_ALERTA[tonoAlerta] : "border-border"}`}>
      <div className="flex items-center gap-2.5">
        <span
          className={`h-9 w-9 rounded-lg grid place-items-center ${alerta ? TONOS_ALERTA[tonoAlerta] : "bg-primary/10 text-primary"}`}
        >
          {icono}
        </span>
        <span className="text-sm font-medium text-foreground">{etiqueta}</span>
      </div>
      <div className="mt-3 text-3xl font-semibold text-foreground tabular-nums">
        {valor === null ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /> : valor}
      </div>
    </div>
  );
}
