"use client";

import React, { useState } from "react";
import type { InformesConfirmacionEstado } from "@/hooks/useInformesConfirmacion";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { agruparPorUnidad } from "@/lib/servicios-unidad";
import type { CandelarioEvent } from "../types";
import { dayKey, getStableId, isSameDay } from "../utils/eventos";
import { Badge } from "./Badge";
import { EventCardMini, EventCardUnidad } from "./EventCards";

export function MonthView({
  matrix,
  eventsByDay,
  currentMonth,
  onSelect,
  getInformes,
  accionesDia,
}: {
  matrix: Date[][];
  eventsByDay: Map<string, CandelarioEvent[]>;
  currentMonth: number;
  onSelect: (e: CandelarioEvent) => void;
  getInformes?: (key: string) => InformesConfirmacionEstado;
  accionesDia?: (eventos: CandelarioEvent[]) => React.ReactNode;
}) {
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());

  const toggleDayExpansion = (dayKey: string) => {
    setExpandedDays(prev => {
      const newSet = new Set(prev);
      if (newSet.has(dayKey)) {
        newSet.delete(dayKey);
      } else {
        newSet.add(dayKey);
      }
      return newSet;
    });
  };

  const hoyMovil = diaCalendarioColombia();
  const ocultoEnMovil = (d: Date) => d.getMonth() !== currentMonth || ((eventsByDay.get(dayKey(d)) ?? []).length === 0 && !isSameDay(d, hoyMovil));

  return (
    <div className="mt-4 grid grid-cols-1 gap-2">
      {matrix.every((week) => week.every(ocultoEnMovil)) && (
        <div className="hidden movil-md:block text-sm text-muted-foreground">Sin servicios en este mes.</div>
      )}
      {matrix.map((week, idx) => (
        <div key={idx} className={`grid grid-cols-1 md:grid-cols-7 gap-2 ${week.every(ocultoEnMovil) ? 'movil-md:hidden' : ''}`}>
          {week.map((d) => {
            const key = dayKey(d);
            const list = eventsByDay.get(key) ?? [];
            const isOtherMonth = d.getMonth() !== currentMonth;
            const todayFlag = isSameDay(d, diaCalendarioColombia());
            const isExpanded = expandedDays.has(key);
            const elementos = agruparPorUnidad(list, getStableId);
            const displayList = isExpanded ? elementos : elementos.slice(0, 3);
            const fecha = (
              <>
                <span className="movil-md:hidden">{d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' })}</span>
                <span className="hidden movil-md:inline capitalize">{d.toLocaleDateString('es-CO', { weekday: 'long' })}</span>
                <span className="hidden movil-md:inline">{d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                {todayFlag && (
                  <Badge tone="info" variant="solid">
                    Hoy
                  </Badge>
                )}
                {list.length === 0 && <span className="hidden movil-md:inline ml-auto text-xs font-normal text-muted-foreground">Sin servicios</span>}
              </>
            );

            return (
              <div
                key={key}
                className={`min-h-[140px] border rounded-md p-2 hover:bg-muted/30 transition-colors ${isOtherMonth ? 'opacity-50' : ''} ${todayFlag ? 'border-primary/60 bg-primary/5' : 'border-border'} movil-md:min-h-0 ${ocultoEnMovil(d) ? 'movil-md:hidden' : ''}`}
              >
                {accionesDia ? (
                  <div className={`text-xs text-muted-foreground mb-2 flex items-center justify-between gap-2 movil-md:text-sm movil-md:font-semibold movil-md:text-foreground pointer-coarse:mb-3 pointer-coarse:flex-wrap ${list.length === 0 ? 'movil-md:mb-0' : ''}`}>
                    <div className="flex items-center gap-2 movil-md:flex-1">{fecha}</div>
                    <div className="flex items-center gap-1 pointer-coarse:gap-5 [&>button]:area-tactil">{accionesDia(list)}</div>
                  </div>
                ) : (
                  <div className={`text-xs text-muted-foreground mb-2 flex items-center gap-2 movil-md:text-sm movil-md:font-semibold movil-md:text-foreground ${list.length === 0 ? 'movil-md:mb-0' : ''}`}>{fecha}</div>
                )}
                <div className="space-y-2">
                  {displayList.map((el) => el.tipo === 'servicio' ? (
                    <EventCardMini key={el.evento.isSecondConvocation ? `${el.evento.id}-2da` : el.evento.id} e={el.evento} onClick={() => onSelect(el.evento)} informes={getInformes?.(getStableId(el.evento))} />
                  ) : (
                    <EventCardUnidad key={el.clave} grupo={el} vista="mes" onSelect={onSelect} getInformes={getInformes} />
                  ))}
                  {elementos.length > 3 && (
                    <button
                      onClick={() => toggleDayExpansion(key)}
                      className="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer transition-colors area-tactil pointer-coarse:min-h-11"
                    >
                      {isExpanded ? `Ver menos` : `+${elementos.length - 3} más`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
