"use client";

import React, { useMemo, useState } from "react";
import {
  Route as RouteIcon, Plus, Loader2, Search, Truck, MapPin,
  Pencil, Trash2, UserRound, UserPlus, RefreshCw, AlertTriangle, ChevronDown, ChevronUp,
  Banknote, Activity, CheckCircle2, LayoutList, XCircle, CalendarDays, SlidersHorizontal, CircleHelp, X, Clock,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { ErrorAlEliminar, useConductores, useRutas } from "./hooks/useRutas";
import RutaModal, { type PreseleccionRuta } from "./components/RutaModal";
import DetalleRuta from "./components/DetalleRuta";
import EliminarRutaModal from "./components/EliminarRutaModal";
import NuevoConductorModal from "./components/NuevoConductorModal";
import TiemposRuta from "./components/TiemposRuta";
import CuentasConductores from "./components/CuentasConductores";
import ValorHoraConductores from "./components/ValorHoraConductores";
import { useTarifas } from "./hooks/useTarifas";
import GuiaRutas from "./components/GuiaRutas";
import PlaneacionRutas from "./components/PlaneacionRutas";
import FranjaCifras from "./components/FranjaCifras";
import { AvatarConductor, FranjaConductor, colorDeConductor, coloresDeConductores } from "./components/ColorConductor";
import type { TarifaAplicable } from "@/lib/rutas-tarifas";
import type { Ruta } from "./types";
import {
  ESTADOS_RUTA, ESTADO_RUTA_UI, diaRelativo, formatearRango, paradaConRegistro, progresoDeRuta,
  rangoDeHoy, rangoDeLaSemana, rangoDelMes, resumenParadas,
} from "./types";
import { inputClass, selectClass } from "../inventario/components/formStyles";
import {
  botonIcono, botonIconoTactil, botonPrimario, botonSecundario, botonSecundarioCompacto, botonTactil, campoTactil,
  chipClass, etiquetaClass, rotuloClass,
} from "./components/ui";

const COLUMNAS =
  "@min-[58rem]:grid-cols-[minmax(6.5rem,0.8fr)_minmax(9.5rem,1fr)_minmax(9rem,1.2fr)_minmax(10rem,1.4fr)_12.75rem]";

function fechaDeRuta(inicio: string, fin: string | null): { titulo: string; detalle: string; nota?: string } {
  const d = new Date(`${inicio}T12:00:00`);
  const anioActual = String(new Date().getFullYear());
  const largo = (iso: string, conMes = true) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("es-CO", {
      day: "numeric",
      ...(conMes ? { month: "long" } : {}),
      ...(conMes && iso.slice(0, 4) !== anioActual ? { year: "numeric" } : {}),
    });
  const semana = d.toLocaleDateString("es-CO", { weekday: "long" });
  const titulo = diaRelativo(inicio) || semana.charAt(0).toUpperCase() + semana.slice(1);
  if (!fin) return { titulo, detalle: `Desde el ${largo(inicio)}`, nota: "Sin fecha de cierre" };
  if (fin === inicio) return { titulo, detalle: largo(inicio) };
  const mismoMes = inicio.slice(0, 7) === fin.slice(0, 7);
  return { titulo, detalle: `${largo(inicio, !mismoMes)} al ${largo(fin)}` };
}

function etiquetaDeRuta(ruta: Ruta): string {
  return ruta.codigo || `ruta del ${formatearRango(ruta.fecha_inicio, ruta.fecha_fin)}`;
}

function nombreCorto(nombre: string): string {
  return nombre.trim().split(/\s+/).slice(0, 2).join(" ");
}

function horaDeActualizacion(fecha: Date): string {
  const hora = fecha.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
  return `${hora.startsWith("1:") ? "a la" : "a las"} ${hora}`;
}

const ATAJOS_FECHA = [
  { key: "hoy", label: "Hoy", titulo: "Las rutas de hoy", rango: rangoDeHoy },
  { key: "semana", label: "Semana", titulo: "Las rutas de esta semana", rango: () => rangoDeLaSemana() },
  { key: "mes", label: "Mes", titulo: "Las rutas de este mes", rango: () => rangoDelMes() },
] as const;

function ListaRutas({
  activa,
  preseleccion,
  onPreseleccionUsada,
  onCreadaDesdePlaneacion,
}: {
  activa: boolean;
  preseleccion: PreseleccionRuta | null;
  onPreseleccionUsada: () => void;
  onCreadaDesdePlaneacion: () => void;
}) {
  const { toast } = useToast();
  const {
    filtros, setFiltros, rutas, loading, error, actualizadoEn, recargar, guardar, eliminar, reemplazar,
  } = useRutas(activa);
  const { conductores, loading: conductoresLoading, agregar: agregarConductor } = useConductores();
  const tarifas = useTarifas(activa);
  const colores = useMemo(() => coloresDeConductores(conductores.map((c) => c.id)), [conductores]);
  const colorDe = (id: string) => (conductoresLoading ? null : colorDeConductor(colores, id));

  const [modalAbierto, setModalAbierto] = useState(false);
  const [nuevoConductorAbierto, setNuevoConductorAbierto] = useState(false);
  const [rutaEditando, setRutaEditando] = useState<Ruta | null>(null);
  const [preseleccionModal, setPreseleccionModal] = useState<PreseleccionRuta | null>(null);
  const [expandidas, setExpandidas] = useEstadoSesion<Set<number>>("rutas:expandidas", () => new Set());
  const [eliminando, setEliminando] = useState<number | null>(null);
  const [porEliminar, setPorEliminar] = useState<{ ruta: Ruta; aviso: string | null } | null>(null);
  const [masFiltros, setMasFiltros] = useEstadoSesion("rutas:masFiltros", false);

  const atajoActivo = ATAJOS_FECHA.find((a) => {
    const r = a.rango();
    return r.desde === filtros.desde && r.hasta === filtros.hasta;
  })?.key;
  const filtrosPuestos = (atajoActivo ? 0 : 1) + (filtros.conductor ? 1 : 0) + (filtros.estado ? 1 : 0);

  React.useEffect(() => {
    if (!preseleccion) return;
    setRutaEditando(null);
    setPreseleccionModal(preseleccion);
    setModalAbierto(true);
    onPreseleccionUsada();
  }, [preseleccion, onPreseleccionUsada]);

  const totales = useMemo(() => {
    const conductoresActivos = new Set(rutas.map((r) => r.conductor_contact_id)).size;
    const enCurso = rutas.filter((r) => r.estado === "en_curso").length;
    const completadas = rutas.filter((r) => r.estado === "completada").length;
    const novedades = rutas.reduce((n, r) => n + progresoDeRuta(r).novedades, 0);
    const noSePudo = rutas.reduce((n, r) => n + progresoDeRuta(r).noSePudo, 0);
    return { conductoresActivos, enCurso, completadas, novedades, noSePudo };
  }, [rutas]);

  const conductoresEnRango = useMemo(() => {
    const mapa = new Map<string, { id: string; nombre: string; rutas: number }>();
    for (const r of rutas) {
      const actual = mapa.get(r.conductor_contact_id) ?? {
        id: r.conductor_contact_id,
        nombre: r.conductor_nombre || r.conductor_contact_id,
        rutas: 0,
      };
      actual.rutas++;
      mapa.set(r.conductor_contact_id, actual);
    }
    return Array.from(mapa.values()).sort((a, b) => b.rutas - a.rutas || a.nombre.localeCompare(b.nombre, "es"));
  }, [rutas]);

  const abrirNueva = () => {
    setRutaEditando(null);
    setPreseleccionModal(null);
    setModalAbierto(true);
  };

  const abrirEdicion = (ruta: Ruta) => {
    setRutaEditando(ruta);
    setPreseleccionModal(null);
    setModalAbierto(true);
  };

  const alternar = (id: number) =>
    setExpandidas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const ocultarDesdeAbajo = (id: number, boton: HTMLElement) => {
    const tarjeta = boton.closest("li");
    alternar(id);
    requestAnimationFrame(() => tarjeta?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  const handleGuardar = async (payload: any, id?: number) => {
    await guardar(payload, id);
    if (!id && preseleccionModal) {
      setPreseleccionModal(null);
      onCreadaDesdePlaneacion();
    }
    toast({
      variant: "success",
      title: id ? "Ruta actualizada" : "Ruta creada",
      description: id
        ? "Los cambios de la ruta se guardaron."
        : "La ruta quedó registrada con sus paradas.",
    });
  };

  const handleEliminar = async (ruta: Ruta) => {
    const etiqueta = etiquetaDeRuta(ruta);
    if (ruta.estado_pago !== "pendiente" || ruta.corte_id != null) {
      toast({
        variant: "destructive",
        title: "No se puede eliminar",
        description: `${etiqueta} ya está en una cuenta de cobro aprobada.`,
      });
      return;
    }
    if (ruta.paradas.some(paradaConRegistro)) {
      setPorEliminar({ ruta, aviso: null });
      return;
    }
    if (!window.confirm(`¿Eliminar la ${etiqueta}? Se borran también sus paradas.`)) return;
    setEliminando(ruta.id);
    try {
      await eliminar(ruta.id);
      toast({ variant: "success", title: "Ruta eliminada", description: `Se eliminó ${etiqueta}.` });
    } catch (e: any) {
      if (e instanceof ErrorAlEliminar && e.pideConfirmacion) {
        setPorEliminar({ ruta, aviso: e.message });
        return;
      }
      toast({
        variant: "destructive",
        title: "No se pudo eliminar",
        description: e?.message || "Intenta nuevamente.",
      });
    } finally {
      setEliminando(null);
    }
  };

  const eliminarConFrase = async (confirmacion: string) => {
    if (!porEliminar) return;
    const { ruta } = porEliminar;
    await eliminar(ruta.id, confirmacion);
    setPorEliminar(null);
    toast({
      variant: "success",
      title: "Ruta eliminada",
      description: `Se eliminó ${etiquetaDeRuta(ruta)} con su evidencia.`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary grid place-items-center flex-shrink-0">
            <RouteIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-foreground">Rutas de conductores</h2>
            <p className="mt-0.5 text-sm text-muted-foreground max-sm:hidden">
              Logística asigna qué se entrega y qué se recoge; el conductor lo registra con fotos y firma.
            </p>
            {actualizadoEn && (
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                Se actualiza sola cada 30 segundos. Última vez {horaDeActualizacion(actualizadoEn)}
              </p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-shrink-0 sm:items-center">
          <button type="button" onClick={recargar} disabled={loading} className={`${botonSecundario} max-sm:h-11`}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => setNuevoConductorAbierto(true)}
            className={`${botonSecundario} max-sm:order-last max-sm:col-span-2 max-sm:h-11`}
          >
            <UserPlus className="h-4 w-4" />
            Nuevo conductor
          </button>
          <button type="button" onClick={abrirNueva} className={`${botonPrimario} max-sm:h-11`}>
            <Plus className="h-4 w-4" />
            Nueva ruta
          </button>
        </div>
      </div>

      {!conductoresLoading && conductores.length === 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900 dark:text-amber-100">
              Ningún contacto tiene el rol <strong>Conductores</strong> todavía. Crea uno aquí, o asígnale el
              rol a un contacto desde Contactos Prestadores, en su detalle, y aparecerá aquí automáticamente.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNuevoConductorAbierto(true)}
            className={`${botonSecundario} flex-shrink-0 max-sm:h-11`}
          >
            <UserPlus className="h-4 w-4" />
            Crear conductor
          </button>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          <div className={masFiltros ? "" : "max-sm:hidden"}>
            <label className={etiquetaClass} htmlFor="f-desde">Desde</label>
            <input
              id="f-desde"
              type="date"
              value={filtros.desde}
              onChange={(e) => setFiltros((p) => ({ ...p, desde: e.target.value }))}
              className={`${inputClass} ${campoTactil}`}
            />
          </div>
          <div className={masFiltros ? "" : "max-sm:hidden"}>
            <label className={etiquetaClass} htmlFor="f-hasta">Hasta</label>
            <input
              id="f-hasta"
              type="date"
              value={filtros.hasta}
              onChange={(e) => setFiltros((p) => ({ ...p, hasta: e.target.value }))}
              className={`${inputClass} ${campoTactil}`}
            />
          </div>
          <div className={`max-sm:col-span-2 ${masFiltros ? "" : "max-sm:hidden"}`}>
            <label className={etiquetaClass} htmlFor="f-conductor">Conductor</label>
            <select
              id="f-conductor"
              value={filtros.conductor}
              onChange={(e) => setFiltros((p) => ({ ...p, conductor: e.target.value }))}
              className={`${selectClass} ${campoTactil}`}
            >
              <option value="">Todos</option>
              {conductores.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </div>
          <div className={`max-sm:col-span-2 ${masFiltros ? "" : "max-sm:hidden"}`}>
            <label className={etiquetaClass} htmlFor="f-estado">Estado</label>
            <select
              id="f-estado"
              value={filtros.estado}
              onChange={(e) => setFiltros((p) => ({ ...p, estado: e.target.value }))}
              className={`${selectClass} ${campoTactil}`}
            >
              <option value="">Todos</option>
              {ESTADOS_RUTA.map((s) => (
                <option key={s} value={s}>{ESTADO_RUTA_UI[s].label}</option>
              ))}
            </select>
          </div>
          <div className="max-sm:col-span-2 max-sm:order-first">
            <label className={`${etiquetaClass} max-sm:sr-only`} htmlFor="f-q">Buscar</label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  id="f-q"
                  type="text"
                  value={filtros.q}
                  onChange={(e) => setFiltros((p) => ({ ...p, q: e.target.value }))}
                  className={`${inputClass} pl-8 ${campoTactil}`}
                  placeholder="RT, COT o cliente"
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

          <div
            className="col-span-2 order-first flex gap-1 rounded-lg border border-border bg-muted p-1 sm:hidden"
            role="group"
            aria-label="Fechas"
          >
            {ATAJOS_FECHA.map((a) => {
              const activo = atajoActivo === a.key;
              return (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => setFiltros((p) => ({ ...p, ...a.rango() }))}
                  aria-pressed={activo}
                  title={a.titulo}
                  className={`h-9 flex-1 rounded-md px-2 text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                    activo ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {rutas.length > 0 && (
        <FranjaCifras
          cifras={[
            { etiqueta: "Rutas", valor: rutas.length },
            { etiqueta: "Conductores", valor: totales.conductoresActivos },
            { etiqueta: "En curso", valor: totales.enCurso, tono: "text-sky-700 dark:text-sky-300" },
            { etiqueta: "Completadas", valor: totales.completadas, tono: "text-emerald-700 dark:text-emerald-300" },
          ]}
        >
          {totales.novedades > 0 && (
            <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
              <AlertTriangle className="h-3.5 w-3.5" />
              {totales.novedades} novedad{totales.novedades === 1 ? "" : "es"} por revisar
            </span>
          )}
          {totales.noSePudo > 0 && (
            <span className={`${chipClass} bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-400/40`}>
              <XCircle className="h-3.5 w-3.5" />
              {totales.noSePudo} no se pudo
            </span>
          )}
        </FranjaCifras>
      )}
      {rutas.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-sm:hidden">
          <Tarjeta
            icono={<RouteIcon className="h-5 w-5" />}
            etiqueta="Rutas en el rango"
            valor={String(rutas.length)}
            nota={formatearRango(filtros.desde, filtros.hasta)}
          />
          <Tarjeta
            icono={<UserRound className="h-5 w-5" />}
            etiqueta="Conductores"
            valor={String(totales.conductoresActivos)}
            nota={totales.conductoresActivos === 1 ? "con ruta asignada" : "con rutas asignadas"}
          />
          <Tarjeta
            tono="cielo"
            icono={<Activity className="h-5 w-5" />}
            etiqueta="En curso"
            valor={String(totales.enCurso)}
            nota={totales.enCurso === 0 ? "Nadie está en ruta ahora" : "En ruta ahora mismo"}
          />
          <Tarjeta
            tono={totales.novedades ? "ambar" : "esmeralda"}
            icono={totales.novedades ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            etiqueta="Completadas"
            valor={String(totales.completadas)}
            nota={
              totales.novedades
                ? `${totales.novedades} novedad${totales.novedades === 1 ? "" : "es"} por revisar`
                : `${Math.round((totales.completadas / rutas.length) * 100)}% de las rutas del rango`
            }
          />
        </div>
      )}

      {rutas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Color de cada conductor">
          <span className="text-[13px] text-muted-foreground">Cada conductor tiene su color:</span>
          {conductoresEnRango.map((c) => {
            const activo = filtros.conductor === c.id;
            const color = colorDe(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setFiltros((p) => ({ ...p, conductor: p.conductor === c.id ? "" : c.id }))}
                aria-pressed={activo}
                title={activo ? "Volver a ver todos los conductores" : `Ver solo las rutas de ${c.nombre}`}
                className={`inline-flex h-10 md:h-8 items-center gap-2 rounded-full border px-3 text-[13px] font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                  activo
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <span
                  aria-hidden
                  className={`h-3 w-3 flex-shrink-0 rounded-full ${color ? "" : "bg-muted-foreground/40"}`}
                  style={color ? { background: color } : undefined}
                />
                {nombreCorto(c.nombre)}
                <span className={`tabular-nums ${activo ? "text-background/70" : "text-muted-foreground"}`}>
                  {c.rutas}
                </span>
                {activo && <X className="h-3.5 w-3.5" />}
              </button>
            );
          })}
        </div>
      )}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-200">
          {error}
        </div>
      ) : loading && rutas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Cargando rutas…</p>
        </div>
      ) : rutas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 sm:p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-muted grid place-items-center text-muted-foreground mb-3">
            <RouteIcon className="h-5 w-5" />
          </div>
          <p className="text-base font-medium text-foreground">No hay rutas en este rango de fechas</p>
          <p className="mt-1 text-sm text-muted-foreground">Cambia las fechas de arriba o crea una ruta nueva.</p>
          <button type="button" onClick={abrirNueva} className={botonPrimario + " mt-4"}>
            <Plus className="h-4 w-4" />
            Crear la primera ruta
          </button>
        </div>
      ) : (
        <div className="@container">
          <div
            className={`hidden @min-[58rem]:grid ${COLUMNAS} gap-2.5 px-5 pb-2 text-[13px] font-medium text-muted-foreground`}
            aria-hidden
          >
            <span>Ruta</span>
            <span>Fecha</span>
            <span>Conductor</span>
            <span>Avance</span>
            <span />
          </div>

          <ul className="space-y-3">
            {rutas.map((ruta) => {
              const abierta = expandidas.has(ruta.id);
              const estadoUi = ESTADO_RUTA_UI[ruta.estado];
              const fecha = fechaDeRuta(ruta.fecha_inicio, ruta.fecha_fin);
              const etiqueta = ruta.codigo ?? ruta.id;
              const color = colorDe(ruta.conductor_contact_id);
              return (
                <li
                  key={ruta.id}
                  className={`relative scroll-mt-4 rounded-xl border bg-card shadow-sm overflow-hidden ${
                    abierta ? "border-foreground/25 ring-1 ring-foreground/10" : "border-border"
                  }`}
                >
                  <FranjaConductor color={color} />
                  <TarjetaCelular
                    ruta={ruta}
                    tarifas={tarifas.cargado ? tarifas.vigentes.get(ruta.conductor_contact_id) ?? [] : undefined}
                    color={color}
                    abierta={abierta}
                    eliminando={eliminando === ruta.id}
                    onAlternar={() => alternar(ruta.id)}
                    onEditar={() => abrirEdicion(ruta)}
                    onEliminar={() => handleEliminar(ruta)}
                  />

                  <div className={`hidden @2xl:grid @2xl:grid-cols-3 ${COLUMNAS} gap-x-2.5 gap-y-4 px-5 py-4 @min-[58rem]:items-center`}>
                    <div className="min-w-0">
                      <span className={`${rotuloClass} @min-[58rem]:sr-only`}>Ruta</span>
                      <p className="font-mono text-[15px] font-semibold text-foreground">
                        {ruta.codigo || `#${ruta.id}`}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className={`${chipClass} whitespace-nowrap ${estadoUi.clase}`}>{estadoUi.label}</span>
                        {ruta.estado_pago !== "pendiente" && (
                          <span className={`${chipClass} bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 ring-indigo-400/30`}>
                            {ruta.estado_pago === "liquidada" ? "Liquidada" : "Pagada"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[13px] text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5" />
                        {resumenParadas(ruta.paradas)}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <span className={`${rotuloClass} @min-[58rem]:sr-only`}>Fecha</span>
                      <p className="text-sm font-semibold text-foreground">{fecha.titulo}</p>
                      <p className="text-sm text-muted-foreground">{fecha.detalle}</p>
                      {fecha.nota && <p className="text-[13px] text-muted-foreground">{fecha.nota}</p>}
                      <TiemposRuta
                        ruta={ruta}
                        tarifas={tarifas.cargado ? tarifas.vigentes.get(ruta.conductor_contact_id) ?? [] : undefined}
                      />
                    </div>

                    <div className="min-w-0">
                      <span className={`${rotuloClass} @min-[58rem]:sr-only`}>Conductor</span>
                      <div className="flex items-center gap-2.5">
                        <AvatarConductor nombre={ruta.conductor_nombre} color={color} />
                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-foreground break-words">
                            {ruta.conductor_nombre || ruta.conductor_contact_id}
                          </p>
                          <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
                            <Truck className="h-3.5 w-3.5" />
                            {ruta.vehiculo || "Sin vehículo"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="min-w-0">
                      <span className={`${rotuloClass} @min-[58rem]:sr-only`}>Avance</span>
                      <AvanceFases ruta={ruta} />
                    </div>

                    <div className="col-span-full @min-[58rem]:col-span-1 flex items-center gap-1 @min-[58rem]:justify-end">
                      <button
                        type="button"
                        onClick={() => alternar(ruta.id)}
                        className={`${botonSecundarioCompacto} whitespace-nowrap`}
                        aria-expanded={abierta}
                        aria-label={abierta ? `Ocultar el detalle de ${etiqueta}` : `Ver el detalle de ${etiqueta}`}
                      >
                        {abierta ? "Ocultar" : "Ver detalle"}
                        <ChevronDown className={`h-4 w-4 transition-transform ${abierta ? "rotate-180" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => abrirEdicion(ruta)}
                        className={botonIcono}
                        aria-label={`Editar ruta ${etiqueta}`}
                        title="Editar la ruta"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEliminar(ruta)}
                        disabled={eliminando === ruta.id}
                        className={`${botonIcono} text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400`}
                        aria-label={`Eliminar ruta ${etiqueta}`}
                        title="Eliminar la ruta"
                      >
                        {eliminando === ruta.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {abierta && (
                    <DetalleRuta
                      ruta={ruta}
                      onCambio={reemplazar}
                      onRecargar={recargar}
                      tarifas={tarifas.cargado ? tarifas.vigentes.get(ruta.conductor_contact_id) ?? [] : undefined}
                    />
                  )}
                  {abierta && (
                    <div className="bg-muted/30 px-3 pb-4 @2xl:hidden">
                      <button
                        type="button"
                        onClick={(e) => ocultarDesdeAbajo(ruta.id, e.currentTarget)}
                        className={`${botonTactil} w-full`}
                      >
                        <ChevronUp className="h-4 w-4" />
                        Ocultar el detalle de {etiqueta}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <RutaModal
        isOpen={modalAbierto}
        onClose={() => setModalAbierto(false)}
        onSave={handleGuardar}
        ruta={rutaEditando}
        preseleccion={rutaEditando ? null : preseleccionModal}
        conductores={conductores}
        conductoresLoading={conductoresLoading}
        onConductorCreado={agregarConductor}
      />

      <NuevoConductorModal
        isOpen={nuevoConductorAbierto}
        onClose={() => setNuevoConductorAbierto(false)}
        onCreado={agregarConductor}
        notaFinal="Ya aparece en la lista de conductores para asignarle rutas."
      />

      <EliminarRutaModal
        ruta={porEliminar?.ruta ?? null}
        aviso={porEliminar?.aviso ?? null}
        onClose={() => setPorEliminar(null)}
        onEliminar={eliminarConFrase}
      />
    </div>
  );
}

function TarjetaCelular({
  ruta, tarifas, color, abierta, eliminando, onAlternar, onEditar, onEliminar,
}: {
  ruta: Ruta;
  tarifas?: TarifaAplicable[];
  color: string | null;
  abierta: boolean;
  eliminando: boolean;
  onAlternar: () => void;
  onEditar: () => void;
  onEliminar: () => void;
}) {
  const estadoUi = ESTADO_RUTA_UI[ruta.estado];
  const fecha = fechaDeRuta(ruta.fecha_inicio, ruta.fecha_fin);
  const etiqueta = ruta.codigo ?? ruta.id;

  return (
    <div className="@2xl:hidden">
      <div className="cursor-pointer px-4 pt-4 pb-3" onClick={onAlternar}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <AvatarConductor nombre={ruta.conductor_nombre} color={color} className="mt-0.5 h-10 w-10 text-sm" />
            <div className="min-w-0">
              <p className="font-mono text-[15px] font-semibold text-foreground">{ruta.codigo || `#${ruta.id}`}</p>
              <p className="mt-0.5 text-[15px] font-medium text-foreground break-words">
                {ruta.conductor_nombre || ruta.conductor_contact_id}
              </p>
            </div>
          </div>
          <div className="flex flex-shrink-0 flex-col items-end gap-1">
            <span className={`${chipClass} whitespace-nowrap ${estadoUi.clase}`}>{estadoUi.label}</span>
            {ruta.estado_pago !== "pendiente" && (
              <span className={`${chipClass} bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 ring-indigo-400/30`}>
                {ruta.estado_pago === "liquidada" ? "Liquidada" : "Pagada"}
              </span>
            )}
          </div>
        </div>

        <div className="mt-2 space-y-1 text-[13px] text-muted-foreground">
          <p className="flex items-start gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
            <span>
              <span className="font-semibold text-foreground">{fecha.titulo}</span> · {fecha.detalle}
              {fecha.nota && <> · {fecha.nota}</>}
            </span>
          </p>
          <p className="flex items-start gap-1.5">
            <Truck className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
            <span className="break-words">
              {ruta.vehiculo || "Sin vehículo"} · {resumenParadas(ruta.paradas)}
            </span>
          </p>
        </div>

        <div className="mt-3">
          <AvanceFases ruta={ruta} enLinea />
        </div>
        <TiemposRuta ruta={ruta} enLinea tarifas={tarifas} />
      </div>

      <div className="flex items-center gap-2 border-t border-border px-4 py-3">
        <button
          type="button"
          onClick={onAlternar}
          className={`${botonTactil} min-w-0 flex-1`}
          aria-expanded={abierta}
          aria-label={abierta ? `Ocultar el detalle de ${etiqueta}` : `Ver el detalle de ${etiqueta}`}
        >
          {abierta ? "Ocultar detalle" : "Ver detalle"}
          <ChevronDown className={`h-4 w-4 transition-transform ${abierta ? "rotate-180" : ""}`} />
        </button>
        <button
          type="button"
          onClick={onEditar}
          className={botonIconoTactil}
          aria-label={`Editar ruta ${etiqueta}`}
          title="Editar la ruta"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onEliminar}
          disabled={eliminando}
          className={`${botonIconoTactil} text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400`}
          aria-label={`Eliminar ruta ${etiqueta}`}
          title="Eliminar la ruta"
        >
          {eliminando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function AvanceFases({
  ruta,
  enLinea = false,
}: {
  ruta: Ruta;
  enLinea?: boolean;
}) {
  const p = progresoDeRuta(ruta);
  const total = p.entregas.total + p.recogidas.total;
  const hechas = p.entregas.hechas + p.recogidas.hechas;
  const porcentaje = total ? Math.round((hechas / total) * 100) : 0;

  return (
    <div className="space-y-1.5">
      {total > 0 ? (
        <>
          <div className="h-2 rounded-full bg-muted overflow-hidden" aria-hidden>
            <div
              className={`h-full rounded-full ${porcentaje === 100 ? "bg-emerald-500" : "bg-sky-500"}`}
              style={{ width: `${porcentaje}%` }}
            />
          </div>
          <div className={`text-[13px] text-foreground tabular-nums leading-snug ${enLinea ? "flex flex-wrap gap-x-4" : ""}`}>
            {p.entregas.total > 0 && (
              <p>
                Entregas: <strong className="font-semibold">{p.entregas.hechas} de {p.entregas.total}</strong>
              </p>
            )}
            {p.recogidas.total > 0 && (
              <p>
                Recogidas: <strong className="font-semibold">{p.recogidas.hechas} de {p.recogidas.total}</strong>
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="text-[13px] text-muted-foreground">Sin entregas ni recogidas activas</p>
      )}
      {(p.novedades > 0 || p.noSePudo > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {p.novedades > 0 && (
            <span className={`${chipClass} bg-amber-500/10 text-amber-800 dark:text-amber-300 ring-amber-400/40`}>
              <AlertTriangle className="h-3.5 w-3.5" />
              {p.novedades} novedad{p.novedades === 1 ? "" : "es"}
            </span>
          )}
          {p.noSePudo > 0 && (
            <span className={`${chipClass} bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-rose-400/40`}>
              <XCircle className="h-3.5 w-3.5" />
              {p.noSePudo} no se pudo
            </span>
          )}
        </div>
      )}
    </div>
  );
}

type Vista = "planeacion" | "rutas" | "cobros" | "tarifas" | "guia";

const VISTAS: { key: Vista; label: string; corto: string; descripcion: string; icon: typeof RouteIcon }[] = [
  { key: "planeacion", label: "Planeación", corto: "Planeación", descripcion: "Qué falta asignar", icon: LayoutList },
  { key: "rutas", label: "Rutas", corto: "Rutas", descripcion: "Cómo va cada ruta", icon: RouteIcon },
  { key: "cobros", label: "Cuentas de cobro", corto: "Cobros", descripcion: "Revisar lo que cobra cada conductor", icon: Banknote },
  { key: "tarifas", label: "Valor hora", corto: "Valor hora", descripcion: "Lo que gana cada conductor", icon: Clock },
  { key: "guia", label: "Cómo funciona", corto: "Guía", descripcion: "De la ruta al pago", icon: CircleHelp },
];

const CLAVES_VISTA = VISTAS.map((v) => v.key);

export default function RutasConductores({ visible = true }: { visible?: boolean }) {
  const [vista, cambiarVista] = usePestanaUrl("vista", CLAVES_VISTA, "rutas");
  const [preseleccion, setPreseleccion] = useState<PreseleccionRuta | null>(null);
  const [planeacionVisitada, setPlaneacionVisitada] = useState(() => vista === "planeacion");
  const [creadasDesdePlaneacion, setCreadasDesdePlaneacion] = useState(0);

  const irA = (v: Vista) => {
    if (v === "planeacion") setPlaneacionVisitada(true);
    cambiarVista(v);
  };

  const crearDesdePlaneacion = (p: PreseleccionRuta) => {
    setPreseleccion(p);
    cambiarVista("rutas");
  };
  const limpiarPreseleccion = React.useCallback(() => setPreseleccion(null), []);
  const alCrearDesdePlaneacion = React.useCallback(() => setCreadasDesdePlaneacion((n) => n + 1), []);

  return (
    <div className="space-y-4">
      <div
        className="grid grid-cols-5 sm:inline-flex sm:flex-wrap sm:items-stretch rounded-xl border border-border bg-muted p-1 gap-1"
        role="tablist"
      >
        {VISTAS.map((v, i) => {
          const activa = vista === v.key;
          const esGuia = v.key === "guia";
          return (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => irA(v.key)}
              className={`flex flex-col sm:flex-row items-center gap-1 sm:gap-3 rounded-lg px-2 sm:px-4 py-2 text-center sm:text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
                activa ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
              }`}
            >
              <span
                className={`h-6 w-6 sm:h-7 sm:w-7 rounded-full grid place-items-center text-[13px] max-sm:text-xs font-semibold flex-shrink-0 ${
                  activa ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground ring-1 ring-border"
                }`}
                aria-hidden
              >
                {esGuia ? <v.icon className="h-4 w-4" /> : i + 1}
              </span>
              <span>
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  {!esGuia && <v.icon className="w-4 h-4 max-sm:hidden" />}
                  <span className="sm:hidden">{v.corto}</span>
                  <span className="max-sm:hidden">{v.label}</span>
                </span>
                <span className="block text-[13px] text-muted-foreground max-sm:hidden">{v.descripcion}</span>
              </span>
            </button>
          );
        })}
      </div>

      {planeacionVisitada && (
        <div className={vista === "planeacion" ? "" : "hidden"}>
          <PlaneacionRutas
            activa={visible && vista === "planeacion"}
            onCrearRuta={crearDesdePlaneacion}
            rutasCreadas={creadasDesdePlaneacion}
          />
        </div>
      )}
      <div className={vista === "rutas" ? "" : "hidden"}>
        <ListaRutas
          activa={visible && vista === "rutas"}
          preseleccion={preseleccion}
          onPreseleccionUsada={limpiarPreseleccion}
          onCreadaDesdePlaneacion={alCrearDesdePlaneacion}
        />
      </div>
      {vista === "cobros" && <CuentasConductores activa={visible} onIrAValorHora={() => irA("tarifas")} />}
      {vista === "tarifas" && <ValorHoraConductores activa={visible} />}
      {vista === "guia" && <GuiaRutas onIr={irA} />}
    </div>
  );
}

const TONOS_TARJETA = {
  neutro: "bg-primary/10 text-primary",
  cielo: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  ambar: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  esmeralda: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
} as const;

function Tarjeta({
  icono, etiqueta, valor, nota, tono = "neutro",
}: {
  icono: React.ReactNode;
  etiqueta: string;
  valor: string;
  nota?: string;
  tono?: keyof typeof TONOS_TARJETA;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-2.5">
        <span className={`h-9 w-9 rounded-lg grid place-items-center ${TONOS_TARJETA[tono]}`}>{icono}</span>
        <span className="text-sm font-medium text-foreground">{etiqueta}</span>
      </div>
      <div className="mt-3 text-3xl font-semibold text-foreground tabular-nums">{valor}</div>
      {nota && <div className="mt-1 text-sm text-muted-foreground">{nota}</div>}
    </div>
  );
}

