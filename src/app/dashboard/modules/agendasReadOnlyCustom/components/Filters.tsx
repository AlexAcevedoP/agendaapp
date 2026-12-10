"use client";

import React from "react";
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, SlidersHorizontal } from "lucide-react";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { formatISODate } from "../../calendarioComun/utils/date";
import { useOpcionesFiltroTags } from "@/hooks/useTagsServicio";

interface FiltersProps {
  year: number;
  setYear: (y: number) => void;
  total: number;
  loading: boolean;
  view: "day" | "week" | "month" | "list";
  setView: (v: "day" | "week" | "month" | "list") => void;
  currentDate: Date;
  setCurrentDate: (d: Date) => void;
  onToday: () => void;
  onPrev: () => void;
  onNext: () => void;
  serviceType: string | null;
  tag: string | null;
  setFilters: React.Dispatch<
    React.SetStateAction<{
      dateRange: { from: Date; to: Date } | null;
      serviceType: string | null;
      tag: string | null;
      cotizacion: string | null;
    }>
  >;
  from: Date;
  to: Date;
  cotizacion: string | null;
  dateRange?: { from: Date; to: Date } | null;
  onClearAll?: () => void;
  onRefresh?: () => void;
  hideDayView?: boolean;
  acciones?: React.ReactNode;
}

