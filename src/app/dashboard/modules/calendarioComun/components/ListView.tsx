"use client";

import React from "react";
import { Users } from "lucide-react";
import { ChipResaltado, claseFilaResaltada } from "@/components/avisosConfirmacion/ResaltadoConfirmacion";
import { ConfirmacionAsesoriasCelda } from "@/components/ConfirmacionAsesorias";
import { VistasEnCelda } from "@/components/avisosConfirmacion/VistasPorArea";
import { InformesConfirmacionBadge } from "@/components/InformesConfirmacion";
import { ChipServiciosUnidad } from "@/components/ServiciosUnidad";
import { useInformesConfirmacion } from "@/hooks/useInformesConfirmacion";
import { useResaltadosConfirmacion } from "@/lib/avisos-confirmacion/cambios";
import { etiquetaListaChecklist } from "@/lib/checklist";
import { filasPorUnidad } from "@/lib/servicios-unidad";
import { useItemsChecklist } from "../hooks/useChecklist";
import { useEsAsesorias } from "../hooks/useComercialFijo";
import { useIrreversibleChecks } from "../hooks/useIrreversibleChecks";
import { useParticipantsCount } from "../hooks/useParticipantsCount";
import type { CandelarioEvent } from "../types";
import { iconoChecklist } from "../utils/checklist";
import { capitalizeFirst, extractCliente, extractCotizacion, extractModalidad, extractPrimeraConvocatoria, extractUsuariosCotizados, getStableId } from "../utils/eventos";
import { serviceBg, serviceBorderClass, serviceIcon } from "../utils/servicio";
import { resolveTagClasses } from "../utils/tagColors";
import { extractExtras } from "../utils/tags";
import { Badge } from "./Badge";
import { ComercialEnCelda } from "./ComercialFijo";
import { ConfirmacionClienteEnCelda } from "./ConfirmacionCliente";

