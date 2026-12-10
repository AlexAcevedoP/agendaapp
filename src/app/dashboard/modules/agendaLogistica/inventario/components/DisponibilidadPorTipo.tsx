"use client";

import React, { useMemo } from "react";
import { Boxes, AlertTriangle, Loader2 } from "lucide-react";
import type { Equipo } from "../types";

interface DisponibilidadPorTipoProps {
  equipos: Equipo[];
  loading: boolean;
  error: string | null;
}

interface GrupoCategoria {
  categoria: string;
  equipos: Equipo[];
  total: number;
  disponible: number;
  enUso: number;
  conStockBajo: number;
}

function colorBarra(pct: number): string {
  if (pct <= 15) return "bg-red-500";
  if (pct <= 40) return "bg-amber-500";
  return "bg-green-500";
}

export default function DisponibilidadPorTipo({ equipos, loading, error }: DisponibilidadPorTipoProps) {
  const grupos = useMemo<GrupoCategoria[]>(() => {
    const map = new Map<string, GrupoCategoria>();
    for (const e of equipos) {
      if (e.estado !== "activo") continue;
      const g = map.get(e.categoria) || {
        categoria: e.categoria,
        equipos: [],
        total: 0,
        disponible: 0,
        enUso: 0,
        conStockBajo: 0,
      };
      g.equipos.push(e);
      g.total += e.cantidadTotal;
      g.disponible += e.cantidadDisponible;
      g.enUso += e.cantidadTotal - e.cantidadDisponible;
      if (e.stockMinimo > 0 && e.cantidadDisponible <= e.stockMinimo) g.conStockBajo++;
      map.set(e.categoria, g);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.categoria.localeCompare(b.categoria, "es")
    );
  }, [equipos]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando disponibilidad…</p>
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

  if (grupos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
        <Boxes className="w-10 h-10 text-muted-foreground/50 mb-3" />
        <p className="text-sm font-medium text-foreground">Sin equipos activos</p>
        <p className="text-xs text-muted-foreground mt-1">
          Registra equipos en el catálogo para ver su disponibilidad por tipo.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {grupos.map((g) => {
        const pct = g.total > 0 ? Math.round((g.disponible / g.total) * 100) : 0;
        return (
          <div key={g.categoria} className="border border-border rounded-xl bg-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  <Boxes className="w-4 h-4 text-primary" />
                  {g.categoria}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {g.equipos.length} equipo(s) · {g.enUso} unidad(es) en uso
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xl font-bold text-foreground">
                  {g.disponible}
                  <span className="text-sm font-normal text-muted-foreground">/{g.total}</span>
                </p>
                <p className="text-[11px] text-muted-foreground">disponibles</p>
              </div>
            </div>

            <div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${colorBarra(pct)}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between mt-1">
                <p className="text-[11px] text-muted-foreground">{pct}% en bodega</p>
                {g.conStockBajo > 0 && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {g.conStockBajo} con stock bajo
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {g.equipos.map((e) => {
                const pctEquipo =
                  e.cantidadTotal > 0
                    ? Math.round((e.cantidadDisponible / e.cantidadTotal) * 100)
                    : 0;
                const stockBajo = e.stockMinimo > 0 && e.cantidadDisponible <= e.stockMinimo;
                return (
                  <div key={e.id} className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-foreground truncate">
                        {e.nombre}
                        {e.codigo && <span className="text-muted-foreground"> · {e.codigo}</span>}
                      </p>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden mt-1">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${colorBarra(pctEquipo)}`}
                          style={{ width: `${pctEquipo}%` }}
                        />
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 w-14 text-right inline-flex items-center justify-end gap-1 ${
                        e.cantidadDisponible === 0
                          ? "text-red-600 dark:text-red-400"
                          : stockBajo
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-foreground"
                      }`}
                    >
                      {stockBajo && <AlertTriangle className="w-3 h-3" />}
                      {e.cantidadDisponible}/{e.cantidadTotal}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
