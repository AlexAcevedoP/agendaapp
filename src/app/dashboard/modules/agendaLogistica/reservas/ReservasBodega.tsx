"use client";

import React from "react";
import { BookOpen, CalendarClock, CalendarRange, History } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { useUnidades } from "../inventario/hooks/useUnidades";
import ReservasEquipos from "../inventario/components/ReservasEquipos";
import CalendarioReservas from "../inventario/components/CalendarioReservas";
import HistorialReservas from "../inventario/components/HistorialReservas";
import GuiaReservas from "../inventario/components/GuiaReservas";
import { diaKeyHoy } from "../inventario/utils/fechasReserva";

const PESTANAS = ["reservas", "calendario", "historial", "guia"];

export default function ReservasBodega() {
  const { unidades } = useUnidades();

  const [activeTab, setActiveTab] = usePestanaUrl("reservas", PESTANAS, "reservas");
  const [historialCotizacion, setHistorialCotizacion] = useEstadoSesion<string | null>("reservas:historialCotizacion", null);
  const [dia, setDia] = useEstadoSesion("reservas:dia", () => diaKeyHoy());

  const verHistorialDe = (cotizacionId: string) => {
    setHistorialCotizacion(cotizacionId);
    setActiveTab("historial");
  };

  const verDia = (diaKey: string) => {
    setDia(diaKey);
    setActiveTab("reservas");
  };

  return (
    <div className="space-y-4">


      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="reservas" className="gap-1.5">
            <CalendarClock className="w-4 h-4" />
            Reservas del día
          </TabsTrigger>
          <TabsTrigger value="calendario" className="gap-1.5">
            <CalendarRange className="w-4 h-4" />
            Calendario
          </TabsTrigger>
          <TabsTrigger value="historial" className="gap-1.5">
            <History className="w-4 h-4" />
            Historial
          </TabsTrigger>
          <TabsTrigger value="guia" className="gap-1.5">
            <BookOpen className="w-4 h-4" />
            Cómo funciona
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reservas" className="mt-4">
          <ReservasEquipos
            unidades={unidades}
            dia={dia}
            onDiaChange={setDia}
            onVerHistorial={verHistorialDe}
          />
        </TabsContent>

        <TabsContent value="calendario" className="mt-4">
          <CalendarioReservas
            unidades={unidades}
            onVerDia={verDia}
            onVerHistorial={verHistorialDe}
          />
        </TabsContent>

        <TabsContent value="historial" className="mt-4">
          <HistorialReservas
            cotizacionInicial={historialCotizacion}
            onLimpiarCotizacion={() => setHistorialCotizacion(null)}
          />
        </TabsContent>

        <TabsContent value="guia" className="mt-4">
          <GuiaReservas />
        </TabsContent>
      </Tabs>
    </div>
  );
}
