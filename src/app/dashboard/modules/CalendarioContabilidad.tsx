"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Clock, X, CheckCircle, AlertCircle, Search, RefreshCw, Calendar } from "lucide-react";
import Filters from "./calendarioContabilidad/components/Filters";
import CalendarGrid from "./calendarioContabilidad/components/CalendarGrid";
import { useCandelarioContabilidad } from "./calendarioContabilidad/hooks/useCandelarioContabilidad";
import DetallesCotizacionModal from "@/components/DetallesCotizacionModal";

interface AgendaItem {
  id: number;
  "FECHA COTIZACIÓN": string;
  COTIZACION: string;
  ESTADO: string;
  "PRIMER CONVOCATORIA": string;
  NIT: string;
  "NOMBRE PH O EMPRESA": string;
  "NOMBRE ADMIN": string;
  TAGS: string;
  SERVICIO: string;
  "AGENDADO POR": string;
  c_direccion_ph_empresa: string;
  c_address: string;
}

interface ApiResponse {
  data: AgendaItem[];
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  error?: boolean;
  message?: string;
}

export default function CalendarioContabilidad() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCotizacion, setSelectedCotizacion] = useState<string | null>(null);

  const {
    view, setView,
    filters, setFilters,
    year, setYear,
    currentDate, setCurrentDate,
    from, to,
    events, loading: calendarLoading, error, count,
    goToday, goPrev, goNext,
    refetchEvents,
  } = useCandelarioContabilidad();

  const handleRowClick = (cotizacionId: string) => {
    setSelectedCotizacion(cotizacionId);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedCotizacion(null);
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    } catch {
      return dateString;
    }
  };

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
          setFilters={setFilters}
          onToday={goToday}
          onPrev={goPrev}
          onNext={goNext}
          from={from}
          to={to}
          cotizacion={filters.cotizacion}
          dateRange={filters.dateRange}
          facturaEstado={filters.facturaEstado}
          onClearAll={() => {
            setView('list');
          }}
          onRefresh={refetchEvents}
        />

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
          permissions={{
            generalTab: 'readonly',
            reportesTab: 'readonly',
            cotizacionTab: 'readonly',
            rolesTab: 'readonly',
            comercialTab: 'editable',
            comercialIndumentaria: 'editable',
            comercialRefrigeriosCafe: 'editable',
            fechaPrimeraConvocatoria: 'editable',
            fechaSegundaConvocatoria: 'readonly'
          }}
          allowTagsEditing={false}
        />

        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Mostrando {events.length} eventos
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {renderCalendar()}

      <DetallesCotizacionModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        cotizacionId={selectedCotizacion}
        onStatusChange={() => {}}
      />
    </div>
  );
}
