"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, CalendarDays, Warehouse, Loader2, Route as RouteIcon, Tags } from "lucide-react";
import Filters from "./calendarioComun/components/Filters";
import CalendarGrid from "./agendaLogistica/components/CalendarGrid";
import GestionTagsLogistica from "./agendaLogistica/components/GestionTagsLogistica";
import FiltroTagsLogistica from "./agendaLogistica/components/FiltroTagsLogistica";
import { abrirGestionTagsLogistica } from "./agendaLogistica/hooks/useCatalogoLogistica";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import SelectorSeccionEncabezado from "@/components/SelectorSeccionEncabezado";
import { useCandelario } from "./agendaLogistica/hooks/useCandelario";
import { useCobertura } from "./agendaLogistica/rutas/hooks/useSeguimiento";
import { normalizarCot } from "@/lib/rutas";

const InventarioBodega = React.lazy(
  () => import("./agendaLogistica/inventario/components/InventarioBodega")
);
const ReservasBodega = React.lazy(() => import("./agendaLogistica/reservas/ReservasBodega"));
const RutasConductores = React.lazy(() => import("./agendaLogistica/rutas/RutasConductores"));

type SubModulo = "agenda" | "inventario" | "reservas" | "rutas";

const MOSTRAR_INVENTARIO = true;

const SUBMODULOS: { key: SubModulo; label: string; corto?: string; icon: typeof CalendarDays }[] = [
  { key: "agenda", label: "Agenda", icon: CalendarDays },
  { key: "inventario", label: "Inventario y Bodega", corto: "Inventario", icon: Warehouse },
  { key: "reservas", label: "Reservas", icon: CalendarClock },
  { key: "rutas", label: "Rutas", icon: RouteIcon },
];

const SUBMODULOS_VISIBLES = SUBMODULOS.filter(
  (s) => MOSTRAR_INVENTARIO || (s.key !== "inventario" && s.key !== "reservas")
);

const CLAVES_SUBMODULO = SUBMODULOS_VISIBLES.map((s) => s.key);

export default function AgendaLogistica() {
  const [subModulo, setSubModulo] = usePestanaUrl("sub", CLAVES_SUBMODULO, "agenda");
  const [visitados, setVisitados] = useState<Set<SubModulo>>(() => new Set([subModulo]));

  const ir = (key: SubModulo) => {
    setVisitados((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    setSubModulo(key);
  };

  return (
    <div className="space-y-4">
      {SUBMODULOS_VISIBLES.length > 1 && (
        <SelectorSeccionEncabezado
          secciones={SUBMODULOS_VISIBLES}
          activa={subModulo}
          onCambiar={ir}
          ariaLabel="Secciones de Agenda Logística"
        />
      )}

      {visitados.has("agenda") && (
        <div className={subModulo === "agenda" ? "" : "hidden"}>
          <AgendaCalendario activo={subModulo === "agenda"} />
        </div>
      )}
      {visitados.has("inventario") && (
        <div className={subModulo === "inventario" ? "" : "hidden"}>
          <Suspense fallback={<CargandoSubModulo texto="Cargando inventario…" />}>
            <InventarioBodega />
          </Suspense>
        </div>
      )}
      {visitados.has("reservas") && (
        <div className={subModulo === "reservas" ? "" : "hidden"}>
          <Suspense fallback={<CargandoSubModulo texto="Cargando reservas…" />}>
            <ReservasBodega />
          </Suspense>
        </div>
      )}
      {visitados.has("rutas") && (
        <div className={subModulo === "rutas" ? "" : "hidden"}>
          <Suspense fallback={<CargandoSubModulo texto="Cargando rutas…" />}>
            <RutasConductores visible={subModulo === "rutas"} />
          </Suspense>
        </div>
      )}
    </div>
  );
}

function CargandoSubModulo({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
      <p className="text-sm text-muted-foreground">{texto}</p>
    </div>
  );
}

function AgendaCalendario({ activo }: { activo: boolean }) {
  const {
    view, setView,
    filters, setFilters,
    year, setYear,
    currentDate, setCurrentDate,
    from, to,
    events, loading, error, count,
    goToday, goPrev, goNext,
    refetchEvents,
  } = useCandelario();
  const [filtroTags, setFiltroTags] = useState<string[]>([]);

  const cots = useMemo(
    () => events.map((e) => normalizarCot(String(e.id))).filter((c): c is string => !!c),
    [events]
  );
  const { cobertura, listo: coberturaLista, recargar: recargarCobertura } = useCobertura(cots);
  const getCobertura = useCallback(
    (eventId: string) => {
      if (!coberturaLista) return null;
      const cot = normalizarCot(eventId);
      return cot ? cobertura[cot] : undefined;
    },
    [cobertura, coberturaLista]
  );

  useEffect(() => {
    if (activo) recargarCobertura();
  }, [activo, recargarCobertura]);
  const refrescar = useCallback(() => {
    refetchEvents();
    recargarCobertura();
  }, [refetchEvents, recargarCobertura]);

  return (
    <div className="space-y-4">
      <Filters
        year={year}
        setYear={setYear}
        total={count}
        loading={loading}
        view={view}
        setView={setView}
        currentDate={currentDate}
        setCurrentDate={setCurrentDate}
        serviceType={filters.serviceType}
        tag={filters.tag}
        setFilters={setFilters}
        showTagFilter={false}
        onToday={goToday}
        onPrev={goPrev}
        onNext={goNext}
        from={from}
        to={to}
        cotizacion={filters.cotizacion}
        dateRange={filters.dateRange}
        onClearAll={() => {
          setView('list');
          setCurrentDate(diaCalendarioColombia());
          setFiltroTags([]);
        }}
        onRefresh={refrescar}
        acciones={
          <>
          <FiltroTagsLogistica seleccionados={filtroTags} onCambiar={setFiltroTags} />
          <button
            type="button"
            onClick={() => abrirGestionTagsLogistica()}
            className="h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground hover:bg-muted whitespace-nowrap flex items-center gap-2 cursor-pointer pointer-coarse:h-11 movil-md:grow movil-md:justify-center"
            title="Crear, editar y ordenar los tags de la columna y los colores de fila"
          >
            <Tags className="w-4 h-4" />
            Gestionar tags
          </button>
          </>
        }
      />
      <GestionTagsLogistica />

      <CalendarGrid
        view={view}
        currentDate={currentDate}
        from={from}
        to={to}
        events={events}
        loading={loading}
        error={error}
        year={year}
        onRefresh={refrescar}
        getCobertura={getCobertura}
        filtroTags={filtroTags}
        permissions={{
          generalTab: 'readonly',
          reportesTab: 'readonly',
          cotizacionTab: 'readonly',
          rolesTab: 'readonly',
          comercialTab: 'readonly',
          fechaPrimeraConvocatoria: 'readonly',
        }}
      />
    </div>
  );
}
