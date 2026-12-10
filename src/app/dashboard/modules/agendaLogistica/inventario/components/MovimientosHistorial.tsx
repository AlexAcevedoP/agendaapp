"use client";

import React, { useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Search,
  History,
  Loader2,
  ArrowDownToLine,
  ArrowUpFromLine,
  RotateCcw,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import { useMovimientos } from "../hooks/useInventario";
import type { MovimientoTipo } from "../types";
import { MOVIMIENTO_LABELS } from "../types";
import { selectClass } from "./formStyles";

const TIPO_BADGE: Record<MovimientoTipo, string> = {
  entrada: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  salida: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  devolucion: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  baja: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  ajuste: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

const TIPO_ICON: Record<MovimientoTipo, React.ElementType> = {
  entrada: ArrowDownToLine,
  salida: ArrowUpFromLine,
  devolucion: RotateCcw,
  baja: Trash2,
  ajuste: SlidersHorizontal,
};

function cantidadDisplay(tipo: MovimientoTipo, cantidad: number): string {
  if (tipo === "entrada" || tipo === "devolucion") return `+${cantidad}`;
  if (tipo === "salida" || tipo === "baja") return `−${cantidad}`;
  return `±${cantidad}`;
}

export default function MovimientosHistorial() {
  const { movimientos, loading, error } = useMovimientos(300);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"" | MovimientoTipo>("");

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return movimientos.filter((m) => {
      if (filtroTipo && m.tipo !== filtroTipo) return false;
      if (q) {
        const texto = [m.equipoNombre, m.categoria, m.motivo, m.responsable, m.cotizacion, m.realizadoPor]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [movimientos, busqueda, filtroTipo]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando historial…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30"
            placeholder="Buscar por equipo, motivo, responsable, cotización…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <select
          className={selectClass + " md:w-48"}
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value as any)}
        >
          <option value="">Todos los tipos</option>
          {(Object.keys(MOVIMIENTO_LABELS) as MovimientoTipo[]).map((t) => (
            <option key={t} value={t}>{MOVIMIENTO_LABELS[t]}</option>
          ))}
        </select>
      </div>

      {filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
          <History className="w-10 h-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">
            {movimientos.length === 0 ? "Aún no hay movimientos" : "Sin resultados con estos filtros"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {movimientos.length === 0
              ? "Cada entrada, salida, devolución, baja o ajuste quedará registrado aquí."
              : "Prueba cambiando la búsqueda o el tipo."}
          </p>
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
                  <th className="text-left font-medium px-4 py-3">Fecha</th>
                  <th className="text-left font-medium px-4 py-3">Tipo</th>
                  <th className="text-left font-medium px-4 py-3">Equipo</th>
                  <th className="text-center font-medium px-4 py-3">Cantidad</th>
                  <th className="text-center font-medium px-4 py-3">Stock después</th>
                  <th className="text-left font-medium px-4 py-3">Motivo / Destino</th>
                  <th className="text-left font-medium px-4 py-3">Responsable</th>
                  <th className="text-left font-medium px-4 py-3">Cotización</th>
                  <th className="text-left font-medium px-4 py-3">Registrado por</th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map((m) => {
                  const Icon = TIPO_ICON[m.tipo];
                  return (
                    <tr key={m.id} className="border-t border-border hover:bg-muted/40 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                        {format(m.fecha, "dd/MM/yyyy HH:mm")}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${TIPO_BADGE[m.tipo]}`}
                        >
                          <Icon className="w-3 h-3" />
                          {MOVIMIENTO_LABELS[m.tipo]}
                          {m.tipo === "baja" && m.origenBaja === "en-uso" && " (en uso)"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{m.equipoNombre}</p>
                        <p className="text-xs text-muted-foreground">{m.categoria}</p>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-foreground whitespace-nowrap">
                        {cantidadDisplay(m.tipo, m.cantidad)}
                      </td>
                      <td className="px-4 py-3 text-center text-muted-foreground whitespace-nowrap">
                        {m.disponibleDespues}/{m.totalDespues}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground max-w-[260px]">
                        <p className="truncate" title={m.motivo || ""}>{m.motivo || "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {m.responsable || "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {m.cotizacion || "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {m.realizadoPor || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-border bg-muted/30 text-xs text-muted-foreground">
            {filtrados.length} movimiento(s) — se muestran los últimos 300
          </div>
        </div>
      )}
    </div>
  );
}
