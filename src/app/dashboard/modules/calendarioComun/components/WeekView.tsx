"use client";

import React from "react";
import type { InformesConfirmacionEstado } from "@/hooks/useInformesConfirmacion";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { agruparPorUnidad } from "@/lib/servicios-unidad";
import type { CandelarioEvent } from "../types";
import { dayKey, getStableId, isSameDay } from "../utils/eventos";
import { Badge } from "./Badge";
import { EventCard, EventCardUnidad } from "./EventCards";

export function WeekView({
  days,
  eventsByDay,
  onSelect,
  getInformes,
  accionesDia,
}: {
  days: Date[];
  eventsByDay: Map<string, CandelarioEvent[]>;
  onSelect: (e: CandelarioEvent) => void;
  getInformes?: (key: string) => InformesConfirmacionEstado;
  accionesDia?: (eventos: CandelarioEvent[]) => React.ReactNode;
}) {
  return (
    <div className="mt-4 grid grid-cols-1 md:grid-cols-7 gap-4 movil-md:gap-3">
      {days.map((d, idx) => {
        const list = eventsByDay.get(dayKey(d)) ?? [];
        const today = diaCalendarioColombia();
        const todayFlag = isSameDay(d, today);
        const fecha = (
          <>
            <span className="hidden movil-md:inline capitalize">{d.toLocaleDateString('es-CO', { weekday: 'long' })}</span>
            {d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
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
            key={idx}
            className={`rounded-lg border p-2 hover:bg-muted/30 transition-colors min-h-[150px] ${todayFlag ? 'border-primary/60 bg-primary/5' : 'border-border'} movil-md:min-h-0`}
          >
            <div className={`mb-2 pointer-coarse:mb-3 ${list.length === 0 ? 'movil-md:mb-0' : ''}`}>
              {accionesDia ? (
                <div className="text-sm font-semibold flex items-center justify-between gap-2 pointer-coarse:flex-wrap">
                  <div className="flex items-center gap-2 movil-md:flex-1">{fecha}</div>
                  <div className="flex items-center gap-1 pointer-coarse:gap-5 [&>button]:area-tactil">{accionesDia(list)}</div>
                </div>
              ) : (
                <div className="text-sm font-semibold flex items-center gap-2">{fecha}</div>
              )}
            </div>
            <div className="space-y-2">
              {agruparPorUnidad(list, getStableId).map((el) => el.tipo === 'servicio' ? (
                <EventCard key={el.evento.isSecondConvocation ? `${el.evento.id}-2da` : el.evento.id} e={el.evento} onClick={() => onSelect(el.evento)} informes={getInformes?.(getStableId(el.evento))} />
              ) : (
                <EventCardUnidad key={el.clave} grupo={el} vista="semana" onSelect={onSelect} getInformes={getInformes} />
              ))}
              {list.length === 0 && <div className="text-xs text-muted-foreground movil-md:hidden">Sin eventos</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
