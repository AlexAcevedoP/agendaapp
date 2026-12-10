"use client";

import React from "react";
import { ListChecks, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import Filters from "./agendasReadOnlyCustom/components/Filters";
import CalendarGrid from "./agendasReadOnlyCustom/components/CalendarGrid";
import GestionChecklist from "./calendarioComun/components/GestionChecklist";
import { abrirGestionChecklist } from "./calendarioComun/hooks/useChecklist";
import GestionPlantillaWhatsApp from "./calendarioComun/components/GestionPlantillaWhatsApp";
import { abrirGestionPlantillaWhatsApp } from "./calendarioComun/hooks/usePlantillaWhatsApp";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { useCandelario } from "./agendasReadOnlyCustom/hooks/useCandelario";


export default function AgendaRH() {
  const {
    view, setView,
    filters, setFilters,
    year, setYear,
    currentDate, setCurrentDate,
    from, to,
    events, loading: calendarLoading, error, count,
    goToday, goPrev, goNext,
    refetchEvents,
  } = useCandelario();







  const renderCalendar = () => {
    return (
      <div className="space-y-4">
        <Filters
          year={year}
          setYear={setYear}
          total={count}
          loading={calendarLoading}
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
          acciones={
            <>
              <button
                type="button"
                onClick={() => abrirGestionChecklist()}
                className="h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground hover:bg-muted whitespace-nowrap flex items-center gap-2 cursor-pointer pointer-coarse:h-11 movil-md:grow movil-md:justify-center"
                title="Agregar, renombrar, ordenar y eliminar los ítems de la checklist"
              >
                <ListChecks className="w-4 h-4" />
                Editar checklist
              </button>
              <button
                type="button"
                onClick={() => abrirGestionPlantillaWhatsApp()}
                className="h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground hover:bg-muted whitespace-nowrap flex items-center gap-2 cursor-pointer pointer-coarse:h-11 movil-md:grow movil-md:justify-center"
                title="Cambiar el mensaje de WhatsApp para operarios en todas las cotizaciones"
              >
                <MessageCircle className="w-4 h-4" />
                Plantilla WhatsApp
              </button>
            </>
          }
        />
        <GestionChecklist />
        <GestionPlantillaWhatsApp />

        <CalendarGrid
          view={view}
          currentDate={currentDate}
          from={from}
          to={to}
          events={events}
          loading={calendarLoading}
          error={error}
          year={year}
          onRefresh={refetchEvents}
          allowTagsEditing={false}
          allowConfirmacion={false}
          allowChecklistEditing
          allowPlantillaWhatsApp
          permissions={{
            generalTab: 'editable',
            reportesTab: 'editable',
            cotizacionTab: 'editable',
            rolesTab: 'editable',
            comercialTab: 'readonly',
            comercialIndumentaria: 'readonly',
            comercialRefrigeriosCafe: 'readonly',
            fechaPrimeraConvocatoria: 'readonly',
            fechaSegundaConvocatoria: 'readonly'
          }}
        />

        <div className="flex items-center justify-between movil:flex-wrap movil:gap-2">
          <div className="text-sm text-gray-600">
            Mostrando {events.length} eventos
          </div>
          <div className="flex items-center gap-2">
            <select
              value={50}
              onChange={(e) => {
                const newPageSize = Number(e.target.value);
                refetchEvents();
              }}
              className="border rounded px-2 py-1 text-sm pointer-coarse:h-11"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="text-sm text-gray-600">por página</span>
          </div>
        </div>
      </div>
    );
  };


  return (
    <div className="space-y-4">
      {renderCalendar()}
    </div>
  );
}
