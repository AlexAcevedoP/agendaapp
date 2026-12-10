import { diaCalendarioColombia } from "@/lib/hora-colombia";
import { getModuleNameFromId } from "@/types/permissions";
import { SECCION_POR_AREA, type AreaAviso } from "./tipos";

const PREFIJO_ESTADO = "appagenda:estado:";

function leerObjeto(crudo: string | null): Record<string, unknown> {
  if (!crudo) return {};
  try {
    const valor = JSON.parse(crudo);
    return valor && typeof valor === "object" && !Array.isArray(valor) ? valor : {};
  } catch {
    return {};
  }
}

export function destinoDeAviso(area: AreaAviso, cotizacion: string): { modulo: string; seccion: string; url: string } {
  const modulo = getModuleNameFromId(area);
  const seccion = SECCION_POR_AREA[area];
  const params = new URLSearchParams({ module: modulo, cotizacion, seccion });
  return { modulo, seccion, url: `/dashboard?${params.toString()}` };
}

export function prepararCalendarioParaCotizacion(area: AreaAviso, cotizacion: string, fechaServicio: string | null): void {
  try {
    const almacen = window.sessionStorage;
    const base = `${PREFIJO_ESTADO}${getModuleNameFromId(area)}:calendario:`;
    const filtros: Record<string, unknown> = {
      ...leerObjeto(almacen.getItem(`${base}filtros`)),
      dateRange: null,
      serviceType: null,
      tag: null,
      cotizacion: null,
    };
    if (area === "calendario-contabilidad") filtros.facturaEstado = "todas";
    const fecha = fechaServicio ? new Date(fechaServicio) : null;
    if (fecha && !Number.isNaN(fecha.getTime())) {
      const dia = diaCalendarioColombia(fecha);
      almacen.setItem(`${base}fecha`, JSON.stringify({ $fecha: dia.getTime() }));
      almacen.setItem(`${base}anio`, JSON.stringify(dia.getFullYear()));
    } else {
      filtros.cotizacion = cotizacion;
    }
    almacen.setItem(`${base}filtros`, JSON.stringify(filtros));
  } catch {}
}