export default function Filters({ year, setYear, total, loading, view, setView, currentDate, setCurrentDate, onToday, onPrev, onNext, serviceType, tag, setFilters, from, to, cotizacion, dateRange, onClearAll, onRefresh, hideDayView, acciones }: FiltersProps) {
  const [cotizacionSearch, setCotizacionSearch] = React.useState(cotizacion || '');
  const [panelAbierto, setPanelAbierto] = React.useState(false);

  const handleCotizacionSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setCotizacionSearch(value);
    if (!value) {
      setFilters({ dateRange: null, serviceType, tag, cotizacion: null });
    } else {
      setFilters({ dateRange: null, serviceType, tag, cotizacion: value });
    }
  };
  const currentYear = diaCalendarioColombia().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1];
  const { opciones: tagOptions, cargado: tagsCargados } = useOpcionesFiltroTags();
  React.useEffect(() => {
    if (tag && tagsCargados && !tagOptions.includes(tag)) {
      setFilters(prev => ({ ...prev, tag: null }));
    }
  }, [tag, tagsCargados, tagOptions, setFilters]);
  const filtrosActivos = [cotizacionSearch.trim(), dateRange, serviceType, tag, year !== currentYear ? year : null].filter(Boolean).length;
  const plegable = panelAbierto ? '' : 'movil-md:hidden';
  const flechaMovil = 'movil-md:flex movil-md:h-11 movil-md:w-11 movil-md:shrink-0 movil-md:items-center movil-md:justify-center movil-md:rounded-md movil-md:border movil-md:border-input movil-md:bg-background movil-md:p-0';
  return (
    <section className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-center justify-between gap-3 flex-wrap movil-md:hidden">
        <h3 className="text-base font-medium text-foreground">Calendario</h3>
        <div className="text-sm text-muted-foreground">
          {loading ? "Cargando..." : `${total} resultados`}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-3 movil-md:mt-0">
        <div className="flex flex-col gap-1">
          <label className="text-sm text-muted-foreground movil-md:sr-only">Vista</label>
          <div className="flex h-10 rounded-md border border-input bg-background overflow-hidden pointer-coarse:h-11 movil-md:h-11">
            {!hideDayView && <button onClick={() => setView("day")} className={`px-3 text-sm border-r border-input ${view === 'day' ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'} movil-md:flex-1`}>Día</button>}
            <button onClick={() => setView("week")} className={`px-3 text-sm border-r border-input ${view === 'week' ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'} movil-md:flex-1`}>Semana</button>
            <button onClick={() => setView("month")} className={`px-3 text-sm border-r border-input ${view === 'month' ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'} movil-md:flex-1`}>Mes</button>
            <button onClick={() => setView("list")} className={`px-3 text-sm ${view === 'list' ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'} movil-md:flex-1`}>Lista</button>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm text-muted-foreground movil-md:sr-only">Navegación</label>
          <div className="h-10 rounded-md border border-input bg-background px-2 flex items-center gap-2 text-sm text-foreground movil-md:h-auto movil-md:border-0 movil-md:bg-transparent movil-md:px-0">
            <button onClick={onPrev} aria-label="Anterior" className={`px-2 py-1 rounded hover:bg-muted area-tactil ${flechaMovil}`}>
              <span className="movil-md:hidden">Anterior</span>
              <ChevronLeft className="hidden movil-md:block w-5 h-5" aria-hidden="true" />
            </button>
            <button onClick={onToday} className="px-2 py-1 rounded hover:bg-muted area-tactil movil-md:h-11 movil-md:flex-1 movil-md:rounded-md movil-md:border movil-md:border-input movil-md:bg-background">Presente</button>
            <button onClick={onNext} aria-label="Siguiente" className={`px-2 py-1 rounded hover:bg-muted area-tactil ${flechaMovil}`}>
              <span className="movil-md:hidden">Siguiente</span>
              <ChevronRight className="hidden movil-md:block w-5 h-5" aria-hidden="true" />
            </button>
            <span className="ml-2 text-muted-foreground truncate movil-md:hidden">
              {from.toLocaleDateString('es-CO')} – {to.toLocaleDateString('es-CO')}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPanelAbierto((abierto) => !abierto)}
          aria-expanded={panelAbierto}
          className="hidden movil-md:flex h-11 w-full items-center gap-2 rounded-md border border-input bg-background px-3 text-sm text-foreground"
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="flex-1 text-left">Filtros y acciones</span>
          <span className="text-muted-foreground">{filtrosActivos === 0 ? 'Sin filtros' : filtrosActivos === 1 ? '1 filtro' : `${filtrosActivos} filtros`}</span>
          <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${panelAbierto ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <div className={`flex flex-col gap-1 ${plegable}`}>
          <label className="text-sm text-muted-foreground">Buscador</label>
          <div className="relative">
            <input
              type="text"
              placeholder="Buscar por cotización o nombre"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 pointer-coarse:h-11 pointer-coarse:pr-11"
              value={cotizacionSearch}
              onChange={handleCotizacionSearch}
            />
            {cotizacionSearch && (
              <button
                type="button"
                onClick={() => {
                  setCotizacionSearch('');
                  setFilters({ dateRange: null, serviceType, tag, cotizacion: null });
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground area-tactil"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className={`flex flex-col gap-1 ${plegable}`}>
          <label className="text-sm text-muted-foreground">Año</label>
          <select
            value={year}
            onChange={(e) => {
              const y = parseInt(e.target.value, 10);
              setYear(y);
              const newDate = new Date(y, 0, 1);
              setCurrentDate(newDate);
              setFilters(prev => ({ ...prev, dateRange: null }));
            }}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground pointer-coarse:h-11"
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div className={`flex flex-col gap-1 min-w-0 ${plegable}`}>
          <label className="text-sm text-muted-foreground">Fecha exacta</label>
          <div className="flex items-center gap-2 min-w-0">
            <input
              type="date"
              value={dateRange ? formatISODate(dateRange.from) : ""}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground min-w-0 pointer-coarse:h-11"
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  setFilters(prev => ({ ...prev, dateRange: null }));
                  return;
                }
                const d = new Date(val + 'T00:00:00');
                setFilters(prev => ({ ...prev, dateRange: { from: d, to: d }, serviceType, tag }));
                setView('week');
                setCurrentDate(d);
              }}
            />
          </div>
        </div>
        <div className={`col-span-1 xl:col-span-2 flex items-end gap-3 min-w-0 movil:flex-col movil:items-stretch ${plegable}`}>
          <div className="flex flex-col gap-1 w-44 shrink-0 movil:w-full">
            <label className="text-sm text-muted-foreground">Tipo de servicio</label>
            <select
              value={serviceType ?? ""}
              onChange={(e) => setFilters(prev => ({ ...prev, dateRange: null, serviceType: e.target.value || null, tag }))}
              className="h-10 w-44 rounded-md border border-input bg-background px-3 text-sm text-foreground pointer-coarse:h-11 movil:w-full"
            >
              <option value="">Todos</option>
              <option value="alquiler">Alquiler</option>
              <option value="reseller">Reseller</option>
              <option value="servicio">Servicio</option>
              <option value="venta">Venta</option>
            </select>
          </div>
          <div className="flex flex-col gap-1 flex-1 min-w-0">
            <label className="text-sm text-muted-foreground">Tag/Badge</label>
            <select
              value={tag ?? ""}
              onChange={(e) => setFilters(prev => ({ ...prev, dateRange: null, serviceType, tag: e.target.value || null }))}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground pointer-coarse:h-11"
            >
              <option value="">Todos</option>
              {tagOptions.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
        <div className={`col-span-1 md:col-span-3 xl:col-span-4 flex justify-end gap-2 movil-md:flex-wrap ${plegable}`}>
          {acciones}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap flex items-center gap-2 cursor-pointer pointer-coarse:h-11 movil-md:grow movil-md:justify-center"
            title="Actualizar datos"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            className="h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground hover:bg-muted whitespace-nowrap cursor-pointer pointer-coarse:h-11 movil-md:grow"
            onClick={() => {
              setCotizacionSearch('');
              setFilters({ dateRange: null, serviceType: null, tag: null, cotizacion: null });
              setView('week');
              setCurrentDate(diaCalendarioColombia());
              setYear(currentYear);
              onClearAll?.();
            }}
          >
            Limpiar
          </button>
        </div>
      </div>
    </section>
  );
}


