"use client";

import React from "react";
import Filters from "./calendarioComun/components/Filters";
import CalendarGrid from "./agendasLectura/components/CalendarGrid";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { useCandelario } from "./calendarioComun/hooks/useCandelario";

export default function AgendasLectura() {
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
        onToday={goToday}
        onPrev={goPrev}
        onNext={goNext}
        from={from}
        to={to}
        cotizacion={filters.cotizacion}
        dateRange={filters.dateRange}
        onClearAll={() => {
          setView('week');
          setCurrentDate(diaCalendarioColombia());
        }}
        onRefresh={refetchEvents}
      />

      {(() => {
        return (
          <CalendarGrid
            view={view}
            currentDate={currentDate}
            from={from}
            to={to}
            events={events}
            loading={loading}
            error={error}
            year={year}
            onRefresh={refetchEvents}
            permissions={{
              generalTab: 'readonly',
              reportesTab: 'readonly',
              cotizacionTab: 'readonly',
              rolesTab: 'readonly',
              comercialTab: 'readonly',
              fechaPrimeraConvocatoria: 'readonly'
            }}
          />
        );
      })()}
    </div>
  );
}