export function ListView({ events, onSelect }: { events: CandelarioEvent[]; onSelect: (e: CandelarioEvent) => void }) {
  const { get, mark, loadKeys } = useIrreversibleChecks();
  const {
    get: getInformes,
    isLoaded: isInformesLoaded,
    loadKeys: loadInformesKeys,
  } = useInformesConfirmacion();
  const { getCount, isLoading, loadParticipantsBatch } = useParticipantsCount();
  const itemsChecklist = useItemsChecklist();
  const resaltadoDe = useResaltadosConfirmacion();
  const esAsesorias = useEsAsesorias();

  const rows = React.useMemo(() => {
    return [...events]
      .map(e => ({
        e,
        cot: extractCotizacion(e),
        cliente: extractCliente(e),
        primera: extractPrimeraConvocatoria(e),
        tags: Array.isArray((e as any).meta?.tags) ? ((e as any).meta!.tags as string[]) : extractExtras(e),
        usuarios: extractUsuariosCotizados(e),
        modalidad: extractModalidad(e),
      }))
      .sort((a, b) => {
        const da = a.primera ? a.primera.getTime() : 0;
        const db = b.primera ? b.primera.getTime() : 0;
        return db - da;
      });
  }, [events]);
  const filas = React.useMemo(() => filasPorUnidad(rows, (r) => r.e, getStableId), [rows]);

  const toAmPm = (hhmm: string) => {
    const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return hhmm;
    let h = parseInt(m[1], 10);
    const mins = m[2];
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return `${h}:${mins} ${ap}`;
  };

  React.useEffect(() => {
    const cotizaciones = rows.map(r => r.cot).filter(Boolean);
    if (cotizaciones.length > 0) {
      loadParticipantsBatch(cotizaciones);
    }
  }, [rows, loadParticipantsBatch]);

  const keys = React.useMemo(() => rows.map(r => getStableId(r.e)), [rows]);

  React.useEffect(() => {
    if (keys.length === 0) return;
    loadInformesKeys(keys);
  }, [loadInformesKeys, keys]);
  React.useEffect(() => {
    if (keys.length === 0) return;
    loadKeys(keys);
  }, [loadKeys, keys]);

  React.useEffect(() => {
    const allKeys = Array.from(new Set(events.map(e => getStableId(e)))).filter(Boolean);
    if (allKeys.length === 0) return;
    loadKeys(allKeys);
  }, [events, loadKeys]);

  return (
    <div className="mt-4">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border border-border rounded-lg overflow-hidden tabla-tarjetas movil-md:border-0">
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-3 py-2 font-semibold">Cotización N°</th>
              <th className="px-3 py-2 font-semibold">Nombre del Cliente</th>
              <th className="px-3 py-2 font-semibold">Fecha de Primera Convocatoria</th>
              <th className="px-3 py-2 font-semibold">Tipo de Servicio</th>
              <th className="px-3 py-2 font-semibold">Tags</th>
              <th className="px-3 py-2 font-semibold">Usuarios Cotizados</th>
              <th className="px-3 py-2 font-semibold">Usuarios Reales</th>
              <th className="px-3 py-2 font-semibold">Informes</th>
              <th className="px-3 py-2 font-semibold">Confirmación Asesorías</th>
              {esAsesorias && <th className="px-3 py-2 font-semibold">Confirmación al cliente</th>}
              <th className="px-3 py-2 font-semibold">Vista por áreas</th>
              {esAsesorias && <th className="px-3 py-2 font-semibold">Comercial</th>}
              <th className="px-3 py-2 font-semibold text-right">Checklist</th>
            </tr>
          </thead>
          <tbody key={filas.map(({ fila }) => getStableId(fila.e)).join(',')}>
            {filas.map(({ fila: { e, cot, cliente, primera, tags, usuarios }, grupo }) => {
              const persistKey = getStableId(e);
              const persistKeyU = persistKey.toUpperCase();
              const continua = !!grupo && grupo.posicion > 0;
              const sigue = !!grupo && grupo.posicion < grupo.total - 1;
              const fechaUnida = !!grupo?.hora;
              const resaltado = resaltadoDe(persistKey);
              return (
                <tr
                  key={persistKey}
                  className={`${continua ? '' : 'border-t border-border '}hover:bg-muted/30 cursor-pointer ${claseFilaResaltada(resaltado)} ${continua ? 'movil-md:rounded-t-none!' : ''} ${sigue ? 'movil-md:mb-0! movil-md:rounded-b-none! movil-md:border-b-0!' : ''}`}
                  onClick={() => onSelect(e)}
                >
                  <td className={`relative px-3 py-2 whitespace-nowrap ${grupo ? 'border-l-4 border-l-foreground/30' : ''} movil-md:text-base movil-md:font-semibold`}>
                    {resaltado && <ChipResaltado tipo={resaltado} className="pointer-events-none absolute -top-2 left-2 z-10" />}
                    <span className="text-foreground">{cot || '—'}</span>
                  </td>
                  {!grupo ? (
                    <td data-label="Cliente" className="px-3 py-2 min-w-[220px] movil-md:min-w-0">{cliente || '—'}</td>
                  ) : grupo.posicion === 0 && (
                    <td data-label="Cliente" rowSpan={grupo.total} className="px-3 py-2 min-w-[220px] align-middle bg-muted border-x border-border movil-md:min-w-0 movil-md:bg-transparent">
                      <div className="movil-md:flex-1">{grupo.unidad}</div>
                      <ChipServiciosUnidad cantidad={grupo.cotizaciones} className="mt-1 movil-md:mt-0" />
                    </td>
                  )}
                  {!(fechaUnida && continua) && (
                    <td data-label="1.ª convocatoria" rowSpan={fechaUnida ? grupo?.total : undefined} className={`px-3 py-2 whitespace-nowrap ${fechaUnida ? 'align-middle bg-muted' : ''} movil-md:bg-transparent`}>
                      {primera
                        ? (() => {
                          const datePart = primera.toLocaleDateString('es-ES', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
                          const lt = (e as any).meta?.localTime as string | undefined;
                          const timePart = lt ? toAmPm(lt) : primera.toLocaleTimeString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true });
                          return `${datePart}, ${timePart}`;
                        })()
                        : '—'}
                    </td>
                  )}
                  <td data-label="Tipo" className="px-3 py-2 whitespace-nowrap">
                    {e.serviceType ? (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border ${serviceBg(e.serviceType)} ${serviceBorderClass(e.serviceType)}`}
                      >
                        {(() => { const { Icon, className } = serviceIcon(e.serviceType); return <Icon className={`w-3.5 h-3.5 ${className}`} aria-hidden="true" />; })()}
                        {capitalizeFirst(e.serviceType)}
                      </span>
                    ) : '—'}
                  </td>
                  <td data-label="Tags" className="px-3 py-2">
                    <div className="flex flex-wrap gap-1 movil-md:justify-end">
                      {tags.length > 0 ? tags.map(t => (
                        <Badge
                          key={t}
                          variant="outline"
                          colorClass={resolveTagClasses(t, 'outline')}
                          className="text-[11px] px-2 py-0"
                        >
                          {t}
                        </Badge>
                      )) : '—'}
                    </div>
                  </td>
                  <td data-label="Usuarios cotizados" className="px-3 py-2">
                    {usuarios ? (
                      <div className="inline-flex items-center gap-1">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        <span>{usuarios}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td data-label="Usuarios reales" className="px-3 py-2 text-center">
                    {cot ? (
                      isLoading(cot) ? (
                        <span className="text-muted-foreground text-xs">Cargando...</span>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{getCount(cot)}</span>
                        </div>
                      )
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td data-label="Informes" className="px-3 py-2 whitespace-nowrap">
                    <InformesConfirmacionBadge
                      estado={getInformes(persistKeyU)}
                      cargado={isInformesLoaded(persistKeyU)}
                    />
                  </td>
                  <td data-label="Confirmación" className="px-3 py-2">
                    <ConfirmacionAsesoriasCelda meta={(e as any).meta} />
                  </td>
                  {esAsesorias && (
                    <td data-label="Confirmación al cliente" className="px-3 py-2">
                      <ConfirmacionClienteEnCelda meta={(e as any).meta} />
                    </td>
                  )}
                  <td data-label="Vista por áreas" className="px-3 py-2">
                    {(e as any).meta?.confirmadoCalendario === "si" ? <VistasEnCelda cotizacion={persistKey} /> : <span className="text-muted-foreground">—</span>}
                  </td>
                  {esAsesorias && (
                    <td data-label="Comercial" className="px-3 py-2">
                      <ComercialEnCelda cotizacion={persistKey} />
                    </td>
                  )}
                  <td data-label="Checklist" className="px-3 py-2 pointer-coarse:py-3">
                    <div className="flex items-center justify-end gap-3 movil-md:flex-wrap pointer-coarse:gap-y-6">
                      {itemsChecklist.map(item => {
                        const checked = get(persistKeyU, item.clave);
                        const Icon = iconoChecklist(item, 'lista');
                        const etiqueta = etiquetaListaChecklist(item);
                        return (
                          <label
                            key={item.clave}
                            className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-colors ${checked ? 'bg-emerald-50 border-emerald-300 text-emerald-700' : 'bg-rose-50 border-rose-300 text-rose-700'} area-tactil`}
                            onClick={(ev) => ev.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={checked}
                              className={`${checked ? 'accent-emerald-600' : 'accent-rose-600'}`}
                              onChange={(ev) => { ev.stopPropagation(); !checked && mark(persistKeyU, item.clave); }}
                            />
                            <span className="inline-flex items-center gap-1" title={etiqueta !== item.nombre ? item.nombre : undefined}>
                              <Icon className={`w-4 h-4 ${checked ? 'text-emerald-700' : 'text-rose-700'}`} aria-hidden="true" />
                              <span className="movil-md:hidden">{etiqueta}</span>
                              <span className="hidden movil-md:inline">{item.nombre}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td className="px-3 py-6 text-center text-muted-foreground" colSpan={esAsesorias ? 13 : 11}>Sin resultados</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
