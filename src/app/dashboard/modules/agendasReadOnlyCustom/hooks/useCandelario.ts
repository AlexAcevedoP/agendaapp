"use client";

import { useEffect, useMemo, useState } from "react";
import type { CandelarioEvent } from "../../calendarioComun/types";
import { addMonths, addWeeks, endOfMonth, endOfWeek, formatISODate, startOfMonth, startOfWeek } from "../../calendarioComun/utils/date";
import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { alCambiarTagsServicio } from "@/hooks/useTagsServicio";
import { conservarIguales, useRefrescoPorConfirmaciones } from "@/lib/avisos-confirmacion/cambios";
import { extractExtras, normalizeLabel, expandWanted } from "../../calendarioComun/utils/tags";

export function useCandelario() {
  const [view, setView] = useEstadoSesion<"day" | "week" | "month" | "list">("calendario:vista", "week");
  const [filters, setFilters] = useEstadoSesion("calendario:filtros", {
    dateRange: null as null | { from: Date; to: Date },
    serviceType: null as null | string,
    tag: null as null | string,
    cotizacion: null as null | string,
  });
  const [year, setYear] = useEstadoSesion<number>("calendario:anio", () => diaCalendarioColombia().getFullYear());
  const [currentDate, setCurrentDate] = useEstadoSesion<Date>("calendario:fecha", () => diaCalendarioColombia());
  const [events, setEvents] = useState<CandelarioEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => alCambiarTagsServicio(() => setRefreshKey(prev => prev + 1)), []);
  const { tomarSilencio, terminar } = useRefrescoPorConfirmaciones(setRefreshKey);

  const { from, to } = useMemo(() => {
    if (filters.cotizacion) {
      return { from: startOfWeek(currentDate), to: endOfWeek(currentDate) };
    }
    if (filters.dateRange) {
      return { from: filters.dateRange.from, to: filters.dateRange.to };
    }
    if (view === "day") {
      return { from: currentDate, to: currentDate };
    }
    if (view === "week") {
      return { from: startOfWeek(currentDate), to: endOfWeek(currentDate) };
    } else {
      return { from: startOfMonth(currentDate), to: endOfMonth(currentDate) };
    }
  }, [view, currentDate, filters.dateRange]);

  useEffect(() => {
    let ignore = false;
    const enSilencio = tomarSilencio();
    async function load() {
      if (!enSilencio) {
        setLoading(true);
        setError(null);
      }
      try {
        const qs = new URLSearchParams();
        qs.set("pageSize", "all");
        if (year) qs.set("year", String(year));
        if (filters.cotizacion) {
          qs.set("cotizacion", String(filters.cotizacion));
        } else {
          if (from) qs.set("from", formatISODate(from));
          if (to) qs.set("to", formatISODate(to));
          if (filters.serviceType) qs.set("serviceType", String(filters.serviceType));
        }
        const res = await fetch(`/api/candelario/events?${qs.toString()}`);
        if (!res.ok) throw new Error(`Error ${res.status}`);
        const data = await res.json();
        let parsed: CandelarioEvent[] = (data.events || []).map((e: any) => ({
          id: String(e.id),
          title: e.title ?? "(Sin título)",
          start: e.start ? new Date(e.start) : null,
          end: e.end ? new Date(e.end) : null,
          serviceType: e.serviceType ?? null,
          meta: e.meta ?? undefined,
        }));
        if (filters.tag) {
          const wantedSet = expandWanted(String(filters.tag));
          parsed = parsed.filter((ev) => {
            const labels: string[] = Array.isArray((ev as any).meta?.tags)
              ? ((ev as any).meta!.tags as string[])
              : extractExtras(ev);
            return labels.some((t) => wantedSet.has(normalizeLabel(String(t))));
          });
        }
        if (!ignore) {
          if (enSilencio) {
            setEvents(prev => conservarIguales(prev, parsed));
            setError(null);
          } else {
            setEvents(parsed);
            if (filters.cotizacion && parsed.length > 0 && parsed[0].start instanceof Date) {
              setCurrentDate(diaCalendarioColombia(parsed[0].start as Date));
            }
          }
        }
      } catch (err: any) {
        if (!ignore && !enSilencio) setError(err.message || "Error al cargar eventos");
      } finally {
        if (!ignore) {
          setLoading(false);
          terminar();
        }
      }
    }
    load();
    return () => { ignore = true; };
  }, [year, from?.getTime(), to?.getTime(), filters.serviceType, filters.tag, filters.cotizacion, view, refreshKey]);

  const count = events.length;
  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const ta = a.start ? a.start.getTime() : 0;
      const tb = b.start ? b.start.getTime() : 0;
      return ta - tb;
    });
  }, [events]);

  const goToday = () => setCurrentDate(diaCalendarioColombia());
  const goPrev = () => setCurrentDate(prev => {
    if (view === "day") {
      const d = new Date(prev);
      d.setDate(d.getDate() - 1);
      return d;
    }
    return view === "week" ? addWeeks(prev, -1) : addMonths(prev, -1);
  });
  const goNext = () => setCurrentDate(prev => {
    if (view === "day") {
      const d = new Date(prev);
      d.setDate(d.getDate() + 1);
      return d;
    }
    return view === "week" ? addWeeks(prev, 1) : addMonths(prev, 1);
  });

  const refetchEvents = () => {
    setTimeout(() => {
      setRefreshKey(prev => prev + 1);
    }, 500);
  };

  return {
    view,
    setView,
    filters,
    setFilters,
    year,
    setYear,
    currentDate,
    setCurrentDate,
    from,
    to,
    events: sortedEvents,
    loading,
    error,
    count,
    goToday,
    goPrev,
    goNext,
    refetchEvents,
  };
}
