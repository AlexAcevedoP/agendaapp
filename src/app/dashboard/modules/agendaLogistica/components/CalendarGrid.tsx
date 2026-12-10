"use client";

import React, { useEffect, useMemo, useState, useRef } from "react";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import RutaCotizacion from "../../calendarioComun/components/RutaCotizacion";
import { PestanaVistasPorArea } from "@/components/avisosConfirmacion/VistasPorArea";
import { useRegistrarVistaCalendario } from "@/lib/avisos-confirmacion/vistas";
import CoeficientesCotizacion from "../../calendarioComun/components/CoeficientesCotizacion";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import { reemplazarParametroUrl } from "@/lib/parametro-url";
import { MessageCircle, FileText, CalendarCheck, IdCard, FileCheck, ShieldCheck, Wrench, Tag, BadgeDollarSign, Building2, Users, Edit3, Save, X, Volume2, Monitor, Link as LinkIcon, Plus, Copy, ClockPlus, Clock, Timer, Mail, Send, UserCheck, Calendar, NotebookPen, Hash, MapPin, Phone, Maximize2, Minimize2, Upload, CheckCircle, Eye, MoreHorizontal } from "lucide-react";
import type { CandelarioEvent } from "../../calendarioComun/types";
import { getMonthMatrix, getWeekDays } from "../../calendarioComun/utils/date";
import { db, storage } from '@/lib/firebase';
import { fechaColombia, inputFechaHoraColombia, diaColombia, diaCalendarioColombia } from '@/lib/hora-colombia';
import { collection, getDocs, query } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "@/lib/firebase";
import { useInformesConfirmacion, type InformesConfirmacionEstado } from "@/hooks/useInformesConfirmacion";
import { ConfirmarInformesBoton, InformesConfirmacionBadge, InformesConfirmadoSello } from "@/components/InformesConfirmacion";
import { ConfirmacionAsesoriasCelda } from "@/components/ConfirmacionAsesorias";
import { VistasEnCelda, VistasEnTarjeta } from "@/components/avisosConfirmacion/VistasPorArea";
import { AvisoConfirmacionEnVivo, ChipResaltado, MarcoResaltado, claseAnilloResaltado, claseFilaResaltada } from "@/components/avisosConfirmacion/ResaltadoConfirmacion";
import { useCambioConfirmacionEnVivo, useResaltadoConfirmacion, useResaltadosConfirmacion } from "@/lib/avisos-confirmacion/cambios";
import { useLogisticaTags } from "../hooks/useLogisticaTags";
import { LogisticaTagBadge, LogisticaTagsPicker, LogisticaTagsPopover, SelectorColorFila, rellenoTagLogistica } from "./LogisticaTagsEditor";
import { abrirGestionTagsLogistica, buscarTagLogistica, nombreTagLogistica, useCatalogoLogistica } from "../hooks/useCatalogoLogistica";
import { estiloTagLogistica, mismoTagLogistica } from "@/lib/logistica-tags";

const SIN_COLOR_TARJETA = 'bg-white dark:bg-card text-foreground border-border';
const SIN_FILTRO: string[] = [];

function agruparPorDia(events: CandelarioEvent[]): Map<string, CandelarioEvent[]> {
  const m = new Map<string, CandelarioEvent[]>();
  for (const e of events) {
    const key = e.start ? diaColombia(e.start) : "sin-fecha";
    if (!m.has(key)) m.set(key, []);
    m.get(key)!.push({ ...e, isSecondConvocation: false });

    const secondConvDate = (e as any).meta?.secondStartISO ||
      (e as any).meta?.c_fecha_segunda_convocatoria ||
      (e as any).meta?.segundaConvocatoria;

    if (secondConvDate) {
      const secondKey = diaColombia(new Date(secondConvDate));
      if (!m.has(secondKey)) m.set(secondKey, []);
      m.get(secondKey)!.push({ ...e, isSecondConvocation: true });
    }
  }
  return m;
}

function alternarTag(actuales: string[], clave: string): string[] {
  return actuales.some((t) => mismoTagLogistica(t, clave))
    ? actuales.filter((t) => !mismoTagLogistica(t, clave))
    : [...actuales, clave];
}
import RutaFaseBadges from "./RutaFaseBadges";
import type { CoberturaServicio } from "@/lib/rutas";
import { agruparPorUnidad, filasPorUnidad, serviciosDeLaUnidad, type UnidadDelDia } from "@/lib/servicios-unidad";
import { ChipServiciosUnidad, SelectorServiciosUnidad, TarjetaUnidad } from "@/components/ServiciosUnidad";
import { Badge } from "../../calendarioComun/components/Badge";
import MensajeWhatsApp from "../../calendarioComun/components/MensajeWhatsApp";
import { useItemsChecklist, useItemsComercial } from "../../calendarioComun/hooks/useChecklist";
import { useIrreversibleChecks } from "../../calendarioComun/hooks/useIrreversibleChecks";
import { iconoChecklist, iconoComercial } from "../../calendarioComun/utils/checklist";
import { useParticipantsCount } from "../../calendarioComun/hooks/useParticipantsCount";
import { capitalizeFirst, cleanBrackets, dayKey, extractCliente, extractCotizacion, extractModalidad, extractPrimeraConvocatoria, extractUsuariosCotizados, getStableId, isSameDay } from "../../calendarioComun/utils/eventos";
import { serviceIcon } from "../../calendarioComun/utils/servicio";

interface CalendarGridPermissions {
  generalTab: 'editable' | 'readonly';
  reportesTab: 'editable' | 'readonly';
  cotizacionTab: 'editable' | 'readonly';
  rolesTab: 'editable' | 'readonly';
  comercialTab: 'editable' | 'readonly';
  fechaPrimeraConvocatoria: 'editable' | 'readonly';
}

interface CalendarGridProps {
  events: CandelarioEvent[];
  loading: boolean;
  error: string | null;
  year: number;
  view: "week" | "month" | "list";
  currentDate: Date;
  from: Date;
  to: Date;
  onRefresh?: () => void;
  permissions?: CalendarGridPermissions;
  getCobertura?: (eventId: string) => CoberturaServicio | null | undefined;
  filtroTags?: string[];
}

function serviceBg(_serviceType?: string) {
  return 'bg-white dark:bg-card';
}

function serviceBorderClass(_serviceType?: string) {
  return 'border-border';
}

function serviceAccentBg(_serviceType?: string) {
  return 'bg-foreground/20';
}

