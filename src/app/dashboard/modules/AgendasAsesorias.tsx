"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Clock, X, CheckCircle, AlertCircle, Search, RefreshCw, Calendar, Warehouse, BadgeDollarSign } from "lucide-react";
import Filters from "./agendasReadOnlyCustom/components/Filters";
import CalendarGrid from "./agendasReadOnlyCustom/components/CalendarGrid";
import GestionChecklist from "./calendarioComun/components/GestionChecklist";
import { abrirGestionComercial } from "./calendarioComun/hooks/useChecklist";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { useCandelario } from "./agendasReadOnlyCustom/hooks/useCandelario";
import DetallesCotizacionModal from "@/components/DetallesCotizacionModal";
import InventarioDisponiblePanel from "@/components/InventarioDisponiblePanel";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";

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

const PESTANAS_GUARDADAS = ["calendar", "waiting", "inventario", "not_approved", "approved", "search"];

export default function AgendasAsesorias() {
  const [activeTab, setActiveTab] = usePestanaUrl("sub", PESTANAS_GUARDADAS, "calendar");
  const [data, setData] = useState<Record<string, AgendaItem[]>>({
    waiting: [],
    not_approved: [],
    approved: [],
    search: []
  });
  const [loading, setLoading] = useState<Record<string, boolean>>({
    waiting: false,
    not_approved: false,
    approved: false,
    search: false
  });
  const [searchTerms, setSearchTerms] = useState<Record<string, string>>({
    waiting: "",
    not_approved: "",
    approved: ""
  });

  const [globalSearch, setGlobalSearch] = useEstadoSesion("tablas:busqueda", "");
  const [consultas, setConsultas] = useEstadoSesion<Record<string, { pagina: number; busqueda: string }>>("tablas:consultas", {});
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const [pagination, setPagination] = useState<Record<string, any>>({
    calendar: { page: 1, pageSize: 50, total: 0, totalPages: 0 },
    waiting: { page: 1, pageSize: 50, total: 0, totalPages: 0 },
    not_approved: { page: 1, pageSize: 50, total: 0, totalPages: 0 },
    approved: { page: 1, pageSize: 50, total: 0, totalPages: 0 },
    search: { page: 1, pageSize: 50, total: 0, totalPages: 0 }
  });

  const [selectedCotizacion, setSelectedCotizacion] = useRegistroUrl("detalle");
  const isModalOpen = selectedCotizacion !== null;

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

  const statusConfig = {
    calendar: {
      label: "Calendario",
      icon: Calendar,
      color: "bg-blue-100 text-blue-800 border-blue-200"
    },
    waiting: {
      label: "En Espera",
      icon: Clock,
      color: "bg-yellow-100 text-yellow-800 border-yellow-200",
      apiStatus: "waiting"
    },
    inventario: {
      label: "Inventario",
      icon: Warehouse,
      color: "bg-slate-100 text-slate-800 border-slate-200"
    },
    not_approved: {
      label: "No Aprobadas",
      icon: X,
      color: "bg-red-100 text-red-800 border-red-200",
      apiStatus: "not_approved"
    },
    approved: {
      label: "Aprobadas",
      icon: CheckCircle,
      color: "bg-green-100 text-green-800 border-green-200",
      apiStatus: "approved"
    },
    search: {
      label: "Resultados de Búsqueda",
      icon: Search,
      color: "bg-purple-100 text-purple-800 border-purple-200"
    }
  };

  const fetchData = async (status: string, page: number = 1, searchTerm: string = '') => {
    setLoading(prev => ({ ...prev, [status]: true }));
    try {
      const params = new URLSearchParams();

      if (status !== 'calendar' && status !== 'search') {
        const config = statusConfig[status as keyof typeof statusConfig];
        if ('apiStatus' in config) {
          params.set("status", config.apiStatus);
        }

        const currentYear = new Date().getFullYear();
        params.set("year", currentYear.toString());
      }

      params.set("page", page.toString());
      params.set("pageSize", pagination[status].pageSize.toString());

      if (searchTerm) {
        params.set("search", searchTerm);
      }

      const response = await fetch(`/api/agendas-asesorias?${params}`);
      const result: ApiResponse = await response.json();

      if (result.error) {
        console.error('Error fetching data:', result.message);
        return;
      }

      setData(prev => ({ ...prev, [status]: result.data || [] }));
      setConsultas(prev => ({ ...prev, [status]: { pagina: result.pagination?.page || page, busqueda: searchTerm } }));
      setPagination(prev => ({
        ...prev,
        [status]: {
          ...prev[status],
          page: result.pagination?.page || page,
          total: result.pagination?.total || 0,
          totalPages: result.pagination?.totalPages || 0
        }
      }));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(prev => ({ ...prev, [status]: false }));
    }
  };

  useEffect(() => {
    const repetir = (status: string, busqueda = '') =>
      fetchData(status, consultas[status]?.pagina || 1, consultas[status]?.busqueda ?? busqueda);
    repetir('waiting');
    repetir('not_approved');
    repetir('approved');
    if (globalSearch.trim()) repetir('search', globalSearch);
    else if (activeTab === 'search') setActiveTab('calendar');
  }, []);

  useEffect(() => {
    const handleStatusChangeEvent = () => {
      console.log("📢 Evento de cambio de estado recibido, refrescando datos...");
      handleStatusChange();
    };

    window.addEventListener('candelario:status-changed', handleStatusChangeEvent);
    return () => {
      window.removeEventListener('candelario:status-changed', handleStatusChangeEvent);
    };
  }, []);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
  };

  const handleSearch = (status: string) => {
    fetchData(status, 1, globalSearch);
  };

  const handleGlobalSearch = () => {
    if (!globalSearch.trim()) {
      alert("Por favor ingresa un término de búsqueda");
      return;
    }

    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    fetchData('search', 1, globalSearch).then(() => {
      setActiveTab('search');
    });
  };

  const debouncedSearch = (searchTerm: string) => {
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    if (searchTerm.trim()) {
      const timeout = setTimeout(() => {
        fetchData('search', 1, searchTerm).then(() => {
          setActiveTab('search');
        });
      }, 150);

      setSearchTimeout(timeout);
    }
  };

  const handlePageChange = (status: string, page: number) => {
    fetchData(status, page, globalSearch);
  };

  const handleRowClick = (cotizacionId: string) => {
    setSelectedCotizacion(cotizacionId);
  };

  const handleCloseModal = () => {
    setSelectedCotizacion(null);
  };

  const handleStatusChange = () => {
    console.log("🔄 Refrescando datos por cambio de estado...");
    fetchData('waiting');
    fetchData('not_approved');
    fetchData('approved');
  };

  const filteredData = (status: string) => {
    return data[status] || [];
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
          hideDayView={true}
          acciones={
            <button
              type="button"
              onClick={() => abrirGestionComercial()}
              className="h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground hover:bg-muted whitespace-nowrap flex items-center gap-2 cursor-pointer pointer-coarse:h-11 movil-md:grow movil-md:justify-center"
              title="Agregar, renombrar, ordenar y eliminar los ítems de la pestaña Comercial"
            >
              <BadgeDollarSign className="w-4 h-4" />
              Editar comercial
            </button>
          }
        />
        <GestionChecklist grupo="comercial" />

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
          allowComercialEditing
          permissions={{
            generalTab: 'readonly',
            reportesTab: 'editable',
            cotizacionTab: 'readonly',
            rolesTab: 'readonly',
            comercialTab: 'editable',
            comercialIndumentaria: 'editable',
            comercialRefrigeriosCafe: 'editable',
            fechaPrimeraConvocatoria: 'editable',
            fechaSegundaConvocatoria: 'editable'
          }}
        />

        <div className="flex items-center justify-between movil:flex-wrap movil:gap-2">
          <div className="text-sm text-gray-600">
            Mostrando {events.length} eventos
            {pagination.calendar.total > 0 && ` de ${pagination.calendar.total} totales`}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={pagination.calendar.pageSize}
              onChange={(e) => {
                const newPageSize = Number(e.target.value);
                setPagination(prev => ({ ...prev, calendar: { ...prev.calendar, pageSize: newPageSize, page: 1 } }));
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

  const renderTable = (status: string) => {
    const items = filteredData(status);
    const config = statusConfig[status as keyof typeof statusConfig];
    const Icon = config.icon;

    if (status === 'calendar') return null;

    const isClickable = status === 'waiting' || status === 'not_approved' || status === 'approved' || status === 'search';

    return (
      <div className="space-y-4">
        <div className="flex gap-2 items-center justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchData(status)}
            disabled={loading[status]}
            title="Actualizar la lista"
          >
            <RefreshCw className={`w-4 h-4 ${loading[status] ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <div className="flex items-center justify-start">
          <div className="text-sm text-gray-600">
            Mostrando {items.length} de {pagination[status]?.total || 0} resultados
          </div>
        </div>

        <div className="border rounded-lg overflow-hidden movil-md:border-0">
          <Table className="tabla-tarjetas">
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="font-semibold">COTIZACIÓN</TableHead>
                <TableHead className="font-semibold">FECHA COTIZACIÓN</TableHead>
                <TableHead className="font-semibold">PRIMERA CONVOCATORIA</TableHead>
                <TableHead className="font-semibold">NIT</TableHead>
                <TableHead className="font-semibold">NOMBRE PH O EMPRESA</TableHead>
                <TableHead className="font-semibold">NOMBRE ADMIN</TableHead>
                <TableHead className="font-semibold">SERVICIO</TableHead>
                <TableHead className="font-semibold">AGENDADO POR</TableHead>
                <TableHead className="font-semibold">ESTADO</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading[status] ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8">
                    <div className="flex items-center justify-center">
                      <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                      Cargando...
                    </div>
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                    No hay datos disponibles
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow
                    key={item.id}
                    className={`hover:bg-gray-50 ${isClickable ? 'cursor-pointer' : ''}`}
                    onClick={() => isClickable && handleRowClick(item.COTIZACION)}
                  >
                    <TableCell className="font-medium movil-md:text-base movil-md:font-semibold">
                      {item.COTIZACION}
                    </TableCell>
                    <TableCell data-label="Fecha cotización">{formatDate(item["FECHA COTIZACIÓN"])}</TableCell>
                    <TableCell data-label="1.ª convocatoria">{item["PRIMER CONVOCATORIA"] || '-'}</TableCell>
                    <TableCell data-label="NIT">{item.NIT || '-'}</TableCell>
                    <TableCell data-label="PH o empresa" className="max-w-xs truncate movil-md:max-w-none" title={item["NOMBRE PH O EMPRESA"]}>
                      {item["NOMBRE PH O EMPRESA"]}
                    </TableCell>
                    <TableCell data-label="Administrador">{item["NOMBRE ADMIN"] || '-'}</TableCell>
                    <TableCell data-label="Servicio">{item.SERVICIO || '-'}</TableCell>
                    <TableCell data-label="Agendado por">{item["AGENDADO POR"] || '-'}</TableCell>
                    <TableCell data-label="Estado">
                      <Badge className={config.color}>
                        <Icon className="w-3 h-3 mr-1" />
                        {config.label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {pagination[status]?.totalPages > 1 && (
          <div className="flex items-center justify-between movil:flex-wrap movil:gap-2">
            <div className="text-sm text-gray-600">
              Página {pagination[status]?.page} de {pagination[status]?.totalPages}
            </div>
            <div className="flex items-center gap-2 movil:flex-wrap pointer-coarse:gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(status, 1)}
                disabled={pagination[status].page <= 1 || loading[status]}
              >
                Primera
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(status, pagination[status].page - 1)}
                disabled={pagination[status].page <= 1 || loading[status]}
              >
                Anterior
              </Button>
              <span className="text-sm text-gray-600 px-2">
                {pagination[status]?.page} / {pagination[status]?.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(status, pagination[status].page + 1)}
                disabled={pagination[status].page >= pagination[status].totalPages || loading[status]}
              >
                Siguiente
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(status, pagination[status].totalPages)}
                disabled={pagination[status].page >= pagination[status].totalPages || loading[status]}
              >
                Última
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">

      <div className="bg-card border border-border rounded-[20px] p-3 sm:p-4">
        <div className="flex gap-2 items-center movil:flex-wrap">
          <div className="relative flex-1 movil:basis-full">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Buscar por cotización o nombre de la copropiedad/empresa..."
              value={globalSearch}
              onChange={(e) => {
                const value = e.target.value;
                setGlobalSearch(value);

                if (value.trim() && activeTab !== 'search') {
                  setActiveTab('search');
                }

                if (value.trim()) {
                  debouncedSearch(value);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleGlobalSearch();
                }
              }}
              className="pl-10"
            />
          </div>
          <Button
            onClick={handleGlobalSearch}
            disabled={loading.waiting || loading.not_approved || loading.approved}
            className="movil:flex-1"
          >
            <Search className="w-4 h-4 mr-2" />
            Buscar Global
          </Button>
          <Button
            variant="outline"
            className="movil:flex-1"
            onClick={() => {
              setGlobalSearch("");
              setData(prev => ({ ...prev, search: [] }));
              setPagination(prev => ({ ...prev, search: { page: 1, pageSize: 50, total: 0, totalPages: 0 } }));
              if (searchTimeout) {
                clearTimeout(searchTimeout);
                setSearchTimeout(null);
              }
            }}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Limpiar
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
          {Object.entries(statusConfig).map(([key, config]) => {
            const Icon = config.icon;
            return (
              <TabsTrigger key={key} value={key} className="flex items-center gap-2">
                <Icon className="w-4 h-4" />
                {config.label}
                {key !== 'calendar' && key !== 'search' && data[key]?.length > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {data[key].length}
                  </Badge>
                )}
                {key === 'search' && data.search?.length > 0 && (
                  <Badge variant="secondary" className="ml-1">
                    {data.search.length}
                  </Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent key="calendar" value="calendar" className="space-y-4">
          {renderCalendar()}
        </TabsContent>

        <TabsContent key="inventario" value="inventario" className="space-y-4">
          <InventarioDisponiblePanel colapsable={false} />
        </TabsContent>

        {Object.keys(statusConfig)
          .filter(key => key !== 'calendar' && key !== 'inventario')
          .map((status) => (
          <TabsContent key={status} value={status} className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {React.createElement(statusConfig[status as keyof typeof statusConfig].icon, {
                    className: "w-5 h-5"
                  })}
                  {statusConfig[status as keyof typeof statusConfig].label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {renderTable(status)}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      <DetallesCotizacionModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        cotizacionId={selectedCotizacion}
        onStatusChange={handleStatusChange}
      />
    </div>
  );
}
