"use client";

import type { ComponentProps } from "react";
import { CheckCircle } from "lucide-react";
import { MarcoResaltado } from "@/components/avisosConfirmacion/ResaltadoConfirmacion";
import { VistasEnTarjeta } from "@/components/avisosConfirmacion/VistasPorArea";
import { InformesConfirmadoSello } from "@/components/InformesConfirmacion";
import { TarjetaUnidad } from "@/components/ServiciosUnidad";
import type { InformesConfirmacionEstado } from "@/hooks/useInformesConfirmacion";
import type { UnidadDelDia } from "@/lib/servicios-unidad";
import type { CandelarioEvent } from "../types";
import { capitalizeFirst, cleanBrackets, extractCotizacion, getStableId } from "../utils/eventos";
import { serviceBg, serviceBorderClass, serviceIcon } from "../utils/servicio";
import { resolveTagClasses } from "../utils/tagColors";
import { extractExtras } from "../utils/tags";
import { Badge } from "./Badge";
import { ComercialEnTarjeta } from "./ComercialFijo";
import { ConfirmacionClienteEnTarjeta } from "./ConfirmacionCliente";

function EventCardMiniBase({ e, onClick, informes }: { e: CandelarioEvent; onClick: () => void; informes?: InformesConfirmacionEstado }) {
  const title = cleanBrackets(e.title);
  const time = (e as any).meta?.localTime ?? (e.start ? new Date(e.start).toLocaleTimeString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }) : '');
  const extras = Array.isArray((e as any).meta?.tags) ? ((e as any).meta!.tags as string[]) : extractExtras(e);
  const cotRaw = (typeof extractCotizacion === 'function' ? extractCotizacion(e) : '') || '';
  const cot = cotRaw.replace(/^COT[-\s]?/i, '');
  const mainNoCot = title.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();
  const confirmadoCalendario = (e as any).meta?.confirmadoCalendario;

  return (
    <div
      className={`group rounded-lg border px-2 py-1 cursor-pointer relative ${e.isSecondConvocation ? 'bg-red-50 border-red-300 hover:bg-red-100' : serviceBg(e.serviceType)} ${e.isSecondConvocation ? 'border-red-300' : serviceBorderClass(e.serviceType)} hover:brightness-[.98] transition-colors`}
      onClick={onClick}
      title={`${time ? time + ' • ' : ''}${title}${e.isSecondConvocation ? ' (2da Convocatoria)' : ''}`}
    >
      {confirmadoCalendario === 'si' && (
        <div className="absolute top-1 right-1" title="Cotización confirmada en calendario">
          <CheckCircle className="w-3 h-3 text-green-600" />
        </div>
      )}

      <div className={`flex items-center gap-2 ${confirmadoCalendario === 'si' ? 'movil-md:pr-4' : ''}`}>
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
          <div className={`text-[11px] leading-tight font-medium truncate inline-flex items-center gap-1 min-w-0 ${e.isSecondConvocation ? 'text-red-700' : ''}`}>
            {(() => { const { Icon, className } = serviceIcon(e.serviceType); return <Icon className={`w-3.5 h-3.5 ${e.isSecondConvocation ? 'text-red-600' : className}`} aria-hidden="true" />; })()}
            <span className="truncate">{capitalizeFirst(e.serviceType) || 'Evento'}</span>
            {e.isSecondConvocation && <span className="text-red-600 font-semibold">2da</span>}
          </div>
          {time && (
            <span className={`text-[10px] shrink-0 whitespace-nowrap ${e.isSecondConvocation ? 'text-red-600' : 'text-muted-foreground'}`}>{time}</span>
          )}
        </div>

      </div>
      {cot && (
        <div className={`text-[11px] font-semibold mt-1 ${e.isSecondConvocation ? 'text-red-700' : ''}`}>{`COT-${cot}`}</div>
      )}
      <ConfirmacionClienteEnTarjeta meta={(e as any).meta} compacta />
      <InformesConfirmadoSello estado={informes} compact />
      <div className={`text-[11px] leading-tight line-clamp-2 mt-1 ${e.isSecondConvocation ? 'text-red-600' : 'text-foreground/90'} movil-md:line-clamp-none`}>{mainNoCot || title}</div>
      {confirmadoCalendario === 'si' && <VistasEnTarjeta cotizacion={getStableId(e)} compacta />}
      <ComercialEnTarjeta cotizacion={getStableId(e)} compacta />
      {extras.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {extras.slice(0, 2).map((x) => (
            <Badge
              key={x}
              variant="outline"
              colorClass={e.isSecondConvocation ? 'border-red-300 text-red-700 bg-red-50' : resolveTagClasses(x, 'outline')}
              className="text-[10px] px-1 py-0"
            >
              {x}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

function EventCardBase({ e, onClick, informes }: { e: CandelarioEvent; onClick: () => void; informes?: InformesConfirmacionEstado }) {
  const title = capitalizeFirst(e.serviceType) || 'Evento';
  const main = cleanBrackets(e.title);
  const time = (e as any).meta?.localTime ?? (e.start ? new Date(e.start).toLocaleTimeString('en-US', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true }) : '');
  const extras = Array.isArray((e as any).meta?.tags) ? ((e as any).meta!.tags as string[]) : extractExtras(e);
  const cotRaw = (typeof extractCotizacion === 'function' ? extractCotizacion(e) : '') || '';
  const cot = cotRaw.replace(/^COT[-\s]?/i, '');
  const mainNoCot = main.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();
  const confirmadoCalendario = (e as any).meta?.confirmadoCalendario;

  return (
    <div className={`rounded-xl shadow-sm px-3 py-2 cursor-pointer border relative ${e.isSecondConvocation ? 'bg-red-50 border-red-300 hover:bg-red-100' : serviceBg(e.serviceType)} ${e.isSecondConvocation ? 'border-red-300' : serviceBorderClass(e.serviceType)} hover:brightness-95 transition overflow-hidden`} onClick={onClick}>
      {confirmadoCalendario === 'si' && (
        <div className="absolute top-2 right-2" title="Cotización confirmada en calendario">
          <CheckCircle className="w-4 h-4 text-green-600" />
        </div>
      )}

      <div className={`flex items-center justify-between gap-2 min-w-0 ${confirmadoCalendario === 'si' ? 'movil-md:pr-5' : ''}`}>
        <div className={`font-semibold text-sm flex items-center gap-2 min-w-0 truncate ${e.isSecondConvocation ? 'text-red-700' : ''}`}>
          {(() => { const { Icon, className } = serviceIcon(e.serviceType); return <Icon className={`w-4 h-4 ${e.isSecondConvocation ? 'text-red-600' : className}`} aria-hidden="true" />; })()}
          <span className="truncate">{title}</span>
          {e.isSecondConvocation && <span className="text-red-600 font-semibold ml-1">2da</span>}
        </div>
        <div className={`text-xs shrink-0 whitespace-nowrap ${e.isSecondConvocation ? 'text-red-600' : 'text-muted-foreground'}`}>{time}</div>
      </div>
      {cot && (
        <div className={`text-[11px] font-semibold mt-1 ${e.isSecondConvocation ? 'text-red-700' : ''}`}>{`COT-${cot}`}</div>
      )}
      <ConfirmacionClienteEnTarjeta meta={(e as any).meta} />
      <InformesConfirmadoSello estado={informes} />
      <div className={`text-xs mt-1 leading-snug whitespace-pre-line ${e.isSecondConvocation ? 'text-red-600' : ''}`}>
        {mainNoCot || main}
      </div>
      {confirmadoCalendario === 'si' && <VistasEnTarjeta cotizacion={getStableId(e)} />}
      <ComercialEnTarjeta cotizacion={getStableId(e)} />
      <div className="mt-2 flex flex-col gap-1">
        {extras.map((x) => (
          <Badge
            key={x}
            variant="solid"
            colorClass={e.isSecondConvocation ? 'bg-red-100 text-red-700 border-red-300' : resolveTagClasses(x, 'solid')}
            className={`w-full text-center justify-center whitespace-normal break-words leading-tight px-3 py-1 min-h-[28px]`}
          >
            {x}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function EventCardUnidadBase({ grupo, vista, onSelect, getInformes }: { grupo: UnidadDelDia<CandelarioEvent>; vista: 'semana' | 'mes'; onSelect: (e: CandelarioEvent) => void; getInformes?: (key: string) => InformesConfirmacionEstado }) {
  const principal = grupo.eventos[0];
  return (
    <TarjetaUnidad
      grupo={grupo}
      idDe={getStableId}
      vista={vista}
      clases={principal.isSecondConvocation ? 'bg-red-50 border-red-300' : `${serviceBg(principal.serviceType)} ${serviceBorderClass(principal.serviceType)}`}
      tagsDe={(e) => Array.isArray((e as any).meta?.tags) ? ((e as any).meta!.tags as string[]) : extractExtras(e)}
      pintarTags={(tags) => vista === 'semana' ? (
        <div className="mt-2 flex flex-col gap-1">
          {tags.map(({ texto, de, icono }) => (
            <Badge
              key={texto}
              variant="solid"
              colorClass={de.isSecondConvocation ? 'bg-red-100 text-red-700 border-red-300' : resolveTagClasses(texto, 'solid')}
              className="w-full text-center justify-center gap-1 whitespace-normal break-words leading-tight px-3 py-1 min-h-[28px]"
            >
              {icono}
              {texto}
            </Badge>
          ))}
        </div>
      ) : (
        <div className="mt-1 flex flex-wrap gap-1">
          {tags.slice(0, 2).map(({ texto, de, icono }) => (
            <Badge
              key={texto}
              variant="outline"
              colorClass={de.isSecondConvocation ? 'border-red-300 text-red-700 bg-red-50' : resolveTagClasses(texto, 'outline')}
              className="text-[10px] px-1 py-0 gap-0.5"
            >
              {icono}
              {texto}
            </Badge>
          ))}
        </div>
      )}
      marcaDe={(e) => (e as any).meta?.confirmadoCalendario === 'si' && (
        <span className="shrink-0" title="Cotización confirmada en calendario">
          <CheckCircle className="w-3 h-3 text-green-600" />
        </span>
      )}
      detalleDe={(e) => (
        <>
          <ConfirmacionClienteEnTarjeta meta={(e as any).meta} compacta />
          <InformesConfirmadoSello estado={getInformes?.(getStableId(e))} compact />
          {(e as any).meta?.confirmadoCalendario === 'si' && <VistasEnTarjeta cotizacion={getStableId(e)} compacta />}
          <ComercialEnTarjeta cotizacion={getStableId(e)} compacta />
        </>
      )}
      onAbrir={onSelect}
    />
  );
}

export function EventCardMini(props: ComponentProps<typeof EventCardMiniBase>) {
  return (
    <MarcoResaltado cotizaciones={[getStableId(props.e)]} redondeo="rounded-lg" conChip={false}>
      <EventCardMiniBase {...props} />
    </MarcoResaltado>
  );
}

export function EventCard(props: ComponentProps<typeof EventCardBase>) {
  return (
    <MarcoResaltado cotizaciones={[getStableId(props.e)]}>
      <EventCardBase {...props} />
    </MarcoResaltado>
  );
}

export function EventCardUnidad(props: ComponentProps<typeof EventCardUnidadBase>) {
  const semana = props.vista === 'semana';
  return (
    <MarcoResaltado cotizaciones={props.grupo.eventos.map(getStableId)} redondeo={semana ? 'rounded-xl' : 'rounded-lg'} conChip={semana}>
      <EventCardUnidadBase {...props} />
    </MarcoResaltado>
  );
}