function BotonMenuTactil({ onAbrir, className = '' }: { onAbrir: (ev: React.MouseEvent) => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label="Tags y color"
      onClick={(ev) => { ev.stopPropagation(); onAbrir(ev); }}
      className={`hidden pointer-coarse:inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-black/10 bg-background/70 text-foreground ${className}`}
    >
      <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}

function WeekView({
  days,
  eventsByDay,
  onSelect,
  getInformes,
  getLogisticaTags,
  getColorTag,
  onCardContextMenu,
  getCobertura,
}: {
  days: Date[];
  eventsByDay: Map<string, CandelarioEvent[]>;
  onSelect: (e: CandelarioEvent) => void;
  getInformes?: (key: string) => InformesConfirmacionEstado;
  getLogisticaTags?: (key: string) => string[];
  getColorTag?: (key: string) => string | null;
  onCardContextMenu?: (ev: React.MouseEvent, key: string) => void;
  getCobertura?: (eventId: string) => CoberturaServicio | null | undefined;
}) {
  const tarjeta = (e: CandelarioEvent) => {
    const k = getStableId(e).toUpperCase();
    return (
      <EventCard
        key={e.isSecondConvocation ? `${e.id}-2da` : e.id}
        e={e}
        onClick={() => onSelect(e)}
        informes={getInformes?.(k)}
        logisticaTags={getLogisticaTags ? getLogisticaTags(k) : []}
        colorTag={getColorTag ? getColorTag(k) : null}
        onContextMenu={onCardContextMenu ? (ev) => { ev.preventDefault(); onCardContextMenu(ev, k); } : undefined}
        conRuta={!!getCobertura}
        cobertura={getCobertura?.(String(e.id))}
      />
    );
  };
  return (
    <div className="mt-4 grid grid-cols-1 md:grid-cols-7 gap-4 movil-md:gap-3">
      {days.map((d, idx) => {
        const list = eventsByDay.get(dayKey(d)) ?? [];
        const today = diaCalendarioColombia();
        const todayFlag = isSameDay(d, today);
        return (
          <div
            key={idx}
            className={`rounded-lg border p-2 hover:bg-muted/30 transition-colors min-h-[150px] ${todayFlag ? 'border-primary/60 bg-primary/5' : 'border-border'} movil-md:min-h-0`}
          >
            <div className={`mb-2 ${list.length === 0 ? 'movil-md:mb-0' : ''}`}>
              <div className="text-sm font-semibold flex items-center gap-2">
                <span className="hidden movil-md:inline capitalize">{d.toLocaleDateString('es-CO', { weekday: 'long' })}</span>
                {d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
                {todayFlag && (
                  <Badge tone="info" variant="solid">
                    Hoy
                  </Badge>
                )}
                {list.length === 0 && <span className="hidden movil-md:inline ml-auto text-xs font-normal text-muted-foreground">Sin servicios</span>}
              </div>
            </div>
            <div className="space-y-2">
              {agruparPorUnidad(list, getStableId).map((el) => el.tipo === 'servicio' ? tarjeta(el.evento) : (
                <EventCardUnidad
                  key={el.clave}
                  grupo={el}
                  vista="semana"
                  onSelect={onSelect}
                  getInformes={getInformes}
                  getLogisticaTags={getLogisticaTags}
                  getColorTag={getColorTag}
                  onCardContextMenu={onCardContextMenu}
                  getCobertura={getCobertura}
                />
              ))}
              {list.length === 0 && <div className="text-xs text-muted-foreground movil-md:hidden">Sin eventos</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MonthView({
  matrix,
  eventsByDay,
  currentMonth,
  onSelect,
  getInformes,
  getLogisticaTags,
  getColorTag,
  onCardContextMenu,
  getCobertura,
}: {
  matrix: Date[][];
  eventsByDay: Map<string, CandelarioEvent[]>;
  currentMonth: number;
  onSelect: (e: CandelarioEvent) => void;
  getInformes?: (key: string) => InformesConfirmacionEstado;
  getLogisticaTags?: (key: string) => string[];
  getColorTag?: (key: string) => string | null;
  onCardContextMenu?: (ev: React.MouseEvent, key: string) => void;
  getCobertura?: (eventId: string) => CoberturaServicio | null | undefined;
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

  const tarjeta = (e: CandelarioEvent) => {
    const k = getStableId(e).toUpperCase();
    return (
      <EventCardMini
        key={e.isSecondConvocation ? `${e.id}-2da` : e.id}
        e={e}
        onClick={() => onSelect(e)}
        informes={getInformes?.(k)}
        logisticaTags={getLogisticaTags ? getLogisticaTags(k) : []}
        colorTag={getColorTag ? getColorTag(k) : null}
        onContextMenu={onCardContextMenu ? (ev) => { ev.preventDefault(); onCardContextMenu(ev, k); } : undefined}
        conRuta={!!getCobertura}
        cobertura={getCobertura?.(String(e.id))}
      />
    );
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

            return (
              <div
                key={key}
                className={`min-h-[140px] border rounded-md p-2 hover:bg-muted/30 transition-colors ${isOtherMonth ? 'opacity-50' : ''} ${todayFlag ? 'border-primary/60 bg-primary/5' : 'border-border'} movil-md:min-h-0 ${ocultoEnMovil(d) ? 'movil-md:hidden' : ''}`}
              >
                <div className={`text-xs text-muted-foreground mb-2 flex items-center gap-2 movil-md:text-sm movil-md:font-semibold movil-md:text-foreground ${list.length === 0 ? 'movil-md:mb-0' : ''}`}>
                  <span className="movil-md:hidden">{d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' })}</span>
                  <span className="hidden movil-md:inline capitalize">{d.toLocaleDateString('es-CO', { weekday: 'long' })}</span>
                  <span className="hidden movil-md:inline">{d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</span>
                  {todayFlag && (
                    <Badge tone="info" variant="solid">
                      Hoy
                    </Badge>
                  )}
                  {list.length === 0 && <span className="hidden movil-md:inline ml-auto text-xs font-normal text-muted-foreground">Sin servicios</span>}
                </div>
                <div className="space-y-2">
                  {displayList.map((el) => el.tipo === 'servicio' ? tarjeta(el.evento) : (
                    <EventCardUnidad
                      key={el.clave}
                      grupo={el}
                      vista="mes"
                      onSelect={onSelect}
                      getInformes={getInformes}
                      getLogisticaTags={getLogisticaTags}
                      getColorTag={getColorTag}
                      onCardContextMenu={onCardContextMenu}
                      getCobertura={getCobertura}
                    />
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

function EventCardMiniBase({ e, onClick, informes, logisticaTags = [], colorTag = null, onContextMenu, conRuta = false, cobertura }: { e: CandelarioEvent; onClick: () => void; informes?: InformesConfirmacionEstado; logisticaTags?: string[]; colorTag?: string | null; onContextMenu?: (ev: React.MouseEvent) => void; conRuta?: boolean; cobertura?: CoberturaServicio | null }) {
  const title = cleanBrackets(e.title);
  const time = (e as any).meta?.localTime ?? (e.start ? new Date(e.start).toLocaleTimeString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }) : '');
  const cotRaw = (typeof extractCotizacion === 'function' ? extractCotizacion(e) : '') || '';
  const cot = cotRaw.replace(/^COT[-\s]?/i, '');
  const mainNoCot = title.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();
  const confirmadoCalendario = (e as any).meta?.confirmadoCalendario;
  const catalogo = useCatalogoLogistica();
  const relleno = rellenoTagLogistica(catalogo, colorTag, SIN_COLOR_TARJETA);

  return (
    <div
      className={`group rounded-lg border px-2 py-1 cursor-pointer relative ${relleno.className} hover:brightness-95 transition-colors`}
      style={relleno.style}
      onClick={onClick}
      onContextMenu={onContextMenu}
      title={`${time ? time + ' • ' : ''}${title}${colorTag ? ' • ' + nombreTagLogistica(catalogo, colorTag) : ''}`}
    >
      {confirmadoCalendario === 'si' && (
        <div className="absolute top-1 right-1" title="Cotización confirmada en calendario">
          <CheckCircle className="w-3 h-3 text-green-600" />
        </div>
      )}

      <div className={`flex items-center gap-2 ${confirmadoCalendario === 'si' ? 'movil-md:pr-4 pointer-coarse:pr-4' : ''} pointer-coarse:flex-wrap`}>
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2 pointer-coarse:basis-20">
          <div className="text-[11px] leading-tight font-medium truncate inline-flex items-center gap-1 min-w-0">
            {(() => { const { Icon } = serviceIcon(e.serviceType); return <Icon className="w-3.5 h-3.5" aria-hidden="true" />; })()}
            <span className="truncate">{capitalizeFirst(e.serviceType) || 'Evento'}</span>
          </div>
          {time && (
            <span className="text-[10px] shrink-0 whitespace-nowrap opacity-80">{time}</span>
          )}
        </div>
        {onContextMenu && <BotonMenuTactil onAbrir={onContextMenu} />}

      </div>
      {cot && (
        <div className="text-[11px] font-semibold mt-1">{`COT-${cot}`}</div>
      )}
      <InformesConfirmadoSello estado={informes} compact />
      <div className="text-[11px] leading-tight line-clamp-2 mt-1 opacity-90 movil-md:line-clamp-none">{mainNoCot || title}</div>
      {confirmadoCalendario === 'si' && <VistasEnTarjeta cotizacion={getStableId(e)} compacta />}
      {logisticaTags.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {logisticaTags.map((t) => (
            <LogisticaTagBadge key={t} name={t} className="text-[10px] px-1.5 py-0" />
          ))}
        </div>
      )}
      {conRuta && (
        <div className="mt-1">
          <RutaFaseBadges cobertura={cobertura} compacto />
        </div>
      )}
    </div>
  );
}

function EventCardBase({ e, onClick, informes, logisticaTags = [], colorTag = null, onContextMenu, conRuta = false, cobertura }: { e: CandelarioEvent; onClick: () => void; informes?: InformesConfirmacionEstado; logisticaTags?: string[]; colorTag?: string | null; onContextMenu?: (ev: React.MouseEvent) => void; conRuta?: boolean; cobertura?: CoberturaServicio | null }) {
  const title = capitalizeFirst(e.serviceType) || 'Evento';
  const main = cleanBrackets(e.title);
  const time = (e as any).meta?.localTime ?? (e.start ? new Date(e.start).toLocaleTimeString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }) : '');
  const cotRaw = (typeof extractCotizacion === 'function' ? extractCotizacion(e) : '') || '';
  const cot = cotRaw.replace(/^COT[-\s]?/i, '');
  const mainNoCot = main.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();
  const confirmadoCalendario = (e as any).meta?.confirmadoCalendario;
  const relleno = rellenoTagLogistica(useCatalogoLogistica(), colorTag, SIN_COLOR_TARJETA);

  return (
    <div className={`rounded-xl shadow-sm px-3 py-2 cursor-pointer border relative ${relleno.className} hover:brightness-95 transition overflow-hidden`} style={relleno.style} onClick={onClick} onContextMenu={onContextMenu}>
      {confirmadoCalendario === 'si' && (
        <div className="absolute top-2 right-2" title="Cotización confirmada en calendario">
          <CheckCircle className="w-4 h-4 text-green-600" />
        </div>
      )}

      <div className={`flex items-center justify-between gap-2 min-w-0 ${confirmadoCalendario === 'si' ? 'movil-md:pr-5 pointer-coarse:pr-5' : ''} pointer-coarse:flex-wrap`}>
        <div className="font-semibold text-sm flex items-center gap-2 min-w-0 truncate">
          {(() => { const { Icon } = serviceIcon(e.serviceType); return <Icon className="w-4 h-4" aria-hidden="true" />; })()}
          <span className="truncate">{title}</span>
        </div>
        <div className="text-xs shrink-0 whitespace-nowrap opacity-80 pointer-coarse:ml-auto">{time}</div>
        {onContextMenu && <BotonMenuTactil onAbrir={onContextMenu} />}
      </div>
      {cot && (
        <div className="text-[11px] font-semibold mt-1">{`COT-${cot}`}</div>
      )}
      <InformesConfirmadoSello estado={informes} />
      <div className="text-xs mt-1 leading-snug whitespace-pre-line opacity-90">
        {mainNoCot || main}
      </div>
      {confirmadoCalendario === 'si' && <VistasEnTarjeta cotizacion={getStableId(e)} />}
      {logisticaTags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {logisticaTags.map((t) => (
            <LogisticaTagBadge key={t} name={t} />
          ))}
        </div>
      )}
      {conRuta && (
        <div className="mt-2">
          <RutaFaseBadges cobertura={cobertura} />
        </div>
      )}
    </div>
  );
}

function EventCardUnidadBase({ grupo, vista, onSelect, getInformes, getLogisticaTags, getColorTag, onCardContextMenu, getCobertura }: {
  grupo: UnidadDelDia<CandelarioEvent>;
  vista: 'semana' | 'mes';
  onSelect: (e: CandelarioEvent) => void;
  getInformes?: (key: string) => InformesConfirmacionEstado;
  getLogisticaTags?: (key: string) => string[];
  getColorTag?: (key: string) => string | null;
  onCardContextMenu?: (ev: React.MouseEvent, key: string) => void;
  getCobertura?: (eventId: string) => CoberturaServicio | null | undefined;
}) {
  const clave = (e: CandelarioEvent) => getStableId(e).toUpperCase();
  const colorDe = (e: CandelarioEvent) => (getColorTag ? getColorTag(clave(e)) : null);
  const colorPrincipal = colorDe(grupo.eventos[0]);
  const catalogo = useCatalogoLogistica();
  const relleno = rellenoTagLogistica(catalogo, colorPrincipal, SIN_COLOR_TARJETA);
  return (
    <TarjetaUnidad
      grupo={grupo}
      idDe={getStableId}
      vista={vista}
      clases={relleno.className}
      estilo={relleno.style}
      iconosEnColor={false}
      tagsDe={(e) => (getLogisticaTags ? getLogisticaTags(clave(e)) : [])}
      nombreTag={(t) => nombreTagLogistica(catalogo, t)}
      pintarTags={(tags) => (
        <div className={`${vista === 'semana' ? 'mt-2' : 'mt-1'} flex flex-wrap gap-1`}>
          {tags.map(({ texto, icono }) => (
            <LogisticaTagBadge key={texto} name={texto} icono={icono} className={vista === 'semana' ? '' : 'text-[10px] px-1.5 py-0'} />
          ))}
        </div>
      )}
      marcaDe={(e) => {
        const color = colorDe(e);
        return (
          <>
            {(e as any).meta?.confirmadoCalendario === 'si' && (
              <span className="shrink-0" title="Cotización confirmada en calendario">
                <CheckCircle className="w-3 h-3 text-green-600" />
              </span>
            )}
            {color && !mismoTagLogistica(color, colorPrincipal) && (() => {
              const tag = buscarTagLogistica(catalogo, color);
              return (
                <span
                  title={tag?.nombre ?? color}
                  className={`h-2.5 w-2.5 shrink-0 rounded-full border ${tag ? '' : 'bg-muted border-border'}`}
                  style={tag ? estiloTagLogistica(tag) : undefined}
                />
              );
            })()}
          </>
        );
      }}
      detalleDe={(e) => (
        <>
          <InformesConfirmadoSello estado={getInformes?.(clave(e))} compact />
          {(e as any).meta?.confirmadoCalendario === 'si' && <VistasEnTarjeta cotizacion={getStableId(e)} compacta />}
          {getCobertura && (
            <div className="mt-0.5">
              <RutaFaseBadges cobertura={getCobertura(String(e.id))} compacto />
            </div>
          )}
        </>
      )}
      onAbrir={onSelect}
      onContextMenuDe={onCardContextMenu ? (e) => (ev) => { ev.preventDefault(); ev.stopPropagation(); onCardContextMenu(ev, clave(e)); } : undefined}
      accion={onCardContextMenu ? <BotonMenuTactil onAbrir={(ev) => onCardContextMenu(ev, clave(grupo.eventos[0]))} className="ml-auto" /> : undefined}
    />
  );
}

function EventCardMini(props: React.ComponentProps<typeof EventCardMiniBase>) {
  return (
    <MarcoResaltado cotizaciones={[getStableId(props.e)]} redondeo="rounded-lg" conChip={false}>
      <EventCardMiniBase {...props} />
    </MarcoResaltado>
  );
}

function EventCard(props: React.ComponentProps<typeof EventCardBase>) {
  return (
    <MarcoResaltado cotizaciones={[getStableId(props.e)]}>
      <EventCardBase {...props} />
    </MarcoResaltado>
  );
}

function EventCardUnidad(props: React.ComponentProps<typeof EventCardUnidadBase>) {
  const semana = props.vista === 'semana';
  return (
    <MarcoResaltado cotizaciones={props.grupo.eventos.map(getStableId)} redondeo={semana ? 'rounded-xl' : 'rounded-lg'} conChip={semana}>
      <EventCardUnidadBase {...props} />
    </MarcoResaltado>
  );
}

export default function CalendarGrid({ events, loading, error, year, view, currentDate, from, to, onRefresh, permissions, getCobertura, filtroTags = SIN_FILTRO }: CalendarGridProps) {
  const defaultPermissions: CalendarGridPermissions = {
    generalTab: 'readonly',
    reportesTab: 'readonly',
    cotizacionTab: 'readonly',
    rolesTab: 'readonly',
    comercialTab: 'readonly',
    fechaPrimeraConvocatoria: 'readonly'
  };

  const perms = permissions || defaultPermissions;

  const isTabEditable = (tab: keyof CalendarGridPermissions) => perms[tab] === 'editable';
  const { getTags: getLogisticaTags, getColorTag, setTags: setLogisticaTags, setColorTag, loadKeys: loadLogisticaKeys, isLoaded: logisticaCargada } = useLogisticaTags();
  const filtrando = filtroTags.length > 0;
  const eventosVisibles = useMemo(() => {
    if (!filtrando) return events;
    return events.filter((e) => {
      const k = getStableId(e).toUpperCase();
      const color = getColorTag(k);
      const tags = getLogisticaTags(k);
      return filtroTags.some((f) => mismoTagLogistica(color, f) || tags.some((t) => mismoTagLogistica(t, f)));
    });
  }, [events, filtrando, filtroTags, getColorTag, getLogisticaTags]);
  const cargandoFiltro = filtrando && events.some((e) => !logisticaCargada(getStableId(e)));
  const eventsByDay = useMemo(() => agruparPorDia(eventosVisibles), [eventosVisibles]);
  const eventsByDayTodos = useMemo(() => agruparPorDia(events), [events]);

  const [selected, setSelected] = useState<CandelarioEvent | null>(null);
  const [cotizacionEnUrl, setCotizacionEnUrl] = useRegistroUrl("cotizacion");
  const porRestaurar = useRef(cotizacionEnUrl);
  const vioCargar = useRef(false);
  useEffect(() => {
    const id = porRestaurar.current;
    if (!id) return;
    if (loading) {
      vioCargar.current = true;
      return;
    }
    if (!vioCargar.current && events.length === 0) return;
    porRestaurar.current = null;
    const evento = events.find((e) => getStableId(e) === id);
    if (evento) setSelected(evento);
    else setCotizacionEnUrl(null);
  }, [loading, events, setCotizacionEnUrl]);
  const abrirEvento = (e: CandelarioEvent) => {
    setSelected(e);
    setCotizacionEnUrl(getStableId(e));
  };
  const cerrarEvento = () => {
    setSelected(null);
    setCotizacionEnUrl(null);
    reemplazarParametroUrl("seccion", null);
  };
  const serviciosJuntos = useMemo(() => (selected ? serviciosDeLaUnidad(eventsByDayTodos, selected, getStableId) : null), [selected, eventsByDayTodos]);

  const { get: getInformes, loadKeys: loadInformesKeys } = useInformesConfirmacion();
  useEffect(() => {
    const allKeys = Array.from(new Set(events.map(e => getStableId(e)))).filter(Boolean);
    if (allKeys.length === 0) return;
    loadInformesKeys(allKeys);
  }, [events, loadInformesKeys]);

  const [cardTagMenu, setCardTagMenu] = useState<{ x: number; y: number; key: string } | null>(null);

  useEffect(() => {
    const allKeys = Array.from(new Set(events.map(e => getStableId(e)))).filter(Boolean);
    if (allKeys.length === 0) return;
    loadLogisticaKeys(allKeys);
  }, [events, loadLogisticaKeys]);

  const title = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(currentDate);
  const weekDayHeaders = useMemo(() => getWeekDays(currentDate).map(d => {
    const name = d.toLocaleDateString('es-CO', { weekday: 'long' });
    return name.charAt(0).toUpperCase() + name.slice(1);
  }), [currentDate]);

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <header className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-lg font-semibold text-foreground capitalize">{title}</h3>
        <div className="text-sm text-muted-foreground">
          {from.toLocaleDateString('es-CO')} – {to.toLocaleDateString('es-CO')} • {filtrando ? `${eventosVisibles.length} de ${events.length}` : events.length} eventos
        </div>
      </header>

      {loading && (
        <div className="mt-4 text-sm text-muted-foreground">Cargando eventos...</div>
      )}
      {error && (
        <div className="mt-4 text-sm text-red-500">Error: {error}</div>
      )}

      {!loading && !error && events.length === 0 && (
        <div className="mt-4 text-sm text-muted-foreground">Sin eventos en el rango.</div>
      )}

      {!loading && !error && view !== "list" && events.length > 0 && filtrando && eventosVisibles.length === 0 && (
        <div className="mt-4 text-sm text-muted-foreground">
          {cargandoFiltro ? 'Cargando tags…' : 'Ningún servicio de este rango tiene los tags elegidos.'}
        </div>
      )}

      {view === "week" ? (
        <>
          <div className="mt-3 hidden md:grid md:grid-cols-7 text-xs text-muted-foreground px-1">
            {weekDayHeaders.map((d: string) => (
              <div key={d} className="text-center font-semibold">{d}</div>
            ))}
          </div>
          <WeekView days={getWeekDays(currentDate)} eventsByDay={eventsByDay} onSelect={abrirEvento} getInformes={getInformes} getLogisticaTags={getLogisticaTags} getColorTag={getColorTag} onCardContextMenu={(ev, key) => setCardTagMenu({ x: ev.clientX, y: ev.clientY, key })} getCobertura={getCobertura} />
        </>
      ) : view === "month" ? (
        <>
          <div className="mt-3 hidden md:grid md:grid-cols-7 text-xs text-muted-foreground px-1">
            {weekDayHeaders.map((d: string) => (
              <div key={d} className="text-center font-semibold">{d}</div>
            ))}
          </div>
          <MonthView matrix={getMonthMatrix(currentDate)} eventsByDay={eventsByDay} currentMonth={currentDate.getMonth()} onSelect={abrirEvento} getInformes={getInformes} getLogisticaTags={getLogisticaTags} getColorTag={getColorTag} onCardContextMenu={(ev, key) => setCardTagMenu({ x: ev.clientX, y: ev.clientY, key })} getCobertura={getCobertura} />
        </>
      ) : (
        <>
          <ListView events={eventosVisibles} onSelect={abrirEvento} getCobertura={getCobertura} cargandoFiltro={cargandoFiltro} />
        </>
      )}

      {selected && (
        <EventModal
          key={selected.isSecondConvocation ? `${getStableId(selected)}-2da` : getStableId(selected)}
          event={selected}
          onClose={() => {
            cerrarEvento();
            onRefresh?.();
          }}
          permissions={perms}
          serviciosUnidad={serviciosJuntos && (
            <SelectorServiciosUnidad servicios={serviciosJuntos} actual={selected} idDe={getStableId} onElegir={abrirEvento} />
          )}
        />
      )}

      {cardTagMenu && (
        <LogisticaTagsPopover
          x={cardTagMenu.x}
          y={cardTagMenu.y}
          selected={getLogisticaTags(cardTagMenu.key)}
          onToggle={(name) => setLogisticaTags(cardTagMenu.key, alternarTag(getLogisticaTags(cardTagMenu.key), name))}
          onClose={() => setCardTagMenu(null)}
          title="Tags Logística"
          colorFila={{
            titulo: "Color de la tarjeta",
            seleccionado: getColorTag(cardTagMenu.key),
            onElegir: (clave) => setColorTag(cardTagMenu.key, clave),
          }}
        />
      )}
    </section>
  );
}

function ListView({ events, onSelect, getCobertura, cargandoFiltro = false }: { events: CandelarioEvent[]; onSelect: (e: CandelarioEvent) => void; getCobertura?: (eventId: string) => CoberturaServicio | null | undefined; cargandoFiltro?: boolean }) {
  const { get, mark, loadKeys } = useIrreversibleChecks();
  const {
    get: getInformes,
    isLoaded: isInformesLoaded,
    loadKeys: loadInformesKeys,
  } = useInformesConfirmacion();
  const { getCount, isLoading, loadParticipantsBatch } = useParticipantsCount();
  const { getTags: getLogisticaTags, getColorTag, setTags: setLogisticaTags, setColorTag, loadKeys: loadLogisticaKeys } = useLogisticaTags();

  const [tagMenu, setTagMenu] = React.useState<{ x: number; y: number; key: string } | null>(null);

  const catalogo = useCatalogoLogistica();
  const resaltadoDe = useResaltadosConfirmacion();

  const toggleLogisticaTag = React.useCallback((key: string, name: string) => {
    setLogisticaTags(key, alternarTag(getLogisticaTags(key), name));
  }, [getLogisticaTags, setLogisticaTags]);

  const rows = React.useMemo(() => {
    return [...events]
      .map(e => ({
        e,
        cot: extractCotizacion(e),
        cliente: extractCliente(e),
        primera: extractPrimeraConvocatoria(e),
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

  React.useEffect(() => {
    const allKeys = Array.from(new Set(events.map(e => getStableId(e)))).filter(Boolean);
    if (allKeys.length === 0) return;
    loadLogisticaKeys(allKeys);
  }, [events, loadLogisticaKeys]);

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
              <th className="px-3 py-2 font-semibold">Tags Logistica</th>
              {getCobertura && <th className="px-3 py-2 font-semibold">Ruta</th>}
              <th className="px-3 py-2 font-semibold">Usuarios Cotizados</th>
              <th className="px-3 py-2 font-semibold">Usuarios Reales</th>
              <th className="px-3 py-2 font-semibold">Informes</th>
              <th className="px-3 py-2 font-semibold">Confirmación Asesorías</th>
              <th className="px-3 py-2 font-semibold">Vista por áreas</th>
            </tr>
          </thead>
          <tbody key={filas.map(({ fila }) => getStableId(fila.e)).join(',')}>
            {filas.map(({ fila: { e, cot, cliente, primera, usuarios }, grupo }) => {
              const persistKey = getStableId(e);
              const persistKeyU = persistKey.toUpperCase();
              const rowColor = getColorTag(persistKeyU);
              const tagFila = buscarTagLogistica(catalogo, rowColor);
              const filaSinCatalogo = !!rowColor && !tagFila && catalogo.cargado;
              const continua = !!grupo && grupo.posicion > 0;
              const sigue = !!grupo && grupo.posicion < grupo.total - 1;
              const fechaUnida = !!grupo?.hora;
              const resaltado = resaltadoDe(persistKey);
              return (
                <tr
                  key={persistKey}
                  className={`${continua ? '' : 'border-t '}cursor-pointer ${tagFila ? 'hover:brightness-95' : filaSinCatalogo ? 'bg-muted text-foreground border-border hover:brightness-95' : 'border-border hover:bg-muted/30'} ${claseFilaResaltada(resaltado, !tagFila && !filaSinCatalogo)} ${continua ? 'movil-md:rounded-t-none!' : ''} ${sigue ? 'movil-md:mb-0! movil-md:rounded-b-none! movil-md:border-b-0!' : ''}`}
                  style={tagFila ? estiloTagLogistica(tagFila) : undefined}
                  onClick={() => onSelect(e)}
                  onContextMenu={(ev) => {
                    ev.preventDefault();
                    setTagMenu({ x: ev.clientX, y: ev.clientY, key: persistKeyU });
                  }}
                >
                  <td className={`relative px-3 py-2 whitespace-nowrap ${grupo ? 'border-l-4 border-l-foreground/30' : ''} movil-md:text-base movil-md:font-semibold`}>
                    {resaltado && <ChipResaltado tipo={resaltado} className="pointer-events-none absolute -top-2 left-2 z-10" />}
                    <span>{cot || '—'}</span>
                    <BotonMenuTactil onAbrir={(ev) => setTagMenu({ x: ev.clientX, y: ev.clientY, key: persistKeyU })} className="ml-2 align-middle movil-md:ml-auto movil-md:self-center" />
                  </td>
                  {!grupo ? (
                    <td data-label="Cliente" className="px-3 py-2 min-w-[220px] movil-md:min-w-0">{cliente || '—'}</td>
                  ) : grupo.posicion === 0 && (
                    <td data-label="Cliente" rowSpan={grupo.total} className="px-3 py-2 min-w-[220px] align-middle bg-muted text-foreground border-x border-border movil-md:min-w-0 movil-md:bg-transparent movil-md:text-inherit">
                      <div className="movil-md:flex-1">{grupo.unidad}</div>
                      <ChipServiciosUnidad cantidad={grupo.cotizaciones} className="mt-1 movil-md:mt-0" />
                    </td>
                  )}
                  {!(fechaUnida && continua) && (
                    <td data-label="1.ª convocatoria" rowSpan={fechaUnida ? grupo?.total : undefined} className={`px-3 py-2 whitespace-nowrap ${fechaUnida ? 'align-middle bg-muted text-foreground' : ''} movil-md:bg-transparent movil-md:text-inherit`}>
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
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium border bg-white dark:bg-card text-foreground border-border"
                      >
                        {(() => { const { Icon, className } = serviceIcon(e.serviceType); return <Icon className={`w-3.5 h-3.5 ${className}`} aria-hidden="true" />; })()}
                        {capitalizeFirst(e.serviceType)}
                      </span>
                    ) : '—'}
                  </td>
                  <td
                    data-label="Tags"
                    className="px-3 py-2 pointer-coarse:py-3"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setTagMenu({ x: ev.clientX, y: ev.clientY, key: persistKeyU });
                    }}
                    title="Clic para poner tags o el color de la fila"
                  >
                    {(() => {
                      const lt = getLogisticaTags(persistKeyU);
                      const hasAny = lt.length > 0;
                      return (
                        <div className="flex flex-wrap items-center gap-1 min-w-[120px] cursor-pointer movil-md:min-w-0 movil-md:justify-end">
                          {lt.map(t => <LogisticaTagBadge key={t} name={t} />)}
                          {!hasAny && <span className="text-xs opacity-70 hover:opacity-100">+ Tags o color</span>}
                        </div>
                      );
                    })()}
                  </td>
                  {getCobertura && (
                    <td data-label="Ruta" className="px-3 py-2 min-w-[160px] movil-md:min-w-0">
                      <RutaFaseBadges cobertura={getCobertura(String(e.id))} />
                    </td>
                  )}
                  <td data-label="Usuarios cotizados" className="px-3 py-2">
                    {usuarios ? (
                      <div className="inline-flex items-center gap-1">
                        <Users className="w-4 h-4 opacity-70" />
                        <span>{usuarios}</span>
                      </div>
                    ) : (
                      <span className="opacity-60">—</span>
                    )}
                  </td>
                  <td data-label="Usuarios reales" className="px-3 py-2 text-center">
                    {cot ? (
                      isLoading(cot) ? (
                        <span className="opacity-70 text-xs">Cargando...</span>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <Users className="w-4 h-4 opacity-70" />
                          <span className="font-medium">{getCount(cot)}</span>
                        </div>
                      )
                    ) : (
                      <span className="opacity-60">—</span>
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
                  <td data-label="Vista por áreas" className="px-3 py-2">
                    {(e as any).meta?.confirmadoCalendario === "si" ? <VistasEnCelda cotizacion={persistKey} /> : <span className="text-muted-foreground">—</span>}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td className="px-3 py-6 text-center text-muted-foreground" colSpan={getCobertura ? 11 : 10}>{cargandoFiltro ? 'Cargando tags…' : 'Sin resultados'}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {tagMenu && (
        <LogisticaTagsPopover
          x={tagMenu.x}
          y={tagMenu.y}
          selected={getLogisticaTags(tagMenu.key)}
          onToggle={(name) => toggleLogisticaTag(tagMenu.key, name)}
          onClose={() => setTagMenu(null)}
          title="Tags Logística"
          colorFila={{
            seleccionado: getColorTag(tagMenu.key),
            onElegir: (clave) => setColorTag(tagMenu.key, clave),
          }}
        />
      )}
    </div>
  );
}

const CONSULTA_PESTANAS_DESPLAZABLES = "(max-width: 767.98px), (pointer: coarse)";

const SECCIONES_EVENTO = ["general", "reportes", "cotizacion", "roles", "comercial", "ruta", "vistas"] as const;

function EventModal({ event, onClose, permissions, serviciosUnidad }: { event: CandelarioEvent; onClose: () => void; permissions?: CalendarGridPermissions; serviciosUnidad?: React.ReactNode }) {
  const [user] = useAuthState(auth);

  const defaultPermissions: CalendarGridPermissions = {
    generalTab: 'readonly',
    reportesTab: 'readonly',
    cotizacionTab: 'readonly',
    rolesTab: 'readonly',
    comercialTab: 'readonly',
    fechaPrimeraConvocatoria: 'readonly'
  };

  const perms = permissions || defaultPermissions;
  const isTabEditable = (tab: keyof CalendarGridPermissions) => perms[tab] === 'editable';

  const [confirmacionInfo, setConfirmacionInfo] = useState<{
    confirmadoPor: string | null;
    fechaConfirmacion: string | null;
    comentario?: string | null;
  }>({ confirmadoPor: null, fechaConfirmacion: null });

  const main = cleanBrackets(event.title);
  const mainNoCot = main.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();

  const cotRaw = extractCotizacion(event) || '';
  const cot = cotRaw.replace(/^COT[-\s]?/i, '');
  useRegistrarVistaCalendario(cotRaw, true);
  const confirmacionEnVivo = useCambioConfirmacionEnVivo(cotRaw, (cambio) => {
    setConfirmacionInfo(cambio.tipo === 'confirmada'
      ? { confirmadoPor: cambio.nombre || '—', fechaConfirmacion: cambio.en, comentario: cambio.comentario }
      : { confirmadoPor: null, fechaConfirmacion: null });
  });
  const resaltadoConfirmacion = useResaltadoConfirmacion(cotRaw);
  const stableKey = (typeof getStableId === 'function' ? getStableId(event) : '') as string;
  const persistKeyU = (stableKey || '').toUpperCase();

  const {
    get: getInformes,
    isLoaded: isInformesLoaded,
    loadKeys: loadInformesKeys,
  } = useInformesConfirmacion();
  const informesEstado = getInformes(persistKeyU);

  useEffect(() => {
    if (!persistKeyU) return;
    loadInformesKeys([persistKeyU]);
  }, [persistKeyU, loadInformesKeys]);
  const cotIdUpper = cotRaw ? (cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`) : '';
  const [checks, setChecks] = useState<null | Record<string, boolean | undefined>>(null);
  const itemsChecklist = useItemsChecklist();
  const itemsComercial = useItemsComercial();
  const [cotCopied, setCotCopied] = useState(false);
  const cotSectionRef = useRef<HTMLDivElement>(null);

  const { getParticipantsCount, getCount, isLoading } = useParticipantsCount();

  const { getTags: getLogisticaTags, setTags: setLogisticaTags, getColorTag: colorTagDe, setColorTag: ponerColorTag, loadKeys: loadLogisticaKeys } = useLogisticaTags();
  const logisticaTags = getLogisticaTags(persistKeyU);
  useEffect(() => {
    if (persistKeyU) loadLogisticaKeys([persistKeyU]);
  }, [persistKeyU, loadLogisticaKeys]);
  const toggleModalLogisticaTag = (name: string) => {
    setLogisticaTags(persistKeyU, alternarTag(getLogisticaTags(persistKeyU), name));
  };

  const [activeTab, setActiveTab] = usePestanaUrl("seccion", SECCIONES_EVENTO, "general");
  const pestanaActivaRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const pestana = pestanaActivaRef.current;
    const barra = pestana?.parentElement;
    if (!pestana || !barra || !window.matchMedia(CONSULTA_PESTANAS_DESPLAZABLES).matches) return;
    const caja = barra.getBoundingClientRect();
    const marco = pestana.getBoundingClientRect();
    if (marco.left < caja.left) barra.scrollLeft -= caja.left - marco.left + 16;
    else if (marco.right > caja.right) barra.scrollLeft += marco.right - caja.right + 16;
  }, [activeTab]);

  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  const [isEditingObservaciones, setIsEditingObservaciones] = useState(false);
  const [observaciones, setObservaciones] = useState((event as any).meta?.c_observaciones || (event as any).meta?.assemblyRemarks || '');
  const [tempObservaciones, setTempObservaciones] = useState(observaciones);

  const [isEditingFechaPrimera, setIsEditingFechaPrimera] = useState(false);
  const [tempFechaPrimera, setTempFechaPrimera] = useState('');
  const [savingFechaPrimera, setSavingFechaPrimera] = useState(false);

  const [clienteTelefono, setClienteTelefono] = useState<string>('');
  const [clienteAdminName, setClienteAdminName] = useState<string>('');

  const [cotLoading, setCotLoading] = useState(false);
  const [cotError, setCotError] = useState<string | null>(null);
  const [cotHeaderData, setCotHeaderData] = useState<any>(null);
  const [cotItems, setCotItems] = useState<any[]>([]);

  const fmtMoney = (v: any) => {
    const n = Number(v || 0);
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
  };
  const fmtPercent = (v: any) => {
    const n = Number(v || 0);
    if (!isFinite(n) || n === 0) return '0%';
    return `${(n * 100).toFixed(0)}%`;
  };

  useEffect(() => {
    const fetchCot = async () => {
      if (activeTab !== 'cotizacion') return;
      if (!cotIdUpper) { setCotItems([]); setCotHeaderData(null); return; }
      try {
        setCotLoading(true); setCotError(null);
        const res = await fetch(`/api/candelario/cot?cotizacion=${encodeURIComponent(cotIdUpper)}`);
        const json = await res.json();
        if (!json.ok) throw new Error(json.message || 'Error al consultar cotización');
        const items = Array.isArray(json.data?.items) ? json.data.items : [];
        setCotHeaderData(json.data?.header || null);
        setCotItems(items);
      } catch (e: any) {
        setCotError(e.message || 'Error al consultar cotización');
      } finally {
        setCotLoading(false);
      }
    };
    fetchCot();
  }, [activeTab, cotIdUpper]);

  const [repFechaEnvio, setRepFechaEnvio] = useState<string>('');
  const [repCorreoInformes, setRepCorreoInformes] = useState<string>('');
  const [repEnviadoPor, setRepEnviadoPor] = useState<string>('');
  const [repRevisadoPor, setRepRevisadoPor] = useState<string>('');
  const [repEnviadoPorName, setRepEnviadoPorName] = useState<string>('');
  const [repRevisadoPorName, setRepRevisadoPorName] = useState<string>('');
  const [repDocStatus, setRepDocStatus] = useState<boolean | null>(null);
  const [repAnotaciones, setRepAnotaciones] = useState<string>('');
  const [repLoading, setRepLoading] = useState<boolean>(false);
  const [repDirty, setRepDirty] = useState<boolean>(false);
  const [repEditing, setRepEditing] = useState<boolean>(false);
  const [firmas, setFirmas] = useState<Array<{ id: string; c_sig_name: string }>>([]);
  const [repReports, setRepReports] = useState<Array<{ id: string; name: string; url: string; path?: string }>>([]);
  const [repUploading, setRepUploading] = useState<boolean>(false);
  const [repPreviewUrl, setRepPreviewUrl] = useState<string | null>(null);

  const [comercialFiles, setComercialFiles] = useState<Array<{ id: string; name: string; url: string; path?: string }>>([]);
  const [comercialUploading, setComercialUploading] = useState<boolean>(false);
  const [comercialPreviewUrl, setComercialPreviewUrl] = useState<string | null>(null);
  const comercialFileInputRef = useRef<HTMLInputElement>(null);
  const [repHoraFin, setRepHoraFin] = useState<string>('');
  const [repDuracion, setRepDuracion] = useState<string>('');
  const [repHoraFinISO, setRepHoraFinISO] = useState<string>('');
  const [repHoraFinDate, setRepHoraFinDate] = useState<string>('');
  const [repHoraFinTime, setRepHoraFinTime] = useState<string>('');
  const [srvCorreoInformes, setSrvCorreoInformes] = useState<string>('');
  const [srvCorreoFactura, setSrvCorreoFactura] = useState<string>('');
  const [srvCorreoCotizante, setSrvCorreoCotizante] = useState<string>('');
  const [srvRequiereEnvioInformes, setSrvRequiereEnvioInformes] = useState<string>('');
  const [cotDateCreated, setCotDateCreated] = useState<string>('');
  const [operarios, setOperarios] = useState<Array<{
    id: string;
    c_c_full_name: string;
    c_confirm?: string;
    c_funcion?: string;
    c_hora?: string;
    c_fecha?: string;
    c_bgcolor?: string;
    c_documento?: string;
  }>>([]);
  const [loadingOperarios, setLoadingOperarios] = useState(false);
  const [updatingColorIds, setUpdatingColorIds] = useState<Set<string>>(new Set());
  const [deletingOperarioIds, setDeletingOperarioIds] = useState<Set<string>>(new Set());
  const [addingOperarioIds, setAddingOperarioIds] = useState<Set<string>>(new Set());

  type PersonalItem = {
    id: string;
    c_c_full_name: string;
    c_fecha_primera_convocatoria?: string;
    c_hora_primera_convocatoria?: string;
    c_registro?: string;
    c_operario_sonido?: string;
    c_actas?: string;
    c_conexion?: string;
    c_asamblea_virtual?: string;
    c_soporte?: string;
  };

  const [perNombre, setPerNombre] = useState<string>('');
  const [perFuncion, setPerFuncion] = useState<string>('');
  const [perFecha, setPerFecha] = useState<string>('');
  const [perHora, setPerHora] = useState<string>('');
  const [perLimit, setPerLimit] = useState<number>(100);
  const [perLoading, setPerLoading] = useState<boolean>(false);
  const [perError, setPerError] = useState<string>('');
  const [perResults, setPerResults] = useState<PersonalItem[]>([]);
  const [perSelectedFuncion, setPerSelectedFuncion] = useState<Record<string, string>>({});
  const [perAutoQueried, setPerAutoQueried] = useState<boolean>(false);
  const [perSummary, setPerSummary] = useState<null | {
    required: Partial<Record<'sonido' | 'registro' | 'virtual' | 'soporte' | 'conexion' | 'actas' | 'conductor', number>>,
    scheduled: Partial<Record<'sonido' | 'registro' | 'virtual' | 'soporte' | 'conexion' | 'actas' | 'conductor', number>>
  }>(null);
  const perSearchTimeoutRef = useRef<number | null>(null);

  const [waOpen, setWaOpen] = useState<boolean>(false);

  type RoleKey = 'sonido' | 'registro' | 'virtual' | 'soporte' | 'conexion' | 'actas' | 'conductor';

  const getSummaryClasses = (req: number, sch: number) => {
    if (!req) return {
      box: 'border-border bg-muted/20 dark:bg-muted/30',
      count: 'text-foreground',
    };
    if (sch >= req) return {
      box: 'border-emerald-200 bg-emerald-50 dark:bg-emerald-900/40 dark:border-emerald-500/70',
      count: 'text-emerald-700 dark:text-emerald-300',
    };
    if (sch > 0) return {
      box: 'border-amber-200 bg-amber-50 dark:bg-amber-900/40 dark:border-amber-500/70',
      count: 'text-amber-700 dark:text-amber-300',
    };
    return {
      box: 'border-rose-200 bg-rose-50 dark:bg-rose-900/40 dark:border-rose-500/70',
      count: 'text-rose-700 dark:text-rose-300',
    };
  };

  React.useEffect(() => {
    const d = extractPrimeraConvocatoria(event);
    if (d && !perFecha) {
      const [yyyy, mm, dd] = diaColombia(d).split('-');
      setPerFecha(`${dd}-${mm}-${yyyy}`);
    }
  }, [event, perFecha]);

  const fetchPersonal = React.useCallback(async () => {
    try {
      setPerLoading(true);
      setPerError('');
      const params = new URLSearchParams();
      if (perNombre) params.set('nombre', perNombre);
      if (perFecha) params.set('fecha', perFecha);
      if (perFuncion) params.set('funcion', perFuncion);
      if (perLimit) params.set('limit', String(perLimit));
      const res = await fetch(`/api/candelario/personal?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const arr = Array.isArray(json?.data) ? json.data : [];
      setPerResults(arr);
    } catch (e: any) {
      setPerError('No se pudo cargar el personal.');
      setPerResults([]);
    } finally {
      setPerLoading(false);
    }
  }, [perNombre, perFecha, perFuncion, perLimit]);

  React.useEffect(() => {
    if (perSearchTimeoutRef.current !== null) {
      window.clearTimeout(perSearchTimeoutRef.current);
    }

    if (!perNombre && !perFuncion && !perFecha) {
      return;
    }

    perSearchTimeoutRef.current = window.setTimeout(() => {
      fetchPersonal();
    }, 200);

    return () => {
      if (perSearchTimeoutRef.current !== null) {
        window.clearTimeout(perSearchTimeoutRef.current);
      }
    };
  }, [perNombre, perFuncion, perFecha, fetchPersonal]);

  React.useEffect(() => {
    if (!perAutoQueried && !perLoading && !perError && perResults.length === 0 && perFecha) {
      setPerAutoQueried(true);
      fetchPersonal();
    }
  }, [perFecha, perAutoQueried, perLoading, perError, perResults.length, fetchPersonal]);

  const refreshOperarios = React.useCallback(async () => {
    try {
      if (!cotRaw) { setOperarios([]); return; }
      setLoadingOperarios(true);
      const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
      try {
        const rs = await fetch(`/api/candelario/personal/summary?cot=${encodeURIComponent(id)}`, { cache: 'no-store' });
        if (rs.ok) {
          const js = await rs.json();
          if (js?.ok) setPerSummary(js.data || null);
        }
      } catch { }
      const res = await fetch(`/api/candelario/operarios?cot=${encodeURIComponent(id)}`, { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      const arr = Array.isArray(json?.data) ? json.data : [];
      const norm = (s: string) => (s || '').replace(/\s+/g, ' ').trim().toUpperCase();
      const keyOf = (o: any) => `${norm(String(o.c_c_full_name || ''))}|${norm(String(o.c_funcion || ''))}`;
      const seen = new Set<string>();
      const unique: typeof arr = [];
      for (const o of arr) {
        const k = keyOf(o);
        if (!seen.has(k)) { seen.add(k); unique.push(o); }
      }
      setOperarios(unique);
    } catch {
      setOperarios([]);
    } finally {
      setLoadingOperarios(false);
    }
  }, [cotRaw]);

  React.useEffect(() => {
    if (activeTab === 'roles' && !perSummary) {
      refreshOperarios();
    }
  }, [activeTab, perSummary, refreshOperarios]);

  const handleAgregarOperario = React.useCallback(async (item: PersonalItem, selectedFuncion?: string) => {
    try {
      setAddingOperarioIds(prev => new Set([...Array.from(prev), item.id]));
      const func = String(selectedFuncion || '').trim() ||
        (item.c_registro?.toLowerCase() === 'si' ? 'Registro' : '') ||
        (item.c_operario_sonido?.toLowerCase() === 'si' ? 'Sonido' : '') ||
        (item.c_actas?.toLowerCase() === 'si' ? 'Actas' : '') ||
        (item.c_conexion?.toLowerCase() === 'si' ? 'Conexion' : '') ||
        (item.c_asamblea_virtual?.toLowerCase() === 'si' ? 'Virtual' : '') ||
        (item.c_soporte?.toLowerCase() === 'si' ? 'Soporte' : '');
      if (!func) return;
      const payload = {
        cot: cotRaw,
        nombre: item.c_c_full_name,
        funcion: func,
        hora: item.c_hora_primera_convocatoria || '',
        fecha: item.c_fecha_primera_convocatoria || '',
        color: 'bg-white',
      };
      const res = await fetch('/api/candelario/operarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        if (res.status !== 409) throw new Error('No se pudo crear operario');
      }
      await refreshOperarios();
      try { await fetchPersonal(); } catch { }
    } catch (e) {} finally {
      setAddingOperarioIds(prev => { const n = new Set(prev); n.delete(item.id); return n; });
    }
  }, [cotRaw, refreshOperarios, fetchPersonal]);

  const handleDeleteOperario = React.useCallback(async (id: string) => {
    try {
      setDeletingOperarioIds(prev => new Set([...Array.from(prev), id]));
      const res = await fetch(`/api/candelario/operarios?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('No se pudo eliminar');
      await refreshOperarios();
      try { await fetchPersonal(); } catch { }
    } catch (e) {} finally {
      setDeletingOperarioIds(prev => {
        const n = new Set(prev); n.delete(id); return n;
      });
    }
  }, [refreshOperarios, fetchPersonal]);

  const syncHoraFinISO = (d: string, t: string) => {
    const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(d);
    const timeOk = /^\d{2}:\d{2}$/.test(t);
    if (dateOk && timeOk) {
      setRepHoraFinISO(`${d}T${t}`);
    } else {
      setRepHoraFinISO('');
    }
  };

  const observacionesLoadedRef = React.useRef(false);
  const checksLoadedRef = React.useRef(false);
  const docStatusManualRef = React.useRef(false);

  React.useEffect(() => {
    if (cotRaw) {
      getParticipantsCount(cotRaw);
    }
  }, [cotRaw, getParticipantsCount]);

  React.useEffect(() => {
    const loadConfirmacionInfo = async () => {
      if (!cotRaw) {
        setConfirmacionInfo({ confirmadoPor: null, fechaConfirmacion: null });
        return;
      }

      try {
        const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
        const response = await fetch(`/api/agendas-asesorias/cotizacion/${encodeURIComponent(id)}/confirmacion-info`);

        if (response.ok) {
          const data = await response.json();
          if (data.success) {
            if (data.data.confirmadoCalendario === 'si') {
              setConfirmacionInfo({
                confirmadoPor: data.data.confirmadoPor,
                fechaConfirmacion: data.data.fechaConfirmacion,
                comentario: data.data.comentario ?? null,
              });
            } else {
              setConfirmacionInfo({ confirmadoPor: null, fechaConfirmacion: null });
            }
          }
        } else {
          setConfirmacionInfo({ confirmadoPor: null, fechaConfirmacion: null });
        }
      } catch (error) {
        console.error('Error al cargar información de confirmación:', error);
        setConfirmacionInfo({ confirmadoPor: null, fechaConfirmacion: null });
      }
    };

    loadConfirmacionInfo();
  }, [cotRaw]);

  React.useEffect(() => {
    const loadCliente = async () => {
      try {
        if (!cotRaw) { setClienteTelefono(''); return; }
        const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
        const res = await fetch(`/api/candelario/cliente?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const tel = json?.data?.c_telefono_admin ?? '';
        const admin = json?.data?.c_nombre_admin ?? '';
        setClienteTelefono(tel ? String(tel) : '');
        setClienteAdminName(admin ? String(admin) : '');
      } catch { }
    };
    loadCliente();
  }, [cotRaw]);

  React.useEffect(() => {
    const loadOperarios = async () => {
      try {
        if (!cotRaw) { setOperarios([]); return; }
        setLoadingOperarios(true);
        const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
        const res = await fetch(`/api/candelario/operarios?cot=${encodeURIComponent(id)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const arr = Array.isArray(json?.data) ? json.data : [];
        setOperarios(arr);
      } catch {
        setOperarios([]);
      } finally {
        setLoadingOperarios(false);
      }
    };
    loadOperarios();
  }, [cotRaw]);

  React.useEffect(() => {
    const loadCot = async () => {
      try {
        if (!cotRaw) { setCotDateCreated(''); return; }
        const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
        const res = await fetch(`/api/candelario/cot?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const dc = json?.data?.dateCreated || '';
        setCotDateCreated(dc ? String(dc) : '');
      } catch { }
    };
    loadCot();
  }, [cotRaw]);

  React.useEffect(() => {
    const loadReport = async () => {
      if (!cotRaw) return;
      try {
        setRepLoading(true);
        const res = await fetch(`/api/candelario/reportes?id=${encodeURIComponent(cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`)}`);
        if (!res.ok) return;
        const json = await res.json();
        const data = json?.data || null;
        if (data) {
          const ddmmyyyy: string | null = data.c_fecha_envio || null;
          let yyyy_mm_dd = '';
          if (typeof ddmmyyyy === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(ddmmyyyy)) {
            const [dd, mm, yyyy] = ddmmyyyy.split('-');
            yyyy_mm_dd = `${yyyy}-${mm}-${dd}`;
          }
          setRepFechaEnvio(yyyy_mm_dd);
          setRepCorreoInformes(data.c_correo_envia_informes || '');
          setRepEnviadoPor(data.c_enviado_por || '');
          setRepRevisadoPor(data.c_revisado_por || '');
          setRepEnviadoPorName(data.enviadoPorName || '');
          setRepRevisadoPorName(data.revisadoPorName || '');
          let ds: any = data.c_doc_status;
          if (typeof ds === 'string') {
            const s = ds.trim().toLowerCase();
            if (s === '1' || s === 'true') ds = true;
            else if (s === '0' || s === 'false') ds = false;
            else ds = null;
          } else if (typeof ds === 'number') {
            ds = Boolean(ds);
          } else if (typeof ds !== 'boolean') {
            ds = null;
          }
          setRepDocStatus(ds as boolean | null);
          setRepAnotaciones(data.c_status_to_upload || '');
          try {
            const rawReports = (data as any).c_reports;
            let parsed: any = [];
            if (rawReports) {
              if (typeof rawReports === 'string') {
                try {
                  parsed = JSON.parse(rawReports);
                } catch {
                  const cleaned = rawReports
                    .replace(/[\u0000\u2028\u2029]/g, '')
                    .replace(/\r/g, '\n')
                    .trim();
                  parsed = JSON.parse(cleaned);
                }
              } else if (Array.isArray(rawReports)) {
                parsed = rawReports;
              }
            }
            if (Array.isArray(parsed)) {
              const withPaths = parsed.map((r: any) => ({
                id: String(r?.id ?? ''),
                name: String(r?.name ?? ''),
                url: String(r?.url ?? ''),
                path: (() => {
                  try {
                    const u = String(r?.url || '');
                    const marker = '/o/';
                    const idx = u.indexOf(marker);
                    if (idx >= 0) {
                      const rest = u.substring(idx + marker.length);
                      const pathEnc = rest.split('?')[0];
                      return decodeURIComponent(pathEnc);
                    }
                  } catch { }
                  return undefined;
                })(),
              }));
              setRepReports(withPaths);
            } else {
              setRepReports([]);
            }
          } catch {
            setRepReports([]);
          }
          setRepDirty(false);
          setRepEditing(false);
        } else {
          const meta: any = (event as any).meta || {};
          const d: any = meta?.fechaEnvio || null;
          const dt = d ? new Date(d) : null;
          const iso = dt && !isNaN(dt.getTime()) ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}` : '';
          setRepFechaEnvio(iso);
          setRepCorreoInformes(String(meta?.correoInformes || ''));
          setRepEnviadoPor(String(meta?.enviadoPor || ''));
          setRepRevisadoPor(String(meta?.revisadoPor || ''));
          setRepEnviadoPorName('');
          setRepRevisadoPorName('');
          setRepDocStatus(null);
          setRepAnotaciones(String(meta?.anotaciones || ''));
          setRepReports([]);
          setRepDirty(false);
        }
        try {
          const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
          const r2 = await fetch(`/api/candelario/servicio?id=${encodeURIComponent(id)}`);
          if (r2.ok) {
            const j2 = await r2.json();
            const fin = j2?.data?.c_hora_finalizacion_asamblea || '';
            setRepHoraFin(fin || '');
            const correoInf = j2?.data?.c_correo_envia_informes || '';
            const correoFac = j2?.data?.c_correo_envia_factura || '';
            const correoCot = j2?.data?.c_correo_cotizante || '';
            const requiereEnvioInformes = j2?.data?.c_requiere_envio_informes || '';
            setSrvCorreoInformes(correoInf ? String(correoInf) : '');
            setSrvCorreoFactura(correoFac ? String(correoFac) : '');
            setSrvCorreoCotizante(correoCot ? String(correoCot) : '');
            setSrvRequiereEnvioInformes(requiereEnvioInformes ? String(requiereEnvioInformes) : '');
            if (fin) {
              const m2 = fin.match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})\s*(am|pm)$/i);
              if (m2) {
                const [_, dd, mm, yyyy, hh, min, ap] = m2;
                let H = parseInt(hh, 10) % 12;
                if (/pm/i.test(ap)) H += 12;
                const iso = `${yyyy}-${mm}-${dd}T${String(H).padStart(2, '0')}:${min}`;
                setRepHoraFinISO(iso);
                setRepHoraFinDate(`${yyyy}-${mm}-${dd}`);
                setRepHoraFinTime(`${String(H).padStart(2, '0')}:${min}`);
              } else {
                setRepHoraFinISO('');
                setRepHoraFinDate('');
                setRepHoraFinTime('');
              }
            } else {
              setRepHoraFinISO('');
              setRepHoraFinDate('');
              setRepHoraFinTime('');
            }
            if (fin && event.start) {
              const m = fin.match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})\s*(am|pm)$/i);
              if (m) {
                const [_, dd, mm, yyyy, hh, min, ap] = m;
                let H = parseInt(hh, 10) % 12;
                if (/pm/i.test(ap)) H += 12;

                const end = fechaColombia(Number(yyyy), Number(mm), Number(dd), H, Number(min));
                const start = new Date(event.start);

                const diff = end.getTime() - start.getTime();
                if (diff > 0) {
                  const mins = Math.round(diff / 60000);
                  const h = Math.floor(mins / 60);
                  const m2 = mins % 60;
                  setRepDuracion(`${h}h ${m2}m`);
                } else {
                  setRepDuracion('—');
                }
              } else {
                setRepDuracion('—');
              }
            } else {
              setRepDuracion('—');
            }
          }
        } catch { }
      } catch (e) {
        console.warn('No se pudieron cargar reportes:', e);
      } finally {
        setRepLoading(false);
      }
    };
    loadReport();
  }, [cotRaw]);

  React.useEffect(() => {
    const loadComercialFiles = async () => {
      if (!cotRaw) return;
      try {
        const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
        const res = await fetch(`/api/candelario/comercial-files?id=${encodeURIComponent(id)}`);
        if (!res.ok) return;
        const json = await res.json();
        const data = json?.data || null;
        const raw = data?.c_files;

        let parsed: any = [];
        if (raw) {
          if (typeof raw === 'string') {
            try {
              parsed = JSON.parse(raw);
            } catch {
              const cleaned = String(raw)
                .replace(/[\u0000\u2028\u2029]/g, '')
                .replace(/\r/g, '\n')
                .trim();
              parsed = JSON.parse(cleaned);
            }
          } else if (Array.isArray(raw)) {
            parsed = raw;
          }
        }

        if (Array.isArray(parsed)) {
          const withPaths = parsed.map((r: any) => ({
            id: String(r?.id ?? ''),
            name: String(r?.name ?? ''),
            url: String(r?.url ?? ''),
            path: (() => {
              try {
                const u = String(r?.url || '');
                const marker = '/o/';
                const idx = u.indexOf(marker);
                if (idx >= 0) {
                  const rest = u.substring(idx + marker.length);
                  const pathEnc = rest.split('?')[0];
                  return decodeURIComponent(pathEnc);
                }
              } catch { }
              return undefined;
            })(),
          }));
          setComercialFiles(withPaths);
        } else {
          setComercialFiles([]);
        }
      } catch {
        setComercialFiles([]);
      }
    };

    loadComercialFiles();
  }, [cotRaw]);

  React.useEffect(() => {
    const loadFirmas = async () => {
      if (!repEditing) return;
      try {
        const res = await fetch('/api/candelario/firmas', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        setFirmas(Array.isArray(json?.data) ? json.data : []);
      } catch (e) {
        console.warn('No se pudieron cargar firmas:', e);
      }
    };

    loadFirmas();
  }, [repEditing]);

  React.useEffect(() => {
    const loadObservaciones = async () => {
      if (!cotRaw || observacionesLoadedRef.current) return;

      observacionesLoadedRef.current = true;

      try {
        const response = await fetch(`/api/candelario/observaciones?cotizacion=${encodeURIComponent(cotRaw)}`);
        if (response.ok) {
          const result = await response.json();
          if (result.success && result.observaciones !== undefined) {
            setObservaciones(result.observaciones);
            setTempObservaciones(result.observaciones);
          }
        }
      } catch (error) {
        console.error('Error al cargar observaciones:', error);
        observacionesLoadedRef.current = false;
      }
    };

    loadObservaciones();
  }, [cotRaw]);

  useEffect(() => {
    async function loadChecks() {
      if (!persistKeyU || checksLoadedRef.current) return;

      checksLoadedRef.current = true;

      try {
        const res = await fetch(`/api/candelario/checks?keys=${encodeURIComponent(persistKeyU)}`);
        if (!res.ok) {
          checksLoadedRef.current = false;
          return;
        }
        const json = await res.json();
        setChecks(json?.data?.[persistKeyU] || {});
      } catch (error) {
        console.error('Error al cargar checks:', error);
        checksLoadedRef.current = false;
      }
    }
    loadChecks();
  }, [persistKeyU]);

  const markModal = async (key: string) => {
    if (!persistKeyU || !checks || (checks as any)[key]) return;
    try {
      const res = await fetch('/api/candelario/checks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: persistKeyU, updates: { [key]: true } }),
      });
      if (!res.ok) return;
      const json = await res.json();
      setChecks((prev) => ({ ...(prev || {}), [key]: true }));
      if (key === 'informeAprobacion' && repDocStatus !== true && !docStatusManualRef.current) {
        setRepDocStatus(true);
        setRepDirty(true);
        try {
          if (cotRaw) {
            const id = cotRaw.toUpperCase().startsWith('COT-')
              ? cotRaw.toUpperCase()
              : `COT-${cotRaw.toUpperCase()}`;
            fetch('/api/candelario/reportes', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, docStatus: true }),
            }).catch(() => { });
          }
        } catch { }
      }
      try { window.dispatchEvent(new CustomEvent('candelario:checks-updated', { detail: { key: persistKeyU, updates: { [key]: true } } })); } catch { }
    } catch { }
  };

  const unmarkInformeAprobacionModal = async () => {
    if (!persistKeyU || !checks || !(checks as any)?.informeAprobacion) return;
    try {
      const res = await fetch('/api/candelario/checks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: persistKeyU, updates: { informeAprobacion: false } }),
      });
      if (!res.ok) return;
      await res.json();
      setChecks((prev) => ({ ...(prev || {}), informeAprobacion: false }));
      try {
        window.dispatchEvent(
          new CustomEvent('candelario:checks-updated', {
            detail: { key: persistKeyU, updates: { informeAprobacion: false } },
          })
        );
      } catch { }
    } catch { }
  };

  React.useEffect(() => {
    if (!persistKeyU) return;

    if (repDocStatus === true) {
      if (!docStatusManualRef.current && !(checks as any)?.informeAprobacion) {
        markModal('informeAprobacion');
      }
    } else if (repDocStatus === false) {
      if ((checks as any)?.informeAprobacion) {
        unmarkInformeAprobacionModal();
      }
    }
  }, [repDocStatus, persistKeyU, (checks as any)?.informeAprobacion]);

  React.useEffect(() => {
    if (!persistKeyU || !cotRaw || docStatusManualRef.current) return;
    const ia = (checks as any)?.informeAprobacion;
    if (ia === true && repDocStatus !== true) {
      setRepDocStatus(true);
      setRepDirty(true);
      try {
        const id = cotRaw.toUpperCase().startsWith('COT-')
          ? cotRaw.toUpperCase()
          : `COT-${cotRaw.toUpperCase()}`;
        fetch('/api/candelario/reportes', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, docStatus: true }),
        }).catch(() => { });
      } catch { }
    }
  }, [persistKeyU, cotRaw, (checks as any)?.informeAprobacion, repDocStatus]);

  const handleEditObservaciones = () => {
    setTempObservaciones(observaciones);
    setIsEditingObservaciones(true);
  };

  const handleSaveObservaciones = async () => {
    try {
      if (!cotRaw) {
        console.error('No hay cotización disponible');
        return;
      }

      const response = await fetch('/api/candelario/observaciones', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cotizacion: cotRaw,
          observaciones: tempObservaciones,
        }),
      });

      if (!response.ok) {
        throw new Error('Error al guardar observaciones');
      }

      const result = await response.json();

      setObservaciones(tempObservaciones);
      setIsEditingObservaciones(false);
    } catch (error) {
      console.error('Error al guardar observaciones:', error);
      alert('Error al guardar las observaciones. Por favor, intenta nuevamente.');
    }
  };

  const handleUploadReports = async (files: FileList | null) => {
    if (!files || files.length === 0 || !cotRaw) return;
    setRepUploading(true);
    try {
      const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
      const folder = `Reports/${id}/`;
      const added: Array<{ id: string; name: string; url: string; path?: string }> = [];
      for (const file of Array.from(files)) {
        const fid = `${Date.now()}_${file.name}`;
        const path = folder + fid;
        const ref = storageRef(storage, path);
        await uploadBytes(ref, file);
        const url = await getDownloadURL(ref);
        added.push({ id: fid, name: file.name, url, path });
      }
      setRepReports(prev => [...prev, ...added]);
      setRepDirty(true);
    } catch (e) {
      console.error('Error subiendo archivos de reportes:', e);
      alert('No se pudieron subir algunos archivos.');
    } finally {
      setRepUploading(false);
    }
  };

  const handleRemoveReport = async (item: { id: string; name: string; url: string; path?: string }) => {
    try {
      const path = item.path || (() => {
        try {
          const marker = '/o/';
          const idx = item.url.indexOf(marker);
          if (idx >= 0) {
            const rest = item.url.substring(idx + marker.length);
            const pathEnc = rest.split('?')[0];
            return decodeURIComponent(pathEnc);
          }
        } catch { }
        return '';
      })();
      if (path) {
        const ref = storageRef(storage, path);
        await deleteObject(ref).catch(() => { });
      }
    } finally {
      setRepReports(prev => prev.filter((x) => x !== item));
      setRepDirty(true);
    }
  };

  const persistComercialFiles = React.useCallback(async (nextFiles: Array<{ id: string; name: string; url: string; path?: string }>) => {
    if (!cotRaw) return;
    try {
      const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
      await fetch('/api/candelario/comercial-files', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, files: nextFiles }),
      });
    } catch { }
  }, [cotRaw]);

  const handleUploadComercialFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !cotRaw) return;
    setComercialUploading(true);
    try {
      const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
      const folder = `Comercial/${id}/`;
      const added: Array<{ id: string; name: string; url: string; path?: string }> = [];

      const allowed = Array.from(files).filter((f) => {
        const n = (f.name || '').toLowerCase();
        if (f.type === 'application/pdf') return true;
        if (f.type?.startsWith('image/')) return true;
        if (/\.pdf$/i.test(n)) return true;
        if (/\.(png|jpg|jpeg|gif|webp|bmp|tiff)$/i.test(n)) return true;
        return false;
      });

      for (const file of allowed) {
        const fid = `${Date.now()}_${file.name}`;
        const path = folder + fid;
        const ref = storageRef(storage, path);
        await uploadBytes(ref, file);
        const url = await getDownloadURL(ref);
        added.push({ id: fid, name: file.name, url, path });
      }

      const next = [...comercialFiles, ...added];
      setComercialFiles(next);
      await persistComercialFiles(next);
    } catch (e) {
      console.error('Error subiendo archivos comerciales:', e);
      alert('No se pudieron subir algunos archivos.');
    } finally {
      setComercialUploading(false);
    }
  };

  const handleRemoveComercialFile = async (item: { id: string; name: string; url: string; path?: string }) => {
    try {
      const path = item.path || (() => {
        try {
          const marker = '/o/';
          const idx = item.url.indexOf(marker);
          if (idx >= 0) {
            const rest = item.url.substring(idx + marker.length);
            const pathEnc = rest.split('?')[0];
            return decodeURIComponent(pathEnc);
          }
        } catch { }
        return '';
      })();
      if (path) {
        const ref = storageRef(storage, path);
        await deleteObject(ref).catch(() => { });
      }
    } finally {
      const next = comercialFiles.filter((x) => x !== item);
      setComercialFiles(next);
      await persistComercialFiles(next);
    }
  };

  const handleSaveReportes = async () => {
    try {
      if (!cotRaw) return;
      setRepLoading(true);
      const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
      const body = {
        id,
        recordId: (event as any).meta?.recordId || (event as any).meta?.assemblyId || null,
        correoInformes: repCorreoInformes || null,
        enviadoPor: repEnviadoPor || null,
        revisadoPor: repRevisadoPor || null,
        anotaciones: repAnotaciones || null,
        fechaEnvio: repFechaEnvio || null,
        docStatus: repDocStatus,
        reports: repReports,
      } as any;

      const res = await fetch('/api/candelario/reportes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Error al guardar reportes');
      try { await res.json(); } catch { }

      if (repHoraFinISO) {
        try {
          const resSrv = await fetch('/api/candelario/servicio', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, horaFinISO: repHoraFinISO }),
          });
          if (resSrv.ok) {
            const j = await resSrv.json().catch(() => null);
            const fin = j?.data?.c_hora_finalizacion_asamblea || null;
            if (fin) setRepHoraFin(fin);
          }
        } catch { }
      }

      try {
        const getRes = await fetch(`/api/candelario/reportes?id=${encodeURIComponent(id)}`);
        if (getRes.ok) {
          const json = await getRes.json();
          const data = json?.data || null;
          if (data) {
            const ddmmyyyy: string | null = data.c_fecha_envio || null;
            let yyyy_mm_dd = '';
            if (typeof ddmmyyyy === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(ddmmyyyy)) {
              const [dd, mm, yyyy] = ddmmyyyy.split('-');
              yyyy_mm_dd = `${yyyy}-${mm}-${dd}`;
            }
            setRepFechaEnvio(yyyy_mm_dd);
            setRepCorreoInformes(data.c_correo_envia_informes || '');
            setRepEnviadoPor(data.c_enviado_por || '');
            setRepRevisadoPor(data.c_revisado_por || '');
            setRepEnviadoPorName(data.enviadoPorName || '');
            setRepRevisadoPorName(data.revisadoPorName || '');
            let ds: any = data.c_doc_status;
            if (typeof ds === 'string') {
              const s = ds.trim().toLowerCase();
              ds = s === '1' || s === 'true' ? true : s === '0' || s === 'false' ? false : null;
            } else if (typeof ds === 'number') {
              ds = Boolean(ds);
            } else if (typeof ds !== 'boolean') {
              ds = null;
            }
            setRepDocStatus(ds as boolean | null);
            setRepAnotaciones(data.c_status_to_upload || '');
            try {
              const rawReports = (data as any).c_reports;
              let parsed: any = [];
              if (rawReports) {
                if (typeof rawReports === 'string') {
                  try { parsed = JSON.parse(rawReports); } catch { parsed = []; }
                } else if (Array.isArray(rawReports)) {
                  parsed = rawReports;
                }
              }
              if (Array.isArray(parsed)) {
                const withPaths = parsed.map((r: any) => ({
                  id: String(r?.id ?? ''),
                  name: String(r?.name ?? ''),
                  url: String(r?.url ?? ''),
                  path: (() => {
                    try {
                      const u = String(r?.url || '');
                      const marker = '/o/';
                      const idx = u.indexOf(marker);
                      if (idx >= 0) {
                        const rest = u.substring(idx + marker.length);
                        const pathEnc = rest.split('?')[0];
                        return decodeURIComponent(pathEnc);
                      }
                    } catch { }
                    return undefined;
                  })(),
                }));
                setRepReports(withPaths);
              }
            } catch { }
          }
        }
      } catch { }
      try {
        if (repHoraFinISO && event.start) {
          const m = repHoraFinISO.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
          if (m) {
            const [_, yyyy, mm, dd, HH, MM] = m;

            const end = fechaColombia(Number(yyyy), Number(mm), Number(dd), Number(HH), Number(MM));
            const start = new Date(event.start);

            const diff = end.getTime() - start.getTime();

            if (diff > 0) {
              const mins = Math.round(diff / 60000);
              const h = Math.floor(mins / 60);
              const m2 = mins % 60;
              setRepDuracion(`${h}h ${m2}m`);
            } else {
              setRepDuracion('—');
            }
          }
        }
      } catch { }

      setRepDirty(false);
      setRepEditing(false);
    } catch (e) {
      console.error('Error en Reportes:', e);
      alert('No se pudo guardar la sección de reportes.');
    } finally {
      setRepLoading(false);
    }
  };

  const handleCancelObservaciones = () => {
    setTempObservaciones(observaciones);
    setIsEditingObservaciones(false);
  };

  const TIME_ZONE = 'America/Bogota';
  const fmtDate = (d?: string | Date | null) => {
    if (!d) return '—';
    const dt = typeof d === 'string' ? new Date(d) : d;
    if (isNaN(dt.getTime())) return '—';
    const datePart = dt.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE });
    const timePart = dt.toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TIME_ZONE });
    return `${datePart}, ${timePart}`;
  };
  const fmtBool = (v: any) => {
    if (v === null || v === undefined || v === '') return '—';
    const s = String(v).trim().toLowerCase();
    const truthy = ['1', 'true', 'sí', 'si', 'yes', 'y', 'x', 'ok'];
    const falsy = ['0', 'false', 'no', 'n'];
    if (truthy.includes(s)) return 'Sí';
    if (falsy.includes(s)) return 'No';
    return capitalizeFirst(String(v));
  };
  const fmtText = (v: any) => (v === null || v === undefined || String(v).trim() === '' ? '—' : String(v));
  const fmtDateOnly = (d?: string | null) => {
    if (!d) return '—';
    const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      const [, yyyy, mm, dd] = m;
      return `${dd}/${mm}/${yyyy}`;
    }
    return String(d);
  };

  const fmtDateOnlyFromDate = (d?: Date | string | null) => {
    if (!d) return '—';
    const dt = typeof d === 'string' ? new Date(d) : d;
    if (isNaN(dt.getTime())) return '—';
    return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TIME_ZONE }).format(dt);
  };

  const fmtEventDate = (e: CandelarioEvent) => {
    const d = extractPrimeraConvocatoria(e) || (e.start ? new Date(e.start) : null);
    if (!d) return '—';
    const datePart = d.toLocaleDateString('es-ES', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
    const lt = (e as any).meta?.localTime as string | undefined;
    const toAmPm = (hhmm: string) => {
      const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
      if (!m) return hhmm;
      let h = parseInt(m[1], 10);
      const mins = m[2];
      const ap = h >= 12 ? 'PM' : 'AM';
      h = h % 12; if (h === 0) h = 12;
      return `${h}:${mins} ${ap}`;
    };
    const timePart = lt ? toAmPm(lt) : d.toLocaleTimeString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true });
    return `${datePart}, ${timePart}`;
  };

  const horasExtras = React.useMemo(() => {
    try {
      if (!repHoraFinISO || !event?.start) return 0;

      const m = repHoraFinISO.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
      if (!m) return 0;

      const [, yyyy, mm, dd, HH, MM] = m;

      const end = fechaColombia(Number(yyyy), Number(mm), Number(dd), Number(HH), Number(MM));
      const start = new Date(event.start);

      const diffMin = Math.round((end.getTime() - start.getTime()) / 60000);
      const excedente = diffMin - 300;

      if (excedente <= 0) return 0;

      const horas = Math.floor(excedente / 60);
      const rem = excedente % 60;
      let extra = horas;
      if (rem >= 36) extra += 1;
      else if (rem >= 12) extra += 0.5;

      return extra;
    } catch { return 0; }
  }, [repHoraFinISO, event?.start]);

  const extractHoraLlegada = (e: CandelarioEvent): string => {
    const meta: any = (e as any).meta || {};
    const candidates = [
      meta?.horaLlegada,
      meta?.c_hora_llegada,
      meta?.hora_llegada,
    ].filter(Boolean);
    const raw = candidates[0];
    if (!raw) return 'Por confirmar';
    return String(raw);
  };

  const mapOperarioBg = (bg?: string) => {
    const key = String(bg || '').trim();
    const whitelist: Record<string, string> = {
      'bg-white': 'bg-white dark:bg-[#1B1B1E]',
      'bg-green-200': 'bg-green-200 dark:bg-[#1B1B1E]',
      'bg-blue-200': 'bg-blue-200 dark:bg-[#1B1B1E]',
      'bg-yellow-200': 'bg-yellow-200 dark:bg-[#1B1B1E]',
      'bg-red-200': 'bg-red-200 dark:bg-[#1B1B1E]',
      '': '',
    };
    return whitelist[key] ?? '';
  };

  const allowedColors: { value: string; label: string }[] = [
    { value: 'bg-white', label: 'Sin color' },
    { value: 'bg-green-200', label: 'Pagado' },
    { value: 'bg-blue-200', label: 'Paga Transporte' },
    { value: 'bg-yellow-200', label: 'Amarillo - ?' },
    { value: 'bg-red-200', label: 'No Asistio' },
  ];

  const normName = (n?: string) => String(n || '').replace(/\s+/g, ' ').trim().toUpperCase();
  const normalizeFuncion = (f?: string) => {
    const s = String(f || '').trim().toLowerCase();
    if (/^conexi[óo]n$/.test(s)) return 'CONEXION';
    if (s === 'acta' || s === 'actas') return 'ACTAS';
    return s.toUpperCase();
  };
  const scheduledPairs = React.useMemo(() => {
    const set = new Set<string>();
    operarios.forEach(o => set.add(`${normName(o.c_c_full_name)}|${normalizeFuncion(o.c_funcion)}`));
    return set;
  }, [operarios]);
  const isPersonalAlreadyScheduled = React.useCallback((p: PersonalItem) => {
    const funcs: string[] = [];
    if ((p.c_registro || '').toLowerCase() === 'si') funcs.push('REGISTRO');
    if ((p.c_operario_sonido || '').toLowerCase() === 'si') funcs.push('SONIDO');
    if ((p.c_actas || '').toLowerCase() === 'si') funcs.push('ACTAS');
    if ((p.c_conexion || '').toLowerCase() === 'si') funcs.push('CONEXION');
    if ((p.c_asamblea_virtual || '').toLowerCase() === 'si') funcs.push('VIRTUAL');
    if ((p.c_soporte || '').toLowerCase() === 'si') funcs.push('SOPORTE');
    return funcs.some(f => scheduledPairs.has(`${normName(p.c_c_full_name)}|${f}`));
  }, [scheduledPairs]);

  const mapFuncionIcon = (funcion?: string): React.ComponentType<{ className?: string }> | null => {
    const f = String(funcion || '').trim().toLowerCase();
    if (!f) return null;
    if (f === 'registro') return IdCard;
    if (f === 'sonido') return Volume2;
    if (f === 'actas' || f === 'acta') return FileText;
    if (f === 'soporte') return Wrench;
    if (f === 'virtual') return Monitor;
    if (f === 'conexion' || f === 'conexión') return LinkIcon;
    return null;
  };

  const handleChangeOperarioColor = async (opId: string, color: string) => {
    setOperarios(prev => prev.map(op => op.id === opId ? { ...op, c_bgcolor: color } : op));
    setUpdatingColorIds(prev => new Set([...Array.from(prev), opId]));
    try {
      await fetch('/api/candelario/operarios', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: opId, color }),
      });
    } catch (e) {
      try {
        const idCot = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
        const res = await fetch(`/api/candelario/operarios?cot=${encodeURIComponent(idCot)}`, { cache: 'no-store' });
        const json = await res.json();
        const arr = Array.isArray(json?.data) ? json.data : [];
        setOperarios(arr);
      } catch { }
    } finally {
      setUpdatingColorIds(prev => { const s = new Set(prev); s.delete(opId); return s; });
    }
  };

  const InfoField: React.FC<{ label: React.ReactNode; value: React.ReactNode }> = ({ label, value }) => (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );

  const CheckBadge: React.FC<{
    label: string;
    checked: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    disabled?: boolean;
  }> = ({ label, checked, onClick, icon, disabled = false }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors pointer-coarse:min-h-11
        ${disabled
          ? checked
            ? 'bg-green-100 text-green-800 border border-green-200 cursor-not-allowed'
            : 'bg-gray-100 text-gray-600 border border-gray-200 cursor-not-allowed'
          : checked
            ? 'bg-green-100 text-green-800 border border-green-200 cursor-not-allowed'
            : 'bg-muted hover:bg-muted/80 text-foreground border border-border hover:border-primary/50'
        }
      `}
    >
      {icon}
      <span>{label}</span>
      {checked && <span className="text-green-600">✓</span>}
    </button>
  );

  const TabButton = ({ id, label, isActive, onClick }: { id: string; label: string; isActive: boolean; onClick: () => void }) => (
    <button
      ref={isActive ? pestanaActivaRef : undefined}
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors pointer-coarse:min-h-11 movil-md:shrink-0 movil-md:whitespace-nowrap pointer-coarse:shrink-0 pointer-coarse:whitespace-nowrap ${isActive
        ? 'bg-muted/50 border-primary text-foreground'
        : 'bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
        }`}
    >
      {label}
    </button>
  );

  const getCotLink = () => {
    const meta: any = (event as any).meta || {};
    return (
      meta?.cotUrl ||
      meta?.quoteUrl ||
      meta?.cot_link ||
      meta?.link ||
      ''
    ) as string;
  };

  const handleSaveFechaPrimera = async () => {
    if (!tempFechaPrimera || !cotIdUpper) return;

    try {
      setSavingFechaPrimera(true);

      const response = await fetch('/api/candelario/servicio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cotIdUpper,
          primeraConvocatoriaISO: tempFechaPrimera
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Error al actualizar fecha');
      }

      const result = await response.json();
      if (result.ok) {
        const updatedEvent = { ...event };
        if (!updatedEvent.meta) updatedEvent.meta = {};
        updatedEvent.meta.primeraConvocatoria = result.data.c_fecha_primera_convocatoria;
        updatedEvent.meta.fechaPrimeraConvocatoria = result.data.c_fecha_primera_convocatoria;

        window.dispatchEvent(new CustomEvent('candelario:event-updated', {
          detail: { event: updatedEvent, field: 'primeraConvocatoria' }
        }));

        setIsEditingFechaPrimera(false);
        setTempFechaPrimera('');
      } else {
        throw new Error(result.message || 'Error al actualizar fecha');
      }
    } catch (error: any) {
      console.error('Error guardando fecha primera convocatoria:', error);
      alert('Error al guardar la fecha: ' + error.message);
    } finally {
      setSavingFechaPrimera(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-card text-foreground border-2 shadow-2xl w-full ${serviceBorderClass(event.serviceType)} flex flex-col transition-all duration-300 ${isExpanded ? "max-w-none max-h-none h-full rounded-none" : "max-w-7xl max-h-[90vh] rounded-xl"} hoja:h-dvh hoja:max-h-none hoja:min-h-0 hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto`}>

        <div className={`${serviceAccentBg(event.serviceType)} text-white p-6 rounded-t-xl hoja:rounded-none hoja:px-4 hoja:py-3`}>
          <div className="flex items-start justify-between movil-md:flex-wrap movil-md:items-center pointer-coarse:gap-3 movil-md:gap-2">
            <div className="space-y-2 pointer-coarse:min-w-0 movil-md:contents movil-md:space-y-0">
              <div className="flex items-center gap-3 pointer-coarse:flex-wrap movil-md:contents">
                {(() => { const { Icon } = serviceIcon(event.serviceType); return <Icon className="w-6 h-6 text-white movil-md:-order-3 movil-md:shrink-0" />; })()}
                <h4 className="text-xl font-bold movil-md:-order-3 movil-md:flex-1 movil-md:min-w-0 movil-md:break-words">
                  {capitalizeFirst(event.serviceType) || 'Evento'} | {cot}
                </h4>
                <button
                  onClick={async () => {
                    if (!cot) return;
                    try { await navigator.clipboard.writeText(cot); setCotCopied(true); setTimeout(() => setCotCopied(false), 2000); } catch { }
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-sm transition-colors border border-white/20 ${cot ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white/5 text-white/60 cursor-not-allowed'} pointer-coarse:min-h-11 movil-md:px-3`}
                  title={cot ? (cotCopied ? 'Copiado' : 'Copiar número') : 'Número no disponible'}
                  aria-label="Copiar número"
                  disabled={!cot}
                >
                  <Copy className="w-4 h-4" />
                  <span className="hidden sm:inline movil:inline">{cotCopied ? 'Copiado' : 'Copiar'}</span>
                </button>
                <ConfirmarInformesBoton
                  estado={informesEstado}
                  cargado={isInformesLoaded(persistKeyU)}
                />
              </div>
              <div className="flex items-center gap-1 text-white/90 movil-md:-order-1 movil-md:basis-full movil-md:text-sm">
                <CalendarCheck className="w-4 h-4" />
                <span>{fmtEventDate(event)}</span>
              </div>
              <div className="flex items-center gap-1 text-white/90 movil-md:-order-1 movil-md:basis-full movil-md:text-sm">
                <Building2 className="w-4 h-4" />
                <span>{mainNoCot || main}</span>
              </div>
              {(event.meta as any)?.nit && (
                <div className="flex items-center gap-1 text-white/90 movil-md:-order-1 movil-md:basis-full movil-md:text-sm">
                  <IdCard className="w-4 h-4" />
                  <span>NIT: {(event.meta as any).nit}</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 pointer-coarse:flex-wrap pointer-coarse:justify-end movil-md:contents">
              {(() => {
                const link = getCotLink();
                const BtnVerCoti = (
                  <button
                    onClick={() => { setActiveTab('cotizacion'); setTimeout(() => cotSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors text-base cursor-pointer pointer-coarse:min-h-11 movil-md:px-3 movil-md:text-sm"
                    title="Ver Cotización"
                  >
                    <FileText className="w-5 h-5" />
                    <span>Ver Cotización</span>
                  </button>
                );

                if (link) {
                  return (
                    <div className="flex items-center gap-2 movil-md:contents">
                      {BtnVerCoti}
                      <a
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors text-base pointer-coarse:min-h-11 movil-md:px-3 movil-md:text-sm"
                        title="Abrir cotización en nueva pestaña"
                      >
                        <FileText className="w-5 h-5" />
                        <span>Abrir</span>
                      </a>
                    </div>
                  );
                }

                return BtnVerCoti;
              })()}
              <button
                className="text-white/80 hover:text-white px-3 py-1 rounded hover:bg-white/10 transition-colors hoja:hidden pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? "Contraer" : "Expandir"}
              >
                {isExpanded ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
              </button>
              <button
                className="text-white/80 hover:text-white px-3 py-1 rounded hover:bg-white/10 transition-colors pointer-coarse:min-h-11 pointer-coarse:min-w-11 movil-md:-order-2 movil-md:h-11 movil-md:w-11 movil-md:shrink-0 movil-md:px-0 movil-md:text-lg movil-md:bg-white/10"
                onClick={onClose}
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        {serviciosUnidad}

        <div className="border-b border-border bg-muted/20">
          <div className="flex px-6 pointer-coarse:overflow-x-auto movil-md:overflow-x-auto movil-md:px-2">
            <TabButton id="general" label="General" isActive={activeTab === 'general'} onClick={() => setActiveTab('general')} />
            <TabButton id="reportes" label="Reportes" isActive={activeTab === 'reportes'} onClick={() => setActiveTab('reportes')} />
            <TabButton id="roles" label="Gestión de operarios" isActive={activeTab === 'roles'} onClick={() => setActiveTab('roles')} />
            <TabButton id="cotizacion" label="Cotización" isActive={activeTab === 'cotizacion'} onClick={() => setActiveTab('cotizacion')} />
            <TabButton id="comercial" label="Comercial" isActive={activeTab === 'comercial'} onClick={() => setActiveTab('comercial')} />
            <TabButton id="ruta" label="Ruta" isActive={activeTab === 'ruta'} onClick={() => setActiveTab('ruta')} />
            <TabButton id="vistas" label="Vista por áreas" isActive={activeTab === 'vistas'} onClick={() => setActiveTab('vistas')} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 movil-md:p-4 hoja:min-h-64">
          {confirmacionEnVivo.cambio && (
            <AvisoConfirmacionEnVivo cambio={confirmacionEnVivo.cambio} onCerrar={confirmacionEnVivo.cerrar} />
          )}
          <div className="mb-6 rounded-lg border border-border bg-muted/10 p-4 movil-md:mb-4 movil-md:p-3">
            <div className="flex items-center gap-2 mb-2 movil-md:flex-wrap">
              <Tag className="w-4 h-4 text-muted-foreground" />
              <h3 className="text-sm font-semibold text-foreground">Tags Logística (badges)</h3>
              {logisticaTags.length > 0 && (
                <span className="text-xs text-muted-foreground">({logisticaTags.length} seleccionado{logisticaTags.length === 1 ? '' : 's'})</span>
              )}
              <button
                type="button"
                onClick={() => abrirGestionTagsLogistica()}
                className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Gestionar tags
              </button>
            </div>
            <LogisticaTagsPicker selected={logisticaTags} onToggle={toggleModalLogisticaTag} uso="columna" />
            <SelectorColorFila
              className="mt-4 border-t border-border pt-3"
              titulo="Color de la fila y la tarjeta"
              seleccionado={colorTagDe(persistKeyU)}
              onElegir={(clave) => ponerColorTag(persistKeyU, clave)}
            />
          </div>

          {activeTab === 'vistas' && <PestanaVistasPorArea cotizacion={cotRaw} />}

          {activeTab === 'ruta' && (
            <RutaCotizacion
              cotizacion={cotIdUpper}
              primera={event.start}
              segunda={(event.meta as any)?.secondStartISO ?? null}
            />
          )}

          {activeTab === 'general' && (
            <div className="space-y-6">
              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <CalendarCheck className="w-5 h-5" />
                  Información General
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                  <InfoField label={<span className="inline-flex items-center gap-2"><Hash className="w-4 h-4" /> COT</span>} value={cotRaw || '—'} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Building2 className="w-4 h-4" /> Cliente</span>} value={fmtText(extractCliente(event))} />
                  <div className="space-y-1">
                    <dt className="text-sm font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        Fecha 1ra convocatoria
                      </span>
                    </dt>
                    <dd className="text-sm">
                      {isEditingFechaPrimera ? (
                        <div className="flex items-center gap-2 movil-md:flex-wrap">
                          <input
                            type="datetime-local"
                            value={tempFechaPrimera}
                            onChange={(e) => setTempFechaPrimera(e.target.value)}
                            className="flex-1 px-2 py-1 text-sm border border-border rounded-md bg-background pointer-coarse:min-h-11 movil-md:basis-full"
                            disabled={savingFechaPrimera || !isTabEditable('fechaPrimeraConvocatoria')}
                          />
                          <button
                            onClick={() => handleSaveFechaPrimera()}
                            disabled={savingFechaPrimera || !tempFechaPrimera || !isTabEditable('fechaPrimeraConvocatoria')}
                            className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-4"
                          >
                            {savingFechaPrimera ? 'Guardando...' : 'Guardar'}
                          </button>
                          <button
                            onClick={() => {
                              setIsEditingFechaPrimera(false);
                              setTempFechaPrimera('');
                            }}
                            disabled={savingFechaPrimera || !isTabEditable('fechaPrimeraConvocatoria')}
                            className="px-2 py-1 text-xs bg-muted text-muted-foreground rounded-md hover:bg-muted/80 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-4"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between group">
                          <span>{fmtEventDate(event)}</span>
                          <button
                            onClick={() => {
                              const primeraConv = extractPrimeraConvocatoria(event);
                              if (primeraConv) {
                                setTempFechaPrimera(inputFechaHoraColombia(primeraConv));
                              }
                              setIsEditingFechaPrimera(true);
                            }}
                            disabled={!isTabEditable('fechaPrimeraConvocatoria')}
                            className={`opacity-0 group-hover:opacity-100 transition-opacity p-1 text-xs bg-muted hover:bg-muted/80 rounded pointer-coarse:opacity-100 pointer-coarse:p-2 area-tactil ${!isTabEditable('fechaPrimeraConvocatoria') ? 'cursor-not-allowed' : ''
                              }`}
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </dd>
                  </div>
                  <InfoField label={<span className="inline-flex items-center gap-2"><Calendar className="w-4 h-4" /> Fecha 2da convocatoria</span>} value={fmtDate((event as any).meta?.secondStartISO || (event as any).meta?.c_fecha_segunda_convocatoria || (event as any).meta?.segundaConvocatoria || null)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><MapPin className="w-4 h-4" /> Dirección</span>} value={fmtText(event.meta?.direccion || '')} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Wrench className="w-4 h-4" /> Modalidad</span>} value={fmtText(event.serviceType)} />
                  <InfoField
                    label={<span className="inline-flex items-center gap-2"><Users className="w-4 h-4" /> Usuarios Reales</span>}
                    value={cotRaw ? (
                      isLoading(cotRaw) ? 'Cargando...' : getCount(cotRaw)
                    ) : fmtText((event as any).meta?.usuariosReales)}
                  />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Users className="w-4 h-4" /> Usuarios Cotizados</span>} value={fmtText(extractUsuariosCotizados(event))} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Phone className="w-4 h-4" /> Celular de contacto</span>} value={clienteTelefono ? clienteTelefono : fmtText((event as any).meta?.celularContacto)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><IdCard className="w-4 h-4" /> Administrador</span>} value={clienteAdminName ? clienteAdminName : fmtText((event as any).meta?.administrador)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Mail className="w-4 h-4" /> Correo factura</span>} value={srvCorreoFactura ? srvCorreoFactura : fmtText((event as any).meta?.correoFactura)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Mail className="w-4 h-4" /> Correo informes</span>} value={srvCorreoInformes ? srvCorreoInformes : fmtText((event as any).meta?.correoInformes)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Mail className="w-4 h-4" /> Correo cotización</span>} value={srvCorreoCotizante ? srvCorreoCotizante : fmtText((event as any).meta?.correoCotizante)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Calendar className="w-4 h-4" /> Fecha agendada</span>} value={cotDateCreated ? fmtDate(cotDateCreated) : '—'} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Calendar className="w-4 h-4" /> Fecha de envío</span>} value={repFechaEnvio ? fmtDateOnly(repFechaEnvio) : '—'} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Send className="w-4 h-4" /> Enviado por</span>} value={fmtText(repEnviadoPorName)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><UserCheck className="w-4 h-4" /> Revisado por</span>} value={fmtText(repRevisadoPorName)} />
                  <InfoField label={<span className="inline-flex items-center gap-2"><Send className="w-4 h-4" /> Enviar Informes</span>} value={fmtText(srvRequiereEnvioInformes)} />

                </div>
              </div>

              {confirmacionInfo.confirmadoPor && (
                <div className={`relative bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 transition-shadow duration-300 ${resaltadoConfirmacion === 'confirmada' ? claseAnilloResaltado('confirmada') : ''}`}>
                  {resaltadoConfirmacion === 'confirmada' && <ChipResaltado tipo="confirmada" className="absolute right-4 top-4" />}
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-green-800 dark:text-green-200">
                    <CalendarCheck className="w-5 h-5" />
                    Cotización Confirmada
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="space-y-1">
                      <dt className="text-sm font-medium text-muted-foreground">Confirmado por</dt>
                      <dd className="text-sm font-medium">{confirmacionInfo.confirmadoPor}</dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-sm font-medium text-muted-foreground">Fecha de confirmación</dt>
                      <dd className="text-sm">{confirmacionInfo.fechaConfirmacion ? new Date(confirmacionInfo.fechaConfirmacion).toLocaleString('es-CO') : '—'}</dd>
                    </div>
                    {confirmacionInfo.comentario && (
                      <div className="space-y-1 md:col-span-2">
                        <dt className="text-sm font-medium text-muted-foreground">Comentario</dt>
                        <dd className="text-sm whitespace-pre-line break-words">{confirmacionInfo.comentario}</dd>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" />
                  Documentos y Verificaciones
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {itemsChecklist.map((item) => {
                    const Icono = iconoChecklist(item, 'modal');
                    return (
                      <CheckBadge
                        key={item.clave}
                        label={item.nombre}
                        checked={checks?.[item.clave] || false}
                        onClick={() => markModal(item.clave)}
                        icon={<Icono className="w-4 h-4" />}
                        disabled={!isTabEditable('generalTab')}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'comercial' && (
            <div className="space-y-6">
              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <BadgeDollarSign className="w-5 h-5" />
                  Comercial
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {itemsComercial.map((item) => {
                    const Icono = iconoComercial(item, { comercialRefrigeriosCafe: Wrench });
                    return (
                      <CheckBadge
                        key={item.clave}
                        label={item.nombre}
                        checked={checks?.[item.clave] || false}
                        onClick={() => markModal(item.clave)}
                        icon={<Icono className="w-4 h-4" />}
                        disabled={!isTabEditable('comercialTab')}
                      />
                    );
                  })}
                </div>
              </div>

              <CoeficientesCotizacion cotizacion={cotIdUpper} />

              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Archivos
                </h3>

                <div className="space-y-3">
                  {comercialFiles.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin archivos adjuntos.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {comercialFiles.map((r, idx) => (
                        <div key={r.id || idx} className="relative group border rounded-lg p-2 hover:shadow-sm transition-shadow">
                          <div className="aspect-square flex items-center justify-center bg-muted/30 rounded overflow-hidden">
                            {(/\.(png|jpg|jpeg|gif|webp|bmp|tiff)$/i.test(r.name || r.url)) ? (
                              <img
                                src={r.url}
                                alt={r.name}
                                onClick={() => setComercialPreviewUrl(r.url)}
                                className="w-full h-full object-cover cursor-zoom-in"
                              />
                            ) : (
                              <FileText className="w-12 h-12 text-muted-foreground" />
                            )}
                          </div>
                          <div className="mt-2 space-y-1">
                            <p className="text-xs font-medium truncate" title={r.name || 'Archivo'}>{r.name || 'Archivo'}</p>
                            <div className="flex items-center justify-between gap-1">
                              <a
                                href={r.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-blue-600 hover:underline area-tactil"
                              >
                                Abrir
                              </a>
                              <button
                                type="button"
                                onClick={() => handleRemoveComercialFile(r)}
                                className="p-1 rounded hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed area-tactil"
                                title="Eliminar"
                                disabled={!isTabEditable('comercialTab')}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <input
                      ref={comercialFileInputRef}
                      type="file"
                      multiple
                      accept="application/pdf,image/*"
                      onChange={(e) => handleUploadComercialFiles(e.target.files)}
                      disabled={comercialUploading || !isTabEditable('comercialTab')}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => comercialFileInputRef.current?.click()}
                      disabled={comercialUploading || !isTabEditable('comercialTab')}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-muted/50 text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11"
                    >
                      <Upload className="w-4 h-4" />
                      {comercialUploading ? 'Subiendo...' : 'Subir archivos'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'cotizacion' && (
            <div className="space-y-6">
              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Cotización
                </h3>
                <div className="text-sm space-y-4">
                  <div className="flex items-center gap-2 movil:flex-wrap">
                    <span className="font-medium">Número:</span>
                    <span>{cot || '—'}</span>
                    <button
                      onClick={async () => { if (!cot) return; try { await navigator.clipboard.writeText(cot); setCotCopied(true); setTimeout(() => setCotCopied(false), 2000); } catch { } }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs pointer-coarse:min-h-11 pointer-coarse:px-3 ${cot ? 'border-emerald-400 text-emerald-50 bg-emerald-600/30 hover:bg-emerald-600/40' : 'border-white/20 text-white/60 cursor-not-allowed'}`}
                      disabled={!cot}
                    >
                      <Copy className="w-4 h-4" /> {cotCopied ? 'Copiado' : 'Copiar'}
                    </button>
                    <button
                      onClick={() => {
                        if (!cot) return;
                        try {
                          sessionStorage.setItem('vistaPrevia_' + cotIdUpper, JSON.stringify({
                            cotizacionId: cotIdUpper,
                            plantillaItems: cotItems,
                            observaciones: observaciones,
                            cliente: extractCliente(event),
                            direccion: (event as any).meta?.direccion || '',
                            fechaPrimera: (() => { const d = extractPrimeraConvocatoria(event); return d ? d.toISOString() : ''; })(),
                            telefono: clienteTelefono,
                            adminName: clienteAdminName,
                            cotDateCreated: cotDateCreated,
                            nit: (event as any).meta?.nit || '',
                          }));
                        } catch {}
                        window.open(`/dashboard/vista-previa?cotizacionId=${encodeURIComponent(cotIdUpper)}`, '_blank');
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs pointer-coarse:min-h-11 pointer-coarse:px-3 ${cot ? 'border-orange-400 text-orange-50 bg-orange-600/30 hover:bg-orange-600/40' : 'border-white/20 text-white/60 cursor-not-allowed'}`}
                      disabled={!cot}
                    >
                      <Eye className="w-4 h-4" /> Vista Previa
                    </button>
                  </div>

                  {cotLoading && (
                    <div className="text-muted-foreground">Cargando cotización...</div>
                  )}
                  {cotError && (
                    <div className="text-red-500">{cotError}</div>
                  )}
                  {!cotLoading && !cotError && (
                    <>
                      <div className="overflow-x-auto rounded-lg border">
                        <table className="min-w-full text-sm">
                          <thead className="bg-muted/50 text-muted-foreground border-b border-border">
                            <tr>
                              <th className="text-left px-3 py-2 font-medium border-r border-border/50">Nombre</th>
                              <th className="text-right px-3 py-2 font-medium border-r border-border/50">Descuento</th>
                              <th className="text-right px-3 py-2 font-medium border-r border-border/50">Precio</th>
                              <th className="text-right px-3 py-2 font-medium border-r border-border/50">Impuesto</th>
                              <th className="text-left px-3 py-2 font-medium border-r border-border/50">Descripción</th>
                              <th className="text-right px-3 py-2 font-medium border-r border-border/50">Cantidad</th>
                              <th className="text-right px-3 py-2 font-medium">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {cotItems.length === 0 && (
                              <tr>
                                <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">Sin ítems</td>
                              </tr>
                            )}
                            {cotItems.map((it, idx) => {
                              const isEmptyRow = !(`${it.c_name || ''}`.trim() || `${it.c_descripcion || ''}`.trim()) &&
                                [it.c_precio, it.c_total, it.c_subtotal, it.c_cantidad, it.c_descuento, it.c_impuesto].every((v: any) => Number(v || 0) === 0);
                              if (isEmptyRow) return null;
                              return (
                                <tr key={it.id || idx} className={`${idx % 2 ? 'bg-background/40' : ''} border-b border-border/50`}>
                                  <td className="px-3 py-2 align-top font-medium border-r border-border/50">{it.c_name || '—'}</td>
                                  <td className="px-3 py-2 text-right align-top border-r border-border/50">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-medium">
                                      {fmtPercent(it.c_descuento)}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-right align-top border-r border-border/50">{fmtMoney(it.c_precio)}</td>
                                  <td className="px-3 py-2 text-right align-top border-r border-border/50">{fmtPercent(it.c_impuesto)}</td>
                                  <td className="px-3 py-2 align-top text-muted-foreground border-r border-border/50">{it.c_descripcion || '—'}</td>
                                  <td className="px-3 py-2 text-right align-top border-r border-border/50">{Number(it.c_cantidad || 0)}</td>
                                  <td className="px-3 py-2 text-right align-top">
                                    {fmtMoney(
                                      (Number(it.c_cantidad || 0) * Number(it.c_precio || 0)) *
                                      (1 - Number(it.c_descuento || 0)) *
                                      (1 + Number(it.c_impuesto || 0))
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {(() => {
                        const summary = cotItems.reduce((acc, it) => {
                          const qty = Number(it.c_cantidad || 0);
                          const price = Number(it.c_precio || 0);
                          const descPerc = Number(it.c_descuento || 0);
                          const taxPerc = Number(it.c_impuesto || 0);

                          const itemSubtotal = qty * price;
                          const itemDescVal = itemSubtotal * descPerc;
                          const itemSubtotalConDesc = itemSubtotal - itemDescVal;
                          const itemTaxVal = itemSubtotalConDesc * taxPerc;
                          const itemTotal = itemSubtotalConDesc + itemTaxVal;

                          return {
                            subtotal: acc.subtotal + itemSubtotal,
                            descuento: acc.descuento + itemDescVal,
                            iva: acc.iva + itemTaxVal,
                            total: acc.total + itemTotal
                          };
                        }, { subtotal: 0, descuento: 0, iva: 0, total: 0 });

                        const { subtotal, descuento, iva, total } = summary;
                        return (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                            <div />
                            <div className="rounded-lg border p-3">
                              <div className="flex items-center justify-between py-1">
                                <span className="text-muted-foreground">SubTotal</span>
                                <span className="font-medium">{fmtMoney(subtotal)}</span>
                              </div>
                              <div className="flex items-center justify-between py-1">
                                <span className="text-muted-foreground">Total Descuento</span>
                                <span className="font-medium">{fmtMoney(descuento)}</span>
                              </div>
                              <div className="flex items-center justify-between py-1">
                                <span className="text-muted-foreground">IVA</span>
                                <span className="font-medium">{fmtMoney(iva)}</span>
                              </div>
                              <div className="border-t my-2" />
                              <div className="flex items-center justify-between py-1 text-lg">
                                <span className="font-semibold">TOTAL</span>
                                <span className="font-bold">{fmtMoney(total)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              </div>
              <div className="bg-muted/20 rounded-lg p-4 mt-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    Observaciones
                  </h3>
                  {!isEditingObservaciones && (
                    <button
                      onClick={handleEditObservaciones}
                      className="inline-flex items-center gap-1 px-3 py-1 text-sm bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors pointer-coarse:min-h-11"
                    >
                      <Edit3 className="w-4 h-4" />
                      Editar
                    </button>
                  )}
                </div>
                {isEditingObservaciones ? (
                  <div className="space-y-3">
                    <textarea
                      value={tempObservaciones}
                      onChange={(e) => setTempObservaciones(e.target.value)}
                      className="w-full min-h-[100px] p-3 border border-border rounded-lg bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      placeholder="Ingrese sus observaciones aquí..."
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleSaveObservaciones}
                        className="inline-flex items-center gap-1 px-3 py-1 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors pointer-coarse:min-h-11"
                      >
                        <Save className="w-4 h-4" />
                        Guardar
                      </button>
                      <button
                        onClick={handleCancelObservaciones}
                        className="inline-flex items-center gap-1 px-3 py-1 text-sm bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors pointer-coarse:min-h-11"
                      >
                        <X className="w-4 h-4" />
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-muted/50 rounded-lg min-h-[60px]">
                    {observaciones ? (
                      <p className="text-sm whitespace-pre-wrap">{observaciones}</p>
                    ) : (
                      <p className="text-muted-foreground text-sm italic">Sin observaciones</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'reportes' && (
            <div className="space-y-6">
              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Reportes
                </h3>
                <div className="flex items-center gap-2 mb-4">
                  {!repEditing ? (
                    <button
                      onClick={() => setRepEditing(true)}
                      disabled={!isTabEditable('reportesTab')}
                      className={`inline-flex items-center gap-1 px-3 py-1 text-sm rounded-lg transition-colors pointer-coarse:min-h-11 ${!isTabEditable('reportesTab')
                          ? 'bg-muted text-muted-foreground cursor-not-allowed'
                          : 'bg-primary/10 text-primary hover:bg-primary/20'
                        }`}
                    >
                      <Edit3 className="w-4 h-4" />
                      Editar
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={handleSaveReportes}
                        disabled={repLoading || !repDirty}
                        className={`inline-flex items-center gap-2 px-3 py-1 text-sm rounded-lg pointer-coarse:min-h-11 ${repLoading || !repDirty ? 'bg-muted text-muted-foreground cursor-not-allowed' : 'bg-green-600 text-white hover:bg-green-700'}`}
                      >
                        <Save className="w-4 h-4" />
                        Guardar
                      </button>
                      <button
                        onClick={() => { setRepEditing(false); setRepDirty(false); }}
                        className="inline-flex items-center gap-2 px-3 py-1 text-sm rounded-lg bg-gray-500 text-white hover:bg-gray-600 pointer-coarse:min-h-11"
                      >
                        <X className="w-4 h-4" />
                        Cancelar
                      </button>
                    </>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><Clock className="w-4 h-4" /> Hora fin asamblea</label>
                    {!repEditing ? (
                      <input
                        type="text"
                        value={repHoraFin || ''}
                        readOnly
                        className="w-full p-2 border border-border rounded-lg bg-muted/40 text-foreground"
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={repHoraFinDate}
                          onChange={(e) => { const v = e.target.value; setRepHoraFinDate(v); syncHoraFinISO(v, repHoraFinTime); setRepDirty(true); }}
                          className="w-full p-2 border border-border rounded-lg bg-background"
                          disabled={repLoading}
                        />
                        <input
                          type="time"
                          step="60"
                          value={repHoraFinTime}
                          onChange={(e) => { const v = e.target.value; setRepHoraFinTime(v); syncHoraFinISO(repHoraFinDate, v); setRepDirty(true); }}
                          className="w-full p-2 border border-border rounded-lg bg-background"
                          disabled={repLoading}
                        />
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><Timer className="w-4 h-4" /> Duración total de la Asamblea</label>
                    <input
                      type="text"
                      value={repDuracion || ''}
                      readOnly
                      className="w-full p-2 border border-border rounded-lg bg-muted/40 text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><ClockPlus className="w-4 h-4" /> Horas extras</label>
                    <input
                      type="text"
                      value={`${horasExtras} h`}
                      readOnly
                      className="w-full p-2 border border-border rounded-lg bg-muted/40 text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><FileCheck className="w-4 h-4" /> Estado documentos</label>
                    {!repEditing ? (
                      <input
                        type="text"
                        value={repDocStatus === null ? '' : (repDocStatus ? 'Aprobados' : 'No aprobados')}
                        readOnly
                        className={`w-full p-2 border rounded-lg ${repDocStatus === true ? 'bg-green-50 border-green-500 text-green-700' : repDocStatus === false ? 'bg-red-50 border-red-500 text-red-700' : 'bg-muted/40 text-foreground border-border'}`}
                      />

                    ) : (
                      <select
                        value={repDocStatus === null ? '' : (repDocStatus ? 'true' : 'false')}
                        onChange={(e) => {
                          const v = e.target.value;
                          docStatusManualRef.current = true;
                          setRepDocStatus(v === '' ? null : v === 'true');
                          setRepDirty(true);
                        }}
                        className="w-full p-2 border border-border rounded-lg bg-background"
                        disabled={repLoading}
                      >
                        <option value="">Seleccione...</option>
                        <option value="true">Aprobados</option>
                        <option value="false">No aprobados</option>
                      </select>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><Calendar className="w-4 h-4" /> Fecha de envío</label>
                    <input
                      type="date"
                      value={repFechaEnvio}
                      onChange={(e) => { setRepFechaEnvio(e.target.value); setRepDirty(true); }}
                      className="w-full p-2 border border-border rounded-lg bg-background"
                      disabled={repLoading || !repEditing}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><Mail className="w-4 h-4" /> Correo informes</label>
                    <input
                      type="email"
                      value={repCorreoInformes}
                      onChange={(e) => { setRepCorreoInformes(e.target.value); setRepDirty(true); }}
                      placeholder="correo@dominio.com"
                      className="w-full p-2 border border-border rounded-lg bg-background"
                      disabled={repLoading || !repEditing}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><Send className="w-4 h-4" /> Enviado por</label>
                    {!repEditing ? (
                      <input
                        type="text"
                        value={repEnviadoPorName || ''}
                        readOnly
                        className="w-full p-2 border border-border rounded-lg bg-muted/40 text-foreground"
                      />
                    ) : (
                      <select
                        value={repEnviadoPor}
                        onChange={(e) => { setRepEnviadoPor(e.target.value); const f = firmas.find(x => x.id === e.target.value); setRepEnviadoPorName(f?.c_sig_name || ''); setRepDirty(true); }}
                        className="w-full p-2 border border-border rounded-lg bg-background"
                        disabled={repLoading}
                      >
                        <option value="">Seleccione...</option>
                        {firmas.map(f => (
                          <option key={f.id} value={f.id}>{f.c_sig_name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><UserCheck className="w-4 h-4" /> Revisado por</label>
                    {!repEditing ? (
                      <input
                        type="text"
                        value={repRevisadoPorName || ''}
                        readOnly
                        className="w-full p-2 border border-border rounded-lg bg-muted/40 text-foreground"
                      />
                    ) : (
                      <select
                        value={repRevisadoPor}
                        onChange={(e) => { setRepRevisadoPor(e.target.value); const f = firmas.find(x => x.id === e.target.value); setRepRevisadoPorName(f?.c_sig_name || ''); setRepDirty(true); }}
                        className="w-full p-2 border border-border rounded-lg bg-background"
                        disabled={repLoading}
                      >
                        <option value="">Seleccione...</option>
                        {firmas.map(f => (
                          <option key={f.id} value={f.id}>{f.c_sig_name}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <label className="text-sm font-medium text-muted-foreground inline-flex items-center gap-2"><NotebookPen className="w-4 h-4" /> Anotaciones</label>
                  <textarea
                    value={repAnotaciones}
                    onChange={(e) => { setRepAnotaciones(e.target.value); setRepDirty(true); }}
                    className="w-full min-h-[100px] p-3 border border-border rounded-lg bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    placeholder="Ingrese anotaciones..."
                    disabled={repLoading || !repEditing}
                  />
                </div>
                <div className="mt-6">
                  <h4 className="text-base font-semibold mb-2 inline-flex items-center gap-2"><FileText className="w-4 h-4" /> Archivos de Reportes</h4>
                  <div className="space-y-3">
                    {repReports.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Sin archivos adjuntos.</p>
                    ) : (
                      <ul className="space-y-2">
                        {repReports.map((r, idx) => (
                          <li key={r.id || idx} className="flex items-center justify-between gap-3 p-2 border rounded-lg">
                            <div className="flex items-center gap-3 min-w-0">
                              {(/\.(png|jpg|jpeg|gif|webp|bmp|tiff)$/i.test(r.name || r.url)) ? (
                                <img
                                  src={r.url}
                                  alt={r.name}
                                  onClick={() => setRepPreviewUrl(r.url)}
                                  className="w-16 h-16 object-cover rounded cursor-zoom-in border"
                                />
                              ) : (
                                <FileText className="w-5 h-5 text-muted-foreground" />
                              )}
                              <a href={r.url} target="_blank" rel="noreferrer" className="text-sm text-primary underline truncate">
                                {r.name}
                              </a>
                            </div>
                            {repEditing && (
                              <button
                                onClick={() => handleRemoveReport(r)}
                                className="text-xs px-2 py-1 rounded bg-rose-600 text-white hover:bg-rose-700 pointer-coarse:min-h-11 pointer-coarse:px-3"
                              >
                                Quitar
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {repEditing && (
                      <div className="flex items-center gap-3 movil:flex-wrap">
                        <input type="file" multiple onChange={(e) => handleUploadReports(e.target.files)} disabled={repUploading} />
                        {repUploading && <span className="text-sm text-muted-foreground">Subiendo...</span>}
                      </div>
                    )}
                  </div>
                </div>
                {repEditing && (
                  <div className="mt-4 flex items-center gap-2">
                    {repLoading && <span className="text-sm text-muted-foreground">Guardando...</span>}
                    {!repLoading && !repDirty && <span className="text-sm text-muted-foreground">Todos los cambios están guardados</span>}
                  </div>
                )}
              </div>
            </div>
          )}

          {repPreviewUrl && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center">
              <div className="absolute inset-0 bg-black/70" onClick={() => setRepPreviewUrl(null)} />
              <div className="relative max-w-5xl max-h-[90vh] p-3 hoja:flex hoja:h-dvh hoja:w-full hoja:max-h-none hoja:max-w-none hoja:items-center hoja:justify-center">
                <img src={repPreviewUrl} alt="preview" className="max-w-full max-h-[85vh] rounded shadow-2xl hoja:max-h-full" />
                <button
                  onClick={() => setRepPreviewUrl(null)}
                  className="absolute top-2 right-2 bg-white/80 hover:bg-white text-black rounded-full px-3 py-1 text-sm pointer-coarse:min-h-11 pointer-coarse:px-4"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}

          {comercialPreviewUrl && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center">
              <div className="absolute inset-0 bg-black/70" onClick={() => setComercialPreviewUrl(null)} />
              <div className="relative max-w-5xl max-h-[90vh] p-3 hoja:flex hoja:h-dvh hoja:w-full hoja:max-h-none hoja:max-w-none hoja:items-center hoja:justify-center">
                <img src={comercialPreviewUrl} alt="preview" className="max-w-full max-h-[85vh] rounded shadow-2xl hoja:max-h-full" />
                <button
                  onClick={() => setComercialPreviewUrl(null)}
                  className="absolute top-2 right-2 bg-white/80 hover:bg-white text-black rounded-full px-3 py-1 text-sm pointer-coarse:min-h-11 pointer-coarse:px-4"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}

          <MensajeWhatsApp
            abierto={waOpen}
            onCerrar={() => setWaOpen(false)}
            event={event}
            cotizacion={cotRaw}
            administrador={clienteAdminName}
            operarios={operarios}
            comentario={confirmacionInfo.comentario}
            claveChecks={persistKeyU}
            checks={checks}
          />
          {activeTab === 'roles' && (
            <div className="space-y-6">
              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Gestión de operarios
                </h3>
                <div className="mb-4">
                  <button
                    onClick={() => setWaOpen(true)}
                    disabled={!isTabEditable('rolesTab')}
                    className={`inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors pointer-coarse:min-h-11 ${!isTabEditable('rolesTab')
                        ? 'bg-muted text-muted-foreground cursor-not-allowed'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                  >
                    <MessageCircle className="w-4 h-4" /> Copiar mensaje WhatsApp
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                      Selección de personal
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      {([
                        { key: 'sonido', label: 'Sonido' },
                        { key: 'registro', label: 'Registro' },
                        { key: 'virtual', label: 'Virtual' },
                        { key: 'soporte', label: 'Soporte' },
                        { key: 'conexion', label: 'Conexión' },
                        { key: 'actas', label: 'Acta' },
                        { key: 'conductor', label: 'Conductor' },
                      ] as { key: RoleKey; label: string }[]).map((item) => {
                        const Icon = mapFuncionIcon(item.key);
                        const req = perSummary?.required?.[item.key] ?? 0;
                        const sch = perSummary?.scheduled?.[item.key] ?? 0;
                        const tone = getSummaryClasses(req, sch);
                        return (
                          <div key={item.key} className={`flex items-center justify-between border rounded px-2 py-1 ${tone.box}`}>
                            <span className="inline-flex items-center gap-2">
                              {Icon && <Icon className="w-4 h-4 text-muted-foreground" />}
                              <span>{item.label}</span>
                            </span>
                            <span className={`font-medium tabular-nums ${tone.count}`}>{sch}{req ? ` / ${req}` : ''}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Operarios agendados
                  </h4>
                  <div className="overflow-x-auto border rounded-lg movil-md:border-0">
                    <table className="w-full text-sm tabla-tarjetas">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left">Nombre</th>
                          <th className="px-3 py-2 text-left">Función</th>
                          <th className="px-3 py-2 text-left">Hora</th>
                          <th className="px-3 py-2 text-left">Color</th>
                          <th className="px-3 py-2 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingOperarios ? (
                          <tr><td className="px-3 py-3 text-muted-foreground" colSpan={5}>Cargando...</td></tr>
                        ) : operarios.length === 0 ? (
                          <tr><td className="px-3 py-3 text-muted-foreground" colSpan={5}>Sin operarios agendados</td></tr>
                        ) : (
                          operarios.map((op) => (
                            <tr key={op.id} className={`border-t border-border ${mapOperarioBg(op.c_bgcolor)}`}>
                              <td className="px-3 py-2">
                                <div>
                                  <div className="font-medium">{op.c_c_full_name}</div>
                                  <div className="text-xs text-muted-foreground font-mono">{op.c_documento || '—'}</div>
                                </div>
                              </td>
                              <td data-label="Función" className="px-3 py-2">
                                {(() => {
                                  const Icon = mapFuncionIcon(op.c_funcion);
                                  const label = op.c_funcion || '—';
                                  return Icon ? (
                                    <span className="inline-flex items-center gap-1.5">
                                      <Icon className="w-4 h-4 text-muted-foreground" />
                                      <span>{label}</span>
                                    </span>
                                  ) : (
                                    <span>{label}</span>
                                  );
                                })()}
                              </td>
                              <td data-label="Hora" className="px-3 py-2">{op.c_hora || '—'}</td>
                              <td data-label="Color" className="px-3 py-2">
                                <div className="inline-flex items-center gap-2">
                                  <select
                                    className="border rounded px-2 py-1 bg-background text-sm pointer-coarse:min-h-11"
                                    value={String(op.c_bgcolor || 'bg-white')}
                                    onChange={(e) => handleChangeOperarioColor(op.id, e.target.value)}
                                    disabled={updatingColorIds.has(op.id)}
                                  >
                                    {allowedColors.map(c => (
                                      <option key={c.value} value={c.value}>{c.label}</option>
                                    ))}
                                  </select>
                                  {updatingColorIds.has(op.id) && (
                                    <span className="text-xs text-muted-foreground">Guardando...</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  onClick={() => handleDeleteOperario(op.id)}
                                  disabled={!isTabEditable('rolesTab') || deletingOperarioIds.has(op.id)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors pointer-coarse:min-h-11 pointer-coarse:px-3 ${!isTabEditable('rolesTab') || deletingOperarioIds.has(op.id)
                                      ? 'bg-muted text-muted-foreground cursor-not-allowed'
                                      : 'bg-rose-600 text-white hover:bg-rose-700'
                                    }`}
                                  title="Eliminar asignación"
                                >
                                  <X className="w-3.5 h-3.5" /> {deletingOperarioIds.has(op.id) ? 'Eliminando...' : 'Eliminar'}
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-6">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                      Agendar operarios
                    </h4>
                    <div className="bg-muted/20 rounded-lg p-3 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] text-muted-foreground mb-1">Nombre</label>
                          <input
                            type="text"
                            className="w-full border rounded px-2 py-1 text-sm bg-background pointer-coarse:min-h-11"
                            value={perNombre}
                            onChange={(e) => setPerNombre(e.target.value)}
                            placeholder="Buscar por nombre"
                            disabled={!isTabEditable('rolesTab')}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-muted-foreground mb-1">Función</label>
                          <select
                            className="w-full border rounded px-2 py-1 text-sm bg-background pointer-coarse:min-h-11"
                            value={perFuncion}
                            onChange={(e) => setPerFuncion(e.target.value)}
                            disabled={!isTabEditable('rolesTab')}
                          >
                            <option value="">Todas</option>
                            <option value="registro">Registro</option>
                            <option value="sonido">Sonido</option>
                            <option value="actas">Actas</option>
                            <option value="conexion">Conexion</option>
                            <option value="virtual">Virtual</option>
                            <option value="soporte">Soporte</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-muted-foreground mb-1">Fecha</label>
                          <input
                            type="text"
                            className="w-full border rounded px-2 py-1 text-sm bg-background pointer-coarse:min-h-11"
                            value={perFecha}
                            onChange={(e) => setPerFecha(e.target.value)}
                            placeholder="DD-MM-YYYY"
                            disabled={!isTabEditable('rolesTab')}
                          />
                        </div>
                      </div>

                      {perError && (
                        <div className="text-sm text-red-500">{perError}</div>
                      )}
                      {perLoading && (
                        <div className="text-sm text-muted-foreground">Cargando personal...</div>
                      )}

                      {!perLoading && perResults.length > 0 && (
                        <div className="overflow-x-auto border rounded-lg movil-md:border-0">
                          <table className="w-full text-sm tabla-tarjetas">
                            <thead className="bg-muted/50">
                              <tr>
                                <th className="px-3 py-2 text-left">Nombre</th>
                                <th className="px-3 py-2 text-left">Fecha</th>
                                <th className="px-3 py-2 text-left">Hora</th>
                                <th className="px-3 py-2 text-left">Funciones</th>
                                <th className="px-3 py-2 text-right">Acción</th>
                              </tr>
                            </thead>
                            <tbody>
                              {perResults.map((p) => {
                                if (isPersonalAlreadyScheduled(p)) return null;
                                const funciones: string[] = [];
                                if ((p.c_registro || '').toLowerCase() === 'si') funciones.push('Registro');
                                if ((p.c_operario_sonido || '').toLowerCase() === 'si') funciones.push('Sonido');
                                if ((p.c_actas || '').toLowerCase() === 'si') funciones.push('Actas');
                                if ((p.c_conexion || '').toLowerCase() === 'si') funciones.push('Conexion');
                                if ((p.c_asamblea_virtual || '').toLowerCase() === 'si') funciones.push('Virtual');
                                if ((p.c_soporte || '').toLowerCase() === 'si') funciones.push('Soporte');
                                return (
                                  <tr key={p.id} className="border-t border-border">
                                    <td className="px-3 py-2">{p.c_c_full_name}</td>
                                    <td data-label="Fecha" className="px-3 py-2 whitespace-nowrap">{p.c_fecha_primera_convocatoria || '—'}</td>
                                    <td data-label="Hora" className="px-3 py-2 whitespace-nowrap">{p.c_hora_primera_convocatoria || '—'}</td>
                                    <td data-label="Funciones" className="px-3 py-2">
                                      <div className="flex flex-col gap-1">
                                        <div className="flex flex-wrap gap-1 movil-md:justify-end">
                                          {funciones.length > 0 ? funciones.map((f) => (
                                            <Badge key={f} tone="info" variant="outline" className="text-[11px] px-2 py-0">{f}</Badge>
                                          )) : '—'}
                                        </div>
                                        {funciones.length > 0 && (
                                          <div className="mt-1">
                                            <label className="sr-only">Función a asignar</label>
                                            <select
                                              className="border rounded px-2 py-1 text-xs bg-background pointer-coarse:min-h-11"
                                              value={perSelectedFuncion[p.id] || funciones[0]}
                                              onChange={(e) => setPerSelectedFuncion(prev => ({ ...prev, [p.id]: e.target.value }))}
                                              disabled={!isTabEditable('rolesTab')}
                                            >
                                              {funciones.map(f => (
                                                <option key={f} value={f}>{f}</option>
                                              ))}
                                            </select>
                                          </div>
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-3 py-2 text-right">
                                      {(() => {
                                        const pending = addingOperarioIds.has(p.id);
                                        const already = isPersonalAlreadyScheduled(p);
                                        const label = pending ? 'Agregando…' : already ? 'Agregado' : 'Agregar';
                                        return (
                                          <button
                                            onClick={() => handleAgregarOperario(p, perSelectedFuncion[p.id])}
                                            disabled={!isTabEditable('rolesTab') || pending || already}
                                            className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors pointer-coarse:min-h-11 pointer-coarse:px-3 ${!isTabEditable('rolesTab') || pending || already
                                                ? 'bg-muted text-muted-foreground cursor-not-allowed'
                                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                              }`}
                                          >
                                            <Plus className="w-3.5 h-3.5" /> {already ? 'Agregado' : label}
                                          </button>
                                        );
                                      })()}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {!perLoading && !perError && perResults.length === 0 && (
                        <div className="text-sm text-muted-foreground">Sin resultados</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
