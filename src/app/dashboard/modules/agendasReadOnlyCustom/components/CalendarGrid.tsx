"use client";

import React, { useEffect, useMemo, useState, useRef } from "react";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import RutaCotizacion from "../../calendarioComun/components/RutaCotizacion";
import { PestanaVistasPorArea } from "@/components/avisosConfirmacion/VistasPorArea";
import { useRegistrarVistaCalendario } from "@/lib/avisos-confirmacion/vistas";
import CoeficientesCotizacion from "../../calendarioComun/components/CoeficientesCotizacion";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import { reemplazarParametroUrl } from "@/lib/parametro-url";
import { MessageCircle, FileText, CalendarCheck, IdCard, FileCheck, ShieldCheck, Wrench, Tag, BadgeDollarSign, Building2, Users, Edit2, Edit3, Save, X, Volume2, Monitor, Link as LinkIcon, Plus, Copy, ClockPlus, Clock, Timer, Mail, Send, UserCheck, Calendar, NotebookPen, Hash, MapPin, Phone, Maximize2, Minimize2, Upload, CheckCircle, Car, Crown, Home, UserPlus, Sparkles, ChevronRight, ChevronDown, Share2, Printer, Trash2, User, ShoppingBag, Video, Eye, MessageSquareText, Navigation, AlertTriangle } from "lucide-react";
import {
  DndContext,
  useDraggable,
  useDroppable,
  DragEndEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragOverlay
} from '@dnd-kit/core';
import type { CandelarioEvent } from "../../calendarioComun/types";
import { getMonthMatrix, getWeekDays } from "../../calendarioComun/utils/date";
import { db, storage } from '@/lib/firebase';
import { fechaColombia, inputFechaHoraColombia, diaColombia } from '@/lib/hora-colombia';
import { collection, getDocs, query } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { resolveTagClasses } from "../../calendarioComun/utils/tagColors";
import { useInformesConfirmacion } from "@/hooks/useInformesConfirmacion";
import { ConfirmarInformesBoton } from "@/components/InformesConfirmacion";
import { ConfirmarClienteDialogo, ConfirmarCotizacionDialogo, DeshacerConfirmacionDialogo, fechaConfirmacionTexto } from "@/components/ConfirmacionAsesorias";
import type { ConfirmacionCliente } from "@/lib/confirmacion-cliente";
import { AvisoConfirmacionEnVivo, ChipResaltado, MarcoResaltado, claseAnilloResaltado } from "@/components/avisosConfirmacion/ResaltadoConfirmacion";
import { useCambioConfirmacionEnVivo, useResaltadoConfirmacion } from "@/lib/avisos-confirmacion/cambios";
import { useToast } from "@/components/ui/toast";
import { usePermissions } from "@/contexts/PermissionsContext";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "@/lib/firebase";
import { fetchPanel } from "@/lib/fetch-panel";
import TagsEditor from "@/components/TagsEditor";
import { agruparPorUnidad, serviciosDeLaUnidad, type ElementoDelDia } from "@/lib/servicios-unidad";
import { GrupoUnidad, SelectorServiciosUnidad, resumenServiciosUnidad } from "@/components/ServiciosUnidad";
import { Badge } from "../../calendarioComun/components/Badge";
import MensajeWhatsApp from "../../calendarioComun/components/MensajeWhatsApp";
import { DistanciaOperario, EVENTO_UBICACION_SERVICIO, UbicacionServicio } from "../../calendarioComun/components/UbicacionServicio";
import type { RespuestaServicio } from "@/lib/ubicacion-db";
import { abrirGestionPlantillaWhatsApp } from "../../calendarioComun/hooks/usePlantillaWhatsApp";
import { ListView } from "../../calendarioComun/components/ListView";
import { MonthView } from "../../calendarioComun/components/MonthView";
import { WeekView } from "../../calendarioComun/components/WeekView";
import { abrirGestionChecklist, abrirGestionComercial, useItemsChecklist, useItemsComercial } from "../../calendarioComun/hooks/useChecklist";
import { useParticipantsCount } from "../../calendarioComun/hooks/useParticipantsCount";
import { iconoChecklist, iconoComercial, permisoComercial } from "../../calendarioComun/utils/checklist";
import { capitalizeFirst, cleanBrackets, extractCliente, extractCotizacion, extractPrimeraConvocatoria, extractUsuariosCotizados, getMeta, getStableId } from "../../calendarioComun/utils/eventos";
import { serviceAccentBg, serviceBorderClass, serviceIcon } from "../../calendarioComun/utils/servicio";

interface CalendarGridPermissions {
  generalTab: 'readonly' | 'editable';
  reportesTab: 'readonly' | 'editable';
  cotizacionTab: 'readonly' | 'editable';
  rolesTab: 'readonly' | 'editable';
  comercialTab: 'readonly' | 'editable';
  comercialIndumentaria: 'readonly' | 'editable';
  comercialRefrigeriosCafe: 'readonly' | 'editable';
  fechaPrimeraConvocatoria: 'readonly' | 'editable';
  fechaSegundaConvocatoria: 'readonly' | 'editable';
}

interface CalendarGridProps {
  events: CandelarioEvent[];
  loading: boolean;
  error: string | null;
  year: number;
  view: "week" | "month" | "list" | "day";
  currentDate: Date;
  from: Date;
  to: Date;
  onRefresh?: () => void;
  permissions?: CalendarGridPermissions;
  allowTagsEditing?: boolean;
  allowConfirmacion?: boolean;
  allowChecklistEditing?: boolean;
  allowComercialEditing?: boolean;
  allowPlantillaWhatsApp?: boolean;
  user?: any;
}

function CopyDayServicesButton({ events }: { events: CandelarioEvent[] }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (ev: React.MouseEvent) => {
    ev.stopPropagation();
    const serviceEvents = events.filter(e => {
      const t = e.serviceType?.toLowerCase() || '';
      return t.includes('servicio') || t.includes('reseller');
    });

    if (serviceEvents.length === 0) return;

    const unoPorUnidad = agruparPorUnidad(serviceEvents, getStableId).map(el => el.tipo === 'servicio' ? el.evento : el.eventos[0]);
    const names = unoPorUnidad.map(e => {
      const title = cleanBrackets(e.title);
      return title.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();
    }).filter(Boolean);

    const textToCopy = names.map((n, i) => `${i + 1}. ${n}`).join('\n');
    navigator.clipboard.writeText(textToCopy);

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const serviceEventsCount = events.filter(e => {
    const t = e.serviceType?.toLowerCase() || '';
    return t.includes('servicio') || t.includes('reseller');
  }).length;
  if (serviceEventsCount === 0) return null;

  return (
    <button
      onClick={handleCopy}
      className={`p-1 rounded-md transition-colors ${copied ? 'bg-green-100 text-green-600' : 'hover:bg-muted text-muted-foreground hover:text-foreground'} area-tactil movil-md:inline-flex movil-md:items-center movil-md:gap-1 movil-md:text-xs movil-md:font-medium`}
      title="Copiar nombres de servicios"
    >
      {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      <span className="hidden movil-md:inline">Servicios</span>
    </button>
  );
}

function CopyDayPeopleListButton({ events }: { events: CandelarioEvent[] }) {
  const [copied, setCopied] = useState(false);

  const serviceEvents = events.filter(e => {
    const t = e.serviceType?.toLowerCase() || '';
    return t.includes('servicio') || t.includes('reseller');
  });

  if (serviceEvents.length === 0) return null;

  const allOperarios: any[] = serviceEvents.flatMap(e => {
    const ops: any[] = (e.meta as any)?.operarios ?? [];
    return ops.filter((o: any) => o.c_c_full_name);
  });

  const handleCopy = (ev: React.MouseEvent) => {
    ev.stopPropagation();
    if (allOperarios.length === 0) return;
    const order = ['Registro', 'Sonido', 'Virtual', 'Soporte', 'Conexion', 'Actas', 'Conductor', 'Otro'];
    const groups: Record<string, string[]> = {};
    allOperarios.forEach((o) => {
      const raw = String(o.c_funcion || 'Otro');
      let key = raw.trim();
      if (/^conexi[óo]n$/i.test(key)) key = 'Conexion';
      if (/^registro$/i.test(key)) key = 'Registro';
      if (/^sonido$/i.test(key)) key = 'Sonido';
      if (/^actas?$/i.test(key)) key = 'Actas';
      if (/^virtual$/i.test(key)) key = 'Virtual';
      if (/^soporte$/i.test(key)) key = 'Soporte';
      if (/^conductor$/i.test(key)) key = 'Conductor';
      if (!key) key = 'Otro';
      (groups[key] ||= []).push(String(o.c_c_full_name || '').trim());
    });
    const textToCopy = Object.keys(groups)
      .sort((a, b) => (order.indexOf(a) === -1 ? 999 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 999 : order.indexOf(b)))
      .map((k) => {
        const names = groups[k].filter(Boolean);
        const namesBlock = names.map((n, i) => `${i + 1}. ${n}`).join('\n');
        return `${k}:\n${namesBlock}`;
      })
      .join('\n\n');
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (allOperarios.length === 0) return null;

  return (
    <button
      onClick={handleCopy}
      className={`p-1 rounded-md transition-colors flex items-center gap-0.5 text-xs font-medium ${copied ? 'bg-blue-100 text-blue-600' : 'hover:bg-muted text-muted-foreground hover:text-foreground'} area-tactil`}
      title="Copiar listado numerado de operarios agendados"
    >
      {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Hash className="w-3.5 h-3.5" />}
      <span>{allOperarios.length}</span>
      <span className="hidden movil-md:inline ml-0.5">operarios</span>
    </button>
  );
}

function accionesDelDia(eventos: CandelarioEvent[]) {
  return (
    <>
      <CopyDayPeopleListButton events={eventos} />
      <CopyDayServicesButton events={eventos} />
    </>
  );
}

interface PersonalItem {
  id: string;
  c_c_full_name: string;
  c_registro?: string;
  c_operario_sonido?: string;
  c_actas?: string;
  c_conexion?: string;
  c_asamblea_virtual?: string;
  c_soporte?: string;
  c_funcion?: string;
  c_hora_primera_convocatoria?: string;
  c_fecha_primera_convocatoria?: string;
}

function CharacterizationIcons({ item }: { item: any }) {
  const icons: any[] = [];
  const check = (v: any) => v === 'si' || v === 'SI' || v === 'Si' || v === true;

  if (check(item.c_moto)) icons.push({ Icon: Car, fg: 'text-blue-600', label: 'Moto' });
  if (check(item.c_coronita)) icons.push({ Icon: Crown, fg: 'text-yellow-600', label: 'Coronita' });
  if (check(item.c_casa)) icons.push({ Icon: Home, fg: 'text-green-600', label: 'Modulos' });
  if (check(item.c_persona_nueva)) icons.push({ Icon: UserPlus, fg: 'text-pink-600', label: 'Persona Nueva' });
  if (check(item.c_persona)) icons.push({ Icon: Users, fg: 'text-purple-600', label: 'Reseller' });
  if (check(item.c_bolso)) icons.push({ Icon: ShoppingBag, fg: 'text-amber-600', label: 'Bolso' });
  if (check(item.c_grabacion)) icons.push({ Icon: Video, fg: 'text-red-600', label: 'Grabación' });

  if (icons.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5 pointer-coarse:flex-wrap pointer-coarse:gap-x-2">
      {icons.map((ic, idx) => (
        <span
          key={idx}
          title={ic.label}
          className="inline-flex items-center justify-center rounded transition-colors"
        >
          <ic.Icon className={`w-3.5 h-3.5 ${ic.fg}`} />
          <span className="hidden pointer-coarse:inline ml-0.5 text-[11px] font-normal text-muted-foreground">{ic.label}</span>
        </span>
      ))}
    </div>
  );
}

const SKILL_FILTERS = [
  { key: 'c_operario_sonido', label: 'Sonido' },
  { key: 'c_registro', label: 'Registro' },
  { key: 'c_actas', label: 'Actas' },
  { key: 'c_conexion', label: 'Conexión' },
  { key: 'c_asamblea_virtual', label: 'Virtual' },
  { key: 'c_soporte', label: 'Soporte' },
] as const;

function FunctionalBadges({ item }: { item: any }) {
  const roles: string[] = [];
  const check = (v: any) => v === 'si' || v === 'SI' || v === 'Si' || v === true;

  if (check(item.c_operario_sonido)) roles.push('Sonido');
  if (check(item.c_registro)) roles.push('Registro');
  if (check(item.c_actas)) roles.push('Actas');
  if (check(item.c_conexion)) roles.push('Conexión');
  if (check(item.c_asamblea_virtual)) roles.push('Virtual');
  if (check(item.c_soporte)) roles.push('Soporte');

  if (roles.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {roles.map(r => (
        <Badge key={r} variant="outline" className="text-[10px] px-1.5 py-0 bg-muted/50 border-muted-foreground/20 leading-tight pointer-coarse:text-xs">
          {r}
        </Badge>
      ))}
    </div>
  );
}

function DraggableOperator({ item, isScheduled, showHora, mostrarDistancia, masCercano }: { item: any; isScheduled: boolean; showHora?: boolean; mostrarDistancia?: boolean; masCercano?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `op-${item.id}`,
    data: item,
    disabled: isScheduled,
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`p-3 rounded-lg border bg-card shadow-sm mb-2 cursor-grab active:cursor-grabbing transition-all ${isDragging ? 'opacity-50 scale-95 z-50' : ''} ${isScheduled ? 'opacity-40 grayscale pointer-events-none' : 'hover:border-primary/50 hover:shadow-md'} pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]`}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <div className="font-bold text-xs leading-tight text-foreground truncate">{item.c_c_full_name}</div>
          <CharacterizationIcons item={item} />
        </div>

        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1">
            <IdCard className="w-3 h-3" />
            <span>{item.c_documento || 'S/N'}</span>
          </div>
          {isScheduled && <Badge tone="success" variant="outline" className="text-[9px] px-1 py-0">Agendado</Badge>}
        </div>

        {mostrarDistancia && (
          <div className="text-[11px]">
            <DistanciaOperario km={item.distancia_km} fuente={item.ubicacion_fuente} hayServicio masCercano={masCercano} />
          </div>
        )}

        {showHora && item.c_hora_primera_convocatoria && (
          <div className="flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400">
            <Clock className="w-3 h-3" />
            <span>{item.c_hora_primera_convocatoria}</span>
          </div>
        )}

        <FunctionalBadges item={item} />
      </div>
    </div>
  );
}

function QuotationDetailCard(props: React.ComponentProps<typeof QuotationDetailCardBase>) {
  return (
    <MarcoResaltado cotizaciones={[getStableId(props.e)]}>
      <QuotationDetailCardBase {...props} />
    </MarcoResaltado>
  );
}

function QuotationDetailCardBase({
  e,
  onSelect,
  onRefresh,
  user,
  observacionesPrecargadas
}: {
  e: CandelarioEvent;
  onSelect: (e: CandelarioEvent) => void;
  onRefresh?: () => void;
  user?: any;
  observacionesPrecargadas?: Record<string, string>;
}) {
  const [details, setDetails] = useState<any>(null);
  const [summary, setSummary] = useState<any>((e.meta as any)?.summary || null);
  const [ops, setOps] = useState<any[]>((e.meta as any)?.operarios || []);
  const [loading, setLoading] = useState(false);
  const cotId = e.title.match(/#?COT[-\s]?(\d+)/i)?.[1] || '';
  const normalizedCot = cotId ? `COT-${cotId}` : '';

  const [observaciones, setObservaciones] = useState(observacionesPrecargadas?.[normalizedCot] || '');
  const [obsEditing, setObsEditing] = useState(false);
  const [obsSaving, setObsSaving] = useState(false);
  const [obsInput, setObsInput] = useState(observacionesPrecargadas?.[normalizedCot] || '');

  useEffect(() => {
    setSummary((e.meta as any)?.summary || null);
    setOps((e.meta as any)?.operarios || []);
    setObservaciones(observacionesPrecargadas?.[normalizedCot] || '');
    setObsInput(observacionesPrecargadas?.[normalizedCot] || '');
  }, [e.id, e.meta, normalizedCot]);

  useEffect(() => {
    if (!normalizedCot) return;
    
    if (observacionesPrecargadas && observacionesPrecargadas.hasOwnProperty(normalizedCot)) {
      setObservaciones(observacionesPrecargadas[normalizedCot] || '');
      setObsInput(observacionesPrecargadas[normalizedCot] || '');
      return;
    }
    
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/agendas-asesorias/observaciones/${encodeURIComponent(normalizedCot)}`);
        if (res.ok && !cancelled) {
          const json = await res.json();
          setObservaciones(json.observaciones || '');
        }
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [normalizedCot]);

  const handleObsSave = async () => {
    if (!normalizedCot) return;
    setObsSaving(true);
    try {
      const res = await fetch(`/api/agendas-asesorias/observaciones/${encodeURIComponent(normalizedCot)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ c_observaciones: obsInput }),
      });
      if (res.ok) {
        setObservaciones(obsInput);
        setObsEditing(false);
      }
    } catch (err) {
      console.error('Error saving observaciones:', err);
    } finally {
      setObsSaving(false);
    }
  };

  const { isOver, setNodeRef } = useDroppable({
    id: `drop-${e.id}`,
    data: { cot: normalizedCot, event: e }
  });

  const loadData = async () => {
    if (!normalizedCot) return;
    try {
      setLoading(true);
      const [resDet, resSum, resOps] = await Promise.all([
        fetch(`/api/agendas-asesorias/detalles/${encodeURIComponent(normalizedCot)}`),
        fetch(`/api/candelario/personal/summary?cot=${encodeURIComponent(normalizedCot)}`),
        fetch(`/api/candelario/operarios?cot=${encodeURIComponent(normalizedCot)}`)
      ]);

      if (resDet.ok) setDetails(await resDet.json());
      if (resSum.ok) {
        const js = await resSum.json();
        if (js?.ok) setSummary(js.data);
      }
      if (resOps.ok) {
        const js = await resOps.json();
        const arr = Array.isArray(js?.data) ? js.data : [];
        setOps(arr);
      }
    } catch (err) {
      console.error("Error loading quotation card data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleUpdate = (ev: any) => {
      const updatedCot = ev.detail?.cotId;
      if (updatedCot && updatedCot !== normalizedCot) return;
      loadData();
    };
    window.addEventListener('candelario:event-updated', handleUpdate);
    return () => window.removeEventListener('candelario:event-updated', handleUpdate);
  }, [normalizedCot]);

  const removeOperator = async (opId: string) => {
    if (!confirm("¿Eliminar operario de esta cotización?")) return;
    try {
      const res = await fetch(`/api/candelario/operarios?id=${encodeURIComponent(opId)}`, { method: 'DELETE' });
      if (res.ok) {
        loadData();
        loadData();
        window.dispatchEvent(new CustomEvent('candelario:event-updated', { detail: { cotId: normalizedCot } }));
      }
    } catch { }
  };

  const copyWhatsApp = () => {
    const unit = details?.cliente?.c_nombre_ph_empresa || getMeta<string>(e, ['empresa']) || cleanBrackets(e.title);
    const firstCall = details?.servicio?.c_fecha_primera_convocatoria || (e.start ? new Date(e.start).toLocaleString('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true }) : '—');

    let arrivalStr = "Por confirmar";
    if (e.start) {
      const arrival = new Date(e.start);
      arrival.setMinutes(arrival.getMinutes() - 90);
      arrivalStr = arrival.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true });
    }

    const admin = details?.cliente?.c_nombre_admin || getMeta<string>(e, ['adminName']) || '—';
    const address = details?.cliente?.c_direccion_ph_empresa || details?.servicio?.c_direccion_lugar_del_servicio || getMeta<string>(e, ['direccion']) || '—';

    let personalText = "";
    if (summary) {
      const roles = [
        { key: 'sonido', label: 'Sonido' },
        { key: 'actas', label: 'Acta' },
        { key: 'virtual', label: 'Virtual' },
        { key: 'registro', label: 'Registro' },
        { key: 'conductor', label: 'Conductor' },
        { key: 'conexion', label: 'Conexión' },
        { key: 'soporte', label: 'Soporte' },
      ];
      roles.forEach(r => {
        const req = (summary.required as any)[r.key] || 0;
        const sch = (summary.scheduled as any)[r.key] || 0;
        if (req > 0 || sch > 0) {
          personalText += `\n${r.label}\n${sch} / ${req}`;
        }
      });
    }

    const opText = ops.length > 0
      ? `\n\n*Operarios agendados:*\n${ops.map(o => `• ${o.c_c_full_name} (${o.c_funcion})`).join('\n')}`
      : "";

    const text = `*🏢 Nombre de la unidad:* ${unit}
*⏰ Primera convocatoria:* ${firstCall}
*🚗 Hora de llegada:* ${arrivalStr}
*🧾 COT:* ${normalizedCot}
*👤 Nombre del Admin:* ${admin}
*📍 Dirección:* ${address}
*👥 Personal requerido:*${personalText}${opText}`;

    navigator.clipboard.writeText(text);
    alert("Resumen copiado al portapapeles");
  };

  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl border p-4 transition-all ${isOver ? 'border-primary bg-primary/5 ring-2 ring-primary/20 scale-[1.01]' : 'bg-card border-border hover:border-primary/30 shadow-sm'}`}
    >
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1 min-w-0">
          <h4 className="font-bold text-lg truncate text-primary">{details?.cliente?.c_nombre_ph_empresa || getMeta<string>(e, ['empresa']) || cleanBrackets(e.title)}</h4>
          <p className="text-sm text-muted-foreground flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" /> {details?.cliente?.c_direccion_ph_empresa || details?.servicio?.c_direccion_lugar_del_servicio || getMeta<string>(e, ['direccion']) || 'Sin dirección'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={copyWhatsApp} className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11" title="Copiar resumen WhatsApp">
            <Share2 className="w-4 h-4" />
          </button>
          <button onClick={() => onSelect(e)} className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <span className="font-medium">1ra Conv:</span>
            <span>{e.start ? new Date(e.start).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true }) : '—'}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Car className="w-4 h-4 text-muted-foreground" />
            <span className="font-medium text-blue-600">Llegada (90m):</span>
            <span className="font-bold text-blue-600">
              {(() => {
                if (!e.start) return '—';
                const d = new Date(e.start);
                d.setMinutes(d.getMinutes() - 90);
                return d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true });
              })()}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <IdCard className="w-4 h-4 text-muted-foreground" />
            <span className="font-medium">COT:</span>
            <span className="font-semibold">{normalizedCot}</span>
            {e.serviceType && (
              <Badge 
                variant="solid"
                className={`text-xs ml-2 ${
                  e.serviceType.toLowerCase().includes('reseller') 
                    ? 'bg-sky-100 text-sky-700 border-sky-400' 
                    : 'bg-orange-100 text-orange-700 border-orange-400'
                }`}
              >
                {capitalizeFirst(e.serviceType)}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <User className="w-4 h-4 text-muted-foreground" />
            <span className="font-medium">Admin:</span>
            <span className="truncate">{details?.cliente?.c_nombre_admin || getMeta<string>(e, ['adminName']) || '—'}</span>
          </div>
        </div>

        <div className="bg-muted/30 rounded-lg p-3">
          <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> Personal Requerido
          </h5>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            {summary ? [
              { key: 'sonido', label: 'Sonido' },
              { key: 'registro', label: 'Registro' },
              { key: 'actas', label: 'Actas' },
              { key: 'virtual', label: 'Virtual' },
              { key: 'soporte', label: 'Soporte' },
              { key: 'conexion', label: 'Conexión' },
              { key: 'conductor', label: 'Conductor' },
            ].map(r => {
              const req = (summary.required as any)[r.key] || 0;
              const sch = (summary.scheduled as any)[r.key] || 0;
              if (req === 0 && sch === 0) return null;
              const isFulfilled = sch >= req;
              return (
                <div key={r.key} className="flex items-center justify-between text-xs py-0.5">
                  <span className={isFulfilled ? 'text-emerald-600 font-medium' : 'text-foreground'}>{r.label}</span>
                  <span className={`font-bold ${isFulfilled ? 'text-emerald-600' : 'text-rose-500'}`}>{sch}/{req}</span>
                </div>
              );
            }) : <div className="text-[10px] text-muted-foreground italic col-span-2">Cargando requerimientos...</div>}
          </div>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-center justify-between mb-1">
          <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" /> Observaciones
          </h5>
          {!obsEditing && (
            <button
              onClick={() => { setObsInput(observaciones); setObsEditing(true); }}
              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors area-tactil"
              title="Editar observaciones"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {obsEditing ? (
          <div className="space-y-2">
            <textarea
              value={obsInput}
              onChange={(ev) => setObsInput(ev.target.value)}
              className="w-full p-2 border rounded-lg resize-none text-xs bg-background focus:ring-primary focus:border-primary outline-none"
              rows={3}
              placeholder="Escribe las observaciones aquí..."
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={handleObsSave}
                disabled={obsSaving}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors pointer-coarse:min-h-11 pointer-coarse:px-3"
              >
                <Save className="w-3 h-3" />
                {obsSaving ? 'Guardando...' : 'Guardar'}
              </button>
              <button
                onClick={() => setObsEditing(false)}
                disabled={obsSaving}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border hover:bg-muted disabled:opacity-50 transition-colors pointer-coarse:min-h-11 pointer-coarse:px-3"
              >
                <X className="w-3 h-3" />
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="p-2 bg-muted/20 rounded-lg min-h-[32px]">
            <p className="text-xs text-muted-foreground whitespace-pre-wrap">
              {observaciones || 'Sin observaciones'}
            </p>
          </div>
        )}
      </div>

      <div>
        <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Operarios Agendados</h5>
        {loading ? (
          <div className="h-10 animate-pulse bg-muted rounded-md" />
        ) : ops.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {ops.map(o => (
              <div key={o.id} className="flex flex-col gap-1 bg-background border px-3 py-2 rounded-lg text-xs group">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{o.c_c_full_name}</span>
                    <span className="text-muted-foreground text-[10px]">({o.c_funcion})</span>
                  </div>
                  <button onClick={() => removeOperator(o.id)} className="text-muted-foreground hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity pointer-coarse:opacity-100 area-tactil">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <div className="text-[10px] text-muted-foreground font-mono">{o.c_documento || '—'}</div>
                  <CharacterizationIcons item={o} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground italic border border-dashed rounded-md p-2 text-center">
            Ningún operario agendado
          </div>
        )}
      </div>
    </div>
  );
}

const CONSULTA_DIA_UNA_COLUMNA = "screen and (max-width: 767.98px), screen and (max-width: 1023.98px) and (pointer: coarse)";

function DayView({
  currentDate,
  events,
  onSelect,
  onRefresh,
  user,
  puedeEditarUbicacion = false
}: {
  currentDate: Date;
  events: CandelarioEvent[];
  onSelect: (e: CandelarioEvent) => void;
  onRefresh?: () => void;
  user?: any;
  puedeEditarUbicacion?: boolean;
}) {
  const [actualizandoDia, setActualizandoDia] = useState(false);
  const [personalResults, setPersonalResults] = useState<PersonalItem[]>([]);
  const [observacionesBatch, setObservacionesBatch] = useState<Record<string, string>>({});
  const [observacionesLoaded, setObservacionesLoaded] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingAssignment, setPendingAssignment] = useState<{ op: any, dropData: any, roles: string[] } | null>(null);
  const [skillFilter, setSkillFilter] = useState<string | null>(null);
  const [unaColumna, setUnaColumna] = useState(false);
  // Servicio contra el que se ordena la lista por cercanía ('ninguno' = orden alfabético).
  const [cercaniaCot, setCercaniaCot] = useState<string>('');
  const [cercaniaServicio, setCercaniaServicio] = useState<RespuestaServicio | null | undefined>(undefined);

  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }));

  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA_DIA_UNA_COLUMNA);
    const actualizar = () => setUnaColumna(consulta.matches);
    actualizar();
    if (typeof consulta.addEventListener === 'function') {
      consulta.addEventListener('change', actualizar);
      return () => consulta.removeEventListener('change', actualizar);
    }
    consulta.addListener(actualizar);
    return () => consulta.removeListener(actualizar);
  }, []);

  const serviceEvents = events.filter(e => {
    const t = e.serviceType?.toLowerCase() || '';
    return t.includes('servicio') || t.includes('reseller');
  });

  const cotsDelDia: { cot: string; cliente: string }[] = [];
  for (const ev of serviceEvents) {
    const crudo = (extractCotizacion(ev) || '').toUpperCase();
    if (!crudo) continue;
    const cot = crudo.startsWith('COT-') ? crudo : `COT-${crudo}`;
    if (cotsDelDia.some((c) => c.cot === cot)) continue;
    cotsDelDia.push({ cot, cliente: cleanBrackets(extractCliente(ev) || '') });
  }
  // Con un solo servicio en el día se ordena contra ese de una vez.
  const cotCercania = cotsDelDia.some((c) => c.cot === cercaniaCot)
    ? cercaniaCot
    : cotsDelDia.length === 1 && cercaniaCot !== 'ninguno' ? cotsDelDia[0].cot : '';

  const fmtDate = currentDate.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const fetchPersonalForDay = async () => {
    try {
      const dd = String(currentDate.getDate()).padStart(2, '0');
      const mm = String(currentDate.getMonth() + 1).padStart(2, '0');
      const yyyy = String(currentDate.getFullYear());
      const dateStr = `${dd}-${mm}-${yyyy}`;

      const params = new URLSearchParams();
      params.set('fecha', dateStr);
      params.set('limit', '500');
      if (cotCercania) params.set('cot', cotCercania);

      setActualizandoDia(true);
      const res = await fetch(`/api/candelario/personal?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setPersonalResults(json.data || []);
        setCercaniaServicio(cotCercania ? (json.servicio ?? null) : undefined);
      }
    } catch (e) {
      console.error("Error fetching personal for day view:", e);
    } finally {
      setActualizandoDia(false);
    }
  };

  const fetchAllObservaciones = async () => {
    const cotizaciones = serviceEvents.map(e => {
      const cotId = e.title.match(/#?COT[-\s]?(\d+)/i)?.[1] || '';
      return cotId ? `COT-${cotId}` : '';
    }).filter(Boolean);

    if (cotizaciones.length === 0) return;

    try {
      const res = await fetch(`/api/agendas-asesorias/observaciones/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cotizaciones })
      });

      if (res.ok) {
        const json = await res.json();
        setObservacionesBatch(json.observaciones || {});
        setObservacionesLoaded(true);
      }
    } catch (e) {
      console.error("Error fetching observaciones batch:", e);
    }
  };

  useEffect(() => {
    fetchPersonalForDay();
    fetchAllObservaciones();
  }, [currentDate]);

  const primeraCarga = useRef(true);
  useEffect(() => {
    if (primeraCarga.current) {
      primeraCarga.current = false;
      return;
    }
    fetchPersonalForDay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cotCercania]);

  useEffect(() => {
    const handleUpdate = () => {
      fetchPersonalForDay();
      fetchAllObservaciones();
    };
    window.addEventListener('candelario:event-updated', handleUpdate);
    return () => window.removeEventListener('candelario:event-updated', handleUpdate);
  }, [currentDate, cotCercania]);

  // Si se confirma o cambia la ubicación del servicio elegido (aquí o en su modal), se recalcula sin recargar.
  useEffect(() => {
    const alCambiar = (ev: Event) => {
      const cot = (ev as CustomEvent<{ cot?: string }>).detail?.cot;
      if (cot && cot === cotCercania) fetchPersonalForDay();
    };
    window.addEventListener(EVENTO_UBICACION_SERVICIO, alCambiar);
    return () => window.removeEventListener(EVENTO_UBICACION_SERVICIO, alCambiar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentDate, cotCercania]);

  const checkSkill = (v: any) => v === 'si' || v === 'SI' || v === 'Si' || v === true;
  const filteredPersonalResults = skillFilter
    ? personalResults.filter(p => checkSkill((p as any)[skillFilter]))
    : personalResults;

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const op = active.data.current as any;
    const dropData = over.data.current as any;
    const cot = dropData.cot;

    if (!op || !cot) return;

    const allRoles: string[] = [];
    const check = (v: any) => v === 'si' || v === 'SI' || v === 'Si' || v === true;
    if (check(op.c_operario_sonido)) allRoles.push('Sonido');
    if (check(op.c_registro)) allRoles.push('Registro');
    if (check(op.c_actas)) allRoles.push('Actas');
    if (check(op.c_conexion)) allRoles.push('Conexion');
    if (check(op.c_asamblea_virtual)) allRoles.push('Virtual');
    if (check(op.c_soporte)) allRoles.push('Soporte');

    if (allRoles.length === 0) {
      alert("Este personal no tiene una función definida en su perfil.");
      return;
    }

    if (allRoles.length === 1) {
      assignWithRole(op, dropData, allRoles[0]);
    } else {
      setPendingAssignment({ op, dropData, roles: allRoles });
    }
  };

  const assignWithRole = async (op: any, dropData: any, role: string) => {
    const cot = dropData.cot;
    try {
      const payload = {
        cot: cot.replace(/^COT-/, ''),
        nombre: op.c_c_full_name,
        funcion: role,
        hora: op.c_hora_primera_convocatoria || (dropData.event?.start ? new Date(dropData.event.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''),
        fecha: op.c_fecha_primera_convocatoria || (dropData.event?.start ? new Date(dropData.event.start).toLocaleDateString('es-ES').split('/').join('-') : ''),
        color: 'bg-white',
      };

      const res = await fetch('/api/candelario/operarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok && res.status !== 409) {
        throw new Error("Error al asignar operario");
      }

      window.dispatchEvent(new CustomEvent('candelario:event-updated', {
        detail: { cotId: `COT-${payload.cot}` }
      }));

      onRefresh?.();
      fetchPersonalForDay();
      setPendingAssignment(null);
    } catch (err) {
      alert("Error al agendar operario");
    }
  };

  const isOpScheduledAnywhere = (opName: string) => {
    return false;
  };

  const elementos = agruparPorUnidad(serviceEvents, getStableId);
  const leftEvents = unaColumna ? elementos : elementos.filter((_, i) => i % 2 === 0);
  const rightEvents = unaColumna ? [] : elementos.filter((_, i) => i % 2 !== 0);

  const tarjetaDia = (ev: CandelarioEvent) => (
    <QuotationDetailCard
      key={ev.id}
      e={ev}
      onSelect={onSelect}
      onRefresh={onRefresh}
      user={user}
      observacionesPrecargadas={observacionesBatch}
    />
  );
  const elementoDia = (el: ElementoDelDia<CandelarioEvent>) => el.tipo === 'servicio' ? tarjetaDia(el.evento) : (
    <GrupoUnidad key={el.clave} unidad={el.unidad} cotizaciones={el.cotizaciones} hora={el.hora} resumen={resumenServiciosUnidad(el.eventos, getStableId)}>
      {el.eventos.map(tarjetaDia)}
    </GrupoUnidad>
  );

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      {pendingAssignment && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 hoja:p-0">
          <div className="bg-white dark:bg-card border rounded-2xl shadow-xl max-w-sm w-full overflow-hidden animate-in fade-in zoom-in duration-200 hoja:flex hoja:flex-col hoja:h-dvh hoja:max-w-none hoja:rounded-none hoja:border-0">
            <div className="p-5 border-b bg-muted/20">
              <h3 className="font-bold text-lg">Asignar Rol</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Selecciona la función para <strong>{pendingAssignment.op.c_c_full_name}</strong> en <strong>{pendingAssignment.dropData.cot}</strong>
              </p>
            </div>
            <div className="p-4 grid grid-cols-2 gap-2 hoja:flex-1 hoja:content-start hoja:overflow-y-auto">
              {pendingAssignment.roles.map(r => (
                <button
                  key={r}
                  onClick={() => assignWithRole(pendingAssignment.op, pendingAssignment.dropData, r)}
                  className="flex items-center justify-center h-12 rounded-xl border-2 border-border hover:border-primary hover:bg-primary/5 transition-all font-medium text-sm"
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="p-4 bg-muted/10 border-t flex justify-end">
              <button
                onClick={() => setPendingAssignment(null)}
                className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground pointer-coarse:min-h-11"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between bg-white dark:bg-card border p-4 rounded-xl shadow-sm mt-4">
        <div>
          <h2 className="text-xl font-bold capitalize">{fmtDate}</h2>
          <p className="text-sm text-muted-foreground">{serviceEvents.length} servicios programados</p>
        </div>
      </div>

      <div className="mt-4 flex flex-col lg:flex-row gap-4 relative min-w-0">
        <div className="flex-1 min-w-0 space-y-4">
          {observacionesLoaded ? (
            leftEvents.map(elementoDia)
          ) : (
            leftEvents.map((_, index) => (
              <div key={index} className="rounded-xl border p-4 animate-pulse bg-muted">
                <div className="h-6 bg-muted-foreground/20 rounded mb-4"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="h-4 bg-muted-foreground/20 rounded"></div>
                    <div className="h-4 bg-muted-foreground/20 rounded"></div>
                    <div className="h-4 bg-muted-foreground/20 rounded"></div>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3">
                    <div className="h-4 bg-muted-foreground/20 rounded mb-2"></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="h-3 bg-muted-foreground/20 rounded"></div>
                      <div className="h-3 bg-muted-foreground/20 rounded"></div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
          {leftEvents.length === 0 && rightEvents.length === 0 && (
            <div className="p-12 text-center border-2 border-dashed rounded-xl bg-muted/20 col-span-full">
              <Calendar className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-muted-foreground">No hay servicios programados para este día.</p>
            </div>
          )}
        </div>

        <div className="w-full lg:w-80 xl:w-96 shrink-0 order-first lg:order-none movil-md:order-last">
          <div className="bg-white dark:bg-card border rounded-xl overflow-hidden sticky top-6 shadow-md z-10 h-[calc(100vh-3rem)] flex flex-col cajon:top-20 cajon:h-[calc(100dvh-6rem)] movil-md:static movil-md:h-auto movil-md:max-h-[75dvh]">
            <div className="p-4 border-b bg-muted/30">
              <h3 className="font-bold flex items-center justify-center gap-2 text-center">
                <UserPlus className="w-4 h-4 text-primary" /> Agendar Operarios
              </h3>
              <p className="text-xs text-muted-foreground mt-1 text-center pointer-coarse:hidden">Arrastra hacia izquierda o derecha</p>
              <p className="hidden pointer-coarse:block text-xs text-muted-foreground mt-1 text-center">Mantén pulsado un operario y arrástralo hasta un servicio</p>
              <div className="flex flex-wrap gap-1 mt-2 justify-center pointer-coarse:gap-2">
                {SKILL_FILTERS.map(sf => (
                  <button
                    key={sf.key}
                    onClick={() => setSkillFilter(prev => prev === sf.key ? null : sf.key)}
                    className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors pointer-coarse:text-xs pointer-coarse:min-h-11 pointer-coarse:px-3 ${
                      skillFilter === sf.key
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 text-muted-foreground border-muted-foreground/20 hover:border-primary/50'
                    }`}
                  >
                    {sf.label}
                  </button>
                ))}
              </div>
              {skillFilter && (
                <p className="text-[10px] text-muted-foreground text-center mt-1">
                  {filteredPersonalResults.length} de {personalResults.length} operarios
                </p>
              )}
              {cotsDelDia.length > 0 && (
                <div className="mt-3">
                  <label htmlFor="cercania-dia" className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground mb-1">
                    <Navigation className="w-3 h-3" /> Primero los más cercanos a
                  </label>
                  <select
                    id="cercania-dia"
                    value={cotCercania || 'ninguno'}
                    onChange={(e) => setCercaniaCot(e.target.value)}
                    className="w-full border rounded-lg px-2 py-1.5 text-xs bg-background pointer-coarse:min-h-11 pointer-coarse:text-sm"
                  >
                    <option value="ninguno">Sin ordenar por cercanía</option>
                    {cotsDelDia.map((c) => (
                      <option key={c.cot} value={c.cot}>
                        {c.cot}{c.cliente ? ` · ${c.cliente}` : ''}
                      </option>
                    ))}
                  </select>
                  {cotCercania && (
                    <div className="mt-2 text-left">
                      <UbicacionServicio
                        compacto
                        cot={cotCercania}
                        ubicacion={cercaniaServicio}
                        editable={puedeEditarUbicacion}
                        onCambio={(nueva) => {
                          setCercaniaServicio(nueva);
                          fetchPersonalForDay();
                        }}
                      />
                      {cercaniaServicio?.enlace && (
                        <p className="mt-1 text-[11px] text-muted-foreground" aria-live="polite">
                          {actualizandoDia ? 'Actualizando distancias…' : 'Distancia en línea recta.'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="p-4 flex-1 min-h-0 flex flex-col">

              <div key={skillFilter || 'all'} className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-1 custom-scrollbar">
                {filteredPersonalResults.length > 0 ? (
                  filteredPersonalResults.map((p, idx) => (
                    <DraggableOperator
                      key={`${p.id}-${idx}`}
                      item={p}
                      isScheduled={false}
                      showHora={!!skillFilter}
                      mostrarDistancia={!!cotCercania && !!cercaniaServicio?.enlace}
                      masCercano={idx === 0 && !!cercaniaServicio?.enlace && (p as any).distancia_km != null}
                    />
                  ))
                ) : (
                  <div className="text-center py-10">
                    <Users className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground italic">
                      {skillFilter ? 'No hay operarios con esta habilidad' : 'No se encontró personal disponible'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-4">
          {observacionesLoaded ? (
            rightEvents.map(elementoDia)
          ) : (
            rightEvents.map((_, index) => (
              <div key={index} className="rounded-xl border p-4 animate-pulse bg-muted">
                <div className="h-6 bg-muted-foreground/20 rounded mb-4"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="h-4 bg-muted-foreground/20 rounded"></div>
                    <div className="h-4 bg-muted-foreground/20 rounded"></div>
                    <div className="h-4 bg-muted-foreground/20 rounded"></div>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3">
                    <div className="h-4 bg-muted-foreground/20 rounded mb-2"></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="h-3 bg-muted-foreground/20 rounded"></div>
                      <div className="h-3 bg-muted-foreground/20 rounded"></div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </DndContext>
  );
}

export default function CalendarGrid({ events, loading, error, year, view, currentDate, from, to, onRefresh, permissions, allowTagsEditing = true, allowConfirmacion = true, allowChecklistEditing = false, allowComercialEditing = false, allowPlantillaWhatsApp = false, user }: CalendarGridProps) {
  const defaultPermissions: CalendarGridPermissions = {
    generalTab: 'readonly',
    reportesTab: 'readonly',
    cotizacionTab: 'readonly',
    rolesTab: 'readonly',
    comercialTab: 'editable',
    comercialIndumentaria: 'readonly',
    comercialRefrigeriosCafe: 'readonly',
    fechaPrimeraConvocatoria: 'editable',
    fechaSegundaConvocatoria: 'readonly'
  };

  const perms = permissions || defaultPermissions;

  const isTabEditable = (tab: keyof CalendarGridPermissions) => perms[tab] === 'editable';
  const eventsByDay = useMemo(() => {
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
  }, [events]);

  useEffect(() => {
    const handleEventUpdate = () => {
      if (onRefresh) {
        onRefresh();
      }
    };

    window.addEventListener('candelario:event-updated', handleEventUpdate);
    return () => window.removeEventListener('candelario:event-updated', handleEventUpdate);
  }, [onRefresh]);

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
  const serviciosJuntos = useMemo(() => (selected ? serviciosDeLaUnidad(eventsByDay, selected, getStableId) : null), [selected, eventsByDay]);

  const { get: getInformes, loadKeys: loadInformesKeys } = useInformesConfirmacion();
  useEffect(() => {
    const allKeys = Array.from(new Set(events.map(e => getStableId(e)))).filter(Boolean);
    if (allKeys.length === 0) return;
    loadInformesKeys(allKeys);
  }, [events, loadInformesKeys]);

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
          {from.toLocaleDateString('es-CO')} – {to.toLocaleDateString('es-CO')} • {events.length} eventos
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

      {view === "day" ? (
        <DayView currentDate={currentDate} events={events} onSelect={abrirEvento} onRefresh={onRefresh} user={user} puedeEditarUbicacion={perms.rolesTab === 'editable'} />
      ) : view === "week" ? (
        <>
          <div className="mt-3 hidden md:grid md:grid-cols-7 text-xs text-muted-foreground px-1">
            {weekDayHeaders.map((d: string) => (
              <div key={d} className="text-center font-semibold">{d}</div>
            ))}
          </div>
          <WeekView days={getWeekDays(currentDate)} eventsByDay={eventsByDay} onSelect={abrirEvento} getInformes={getInformes} accionesDia={accionesDelDia} />
        </>
      ) : view === "month" ? (
        <>
          <div className="mt-3 hidden md:grid md:grid-cols-7 text-xs text-muted-foreground px-1">
            {weekDayHeaders.map((d: string) => (
              <div key={d} className="text-center font-semibold">{d}</div>
            ))}
          </div>
          <MonthView matrix={getMonthMatrix(currentDate)} eventsByDay={eventsByDay} currentMonth={currentDate.getMonth()} onSelect={abrirEvento} getInformes={getInformes} accionesDia={accionesDelDia} />
        </>
      ) : (
        <>
          <ListView events={events} onSelect={abrirEvento} />
        </>
      )}

      {selected && (
        <EventModal
          key={selected.isSecondConvocation ? `${getStableId(selected)}-2da` : getStableId(selected)}
          event={selected}
          onClose={cerrarEvento}
          permissions={perms}
          allowTagsEditing={allowTagsEditing}
          allowConfirmacion={allowConfirmacion}
          allowChecklistEditing={allowChecklistEditing}
          allowComercialEditing={allowComercialEditing}
          allowPlantillaWhatsApp={allowPlantillaWhatsApp}
          onRefresh={onRefresh}
          serviciosUnidad={serviciosJuntos && (
            <SelectorServiciosUnidad servicios={serviciosJuntos} actual={selected} idDe={getStableId} onElegir={abrirEvento} />
          )}
        />
      )}
    </section>
  );
}

const CONSULTA_PESTANAS_DESPLAZABLES = "(max-width: 767.98px), (pointer: coarse)";

const SECCIONES_EVENTO = ["general", "reportes", "cotizacion", "roles", "comercial", "ruta", "vistas"] as const;

function EventModal({ event, onClose, permissions, allowTagsEditing = true, allowConfirmacion = true, allowChecklistEditing = false, allowComercialEditing = false, allowPlantillaWhatsApp = false, onRefresh, serviciosUnidad }: { event: CandelarioEvent; onClose: () => void; permissions?: CalendarGridPermissions; allowTagsEditing?: boolean; allowConfirmacion?: boolean; allowChecklistEditing?: boolean; allowComercialEditing?: boolean; allowPlantillaWhatsApp?: boolean; onRefresh?: () => void; serviciosUnidad?: React.ReactNode }) {
  const main = cleanBrackets(event.title);
  const mainNoCot = main.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();

  const { hasModuleAccess } = usePermissions();
  const hasAgendasAsesoriasAccess = hasModuleAccess('agendas-asesorias');

  const [user] = useAuthState(auth);
  const { toast } = useToast();

  const defaultPermissions: CalendarGridPermissions = {
    generalTab: 'readonly',
    reportesTab: 'readonly',
    cotizacionTab: 'readonly',
    rolesTab: 'readonly',
    comercialTab: 'editable',
    comercialIndumentaria: 'readonly',
    comercialRefrigeriosCafe: 'readonly',
    fechaPrimeraConvocatoria: 'editable',
    fechaSegundaConvocatoria: 'readonly'
  };

  const perms = permissions || defaultPermissions;
  const isTabEditable = (tab: keyof CalendarGridPermissions) => perms[tab] === 'editable';

  const cotRaw = extractCotizacion(event) || '';
  const cot = cotRaw.replace(/^COT[-\s]?/i, '');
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

  const [isEditingModalidad, setIsEditingModalidad] = useState(false);
  const [savingModalidad, setSavingModalidad] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  const handleSaveModalidad = async (newModalidad: string) => {
    if (!cotIdUpper) return;

    try {
      setSavingModalidad(true);

      const response = await fetch(`/api/agendas-asesorias/eleccion-servicio/${cotIdUpper}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          c_eleccion_servicio: newModalidad
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Error al actualizar modalidad');
      }

      event.serviceType = newModalidad;

      window.dispatchEvent(new CustomEvent('candelario:event-updated', {
        detail: { event, field: 'serviceType' }
      }));

      if (onRefresh) onRefresh();

      setIsEditingModalidad(false);
    } catch (error: any) {
      console.error('Error guardando modalidad:', error);
      alert('Error al guardar la modalidad: ' + error.message);
    } finally {
      setSavingModalidad(false);
    }
  };

  const [isEditingObservaciones, setIsEditingObservaciones] = useState(false);
  const [observaciones, setObservaciones] = useState((event as any).meta?.c_observaciones || (event as any).meta?.assemblyRemarks || '');
  const [tempObservaciones, setTempObservaciones] = useState(observaciones);

  const [isEditingFechaPrimera, setIsEditingFechaPrimera] = useState(false);
  const [tempFechaPrimera, setTempFechaPrimera] = useState('');
  const [savingFechaPrimera, setSavingFechaPrimera] = useState(false);

  const [isEditingFechaSegunda, setIsEditingFechaSegunda] = useState(false);
  const [tempFechaSegunda, setTempFechaSegunda] = useState('');
  const [savingFechaSegunda, setSavingFechaSegunda] = useState(false);

  const [confirmacionInfo, setConfirmacionInfo] = useState<{
    confirmadoPor: string | null;
    fechaConfirmacion: string | null;
    comentario?: string | null;
  }>({ confirmadoPor: null, fechaConfirmacion: null });
  const [dialogoConfirmar, setDialogoConfirmar] = useState(false);
  const [dialogoDeshacer, setDialogoDeshacer] = useState(false);
  const [guardandoConfirmacion, setGuardandoConfirmacion] = useState(false);
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const conConfirmacionCliente = hasAgendasAsesoriasAccess && allowConfirmacion;
  const [confirmacionCliente, setConfirmacionCliente] = useState<ConfirmacionCliente | null>(() => {
    const meta = (event as any).meta;
    return meta?.confirmadoCliente === 'si' ? { por: meta.confirmadoClientePor ?? null, fecha: meta.fechaConfirmacionCliente ?? null } : null;
  });
  const [dialogoCliente, setDialogoCliente] = useState<'confirmar' | 'deshacer' | null>(null);
  const [guardandoCliente, setGuardandoCliente] = useState(false);
  const [errorCliente, setErrorCliente] = useState<string | null>(null);
  useRegistrarVistaCalendario(cotRaw, true);
  const confirmacionEnVivo = useCambioConfirmacionEnVivo(cotRaw, (cambio) => {
    setConfirmacionInfo(cambio.tipo === 'confirmada'
      ? { confirmadoPor: cambio.nombre || '—', fechaConfirmacion: cambio.en, comentario: cambio.comentario }
      : { confirmadoPor: null, fechaConfirmacion: null });
    setErrorConfirmacion(null);
    if (cambio.tipo === 'confirmada') setDialogoConfirmar(false);
    else setDialogoDeshacer(false);
  });
  const resaltadoConfirmacion = useResaltadoConfirmacion(cotRaw);

  const [clienteTelefono, setClienteTelefono] = useState<string>('');
  const [clienteAdminName, setClienteAdminName] = useState<string>('');

  const [cotLoading, setCotLoading] = useState(false);
  const [cotError, setCotError] = useState<string | null>(null);
  const [cotHeaderData, setCotHeaderData] = useState<any>(null);
  const [cotItems, setCotItems] = useState<any[]>([]);

  const [serviceTags, setServiceTags] = useState<string>('');
  const [loadingTags, setLoadingTags] = useState(false);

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

  useEffect(() => {
    const fetchServiceTags = async () => {
      if (!cotIdUpper) {
        setServiceTags('');
        return;
      }

      try {
        setLoadingTags(true);
        const response = await fetch(`/api/agendas-asesorias/detalles/${encodeURIComponent(cotIdUpper)}`);
        const result = await response.json();

        if (!result.error && result.servicio) {
          setServiceTags(result.servicio.c_service_tags || '');
        } else {
          setServiceTags('');
        }
      } catch (error) {
        console.error('Error al cargar tags del servicio:', error);
        setServiceTags('');
      } finally {
        setLoadingTags(false);
      }
    };

    fetchServiceTags();
  }, [cotIdUpper]);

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
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragCounter, setDragCounter] = useState<number>(0);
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
    c_moto?: string;
    c_coronita?: string;
    c_casa?: string;
    c_persona?: string;
    c_persona_nueva?: string;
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
    c_moto?: string;
    c_coronita?: string;
    c_casa?: string;
    c_persona?: string;
    c_persona_nueva?: string;
    c_documento?: string;
    /** Solo con `cot`: distancia en línea recta al servicio. */
    distancia_km?: number | null;
    ubicacion_fuente?: 'perfil' | 'alegra' | null;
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
  // undefined = todavía no se sabe; null = el servicio no tiene ubicación.
  const [perServicio, setPerServicio] = useState<RespuestaServicio | null | undefined>(undefined);
  const perCot = cotRaw ? (cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`) : '';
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
      if (perCot) params.set('cot', perCot);
      const res = await fetch(`/api/candelario/personal?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const arr = Array.isArray(json?.data) ? json.data : [];
      setPerResults(arr);
      if (perCot) setPerServicio(json?.servicio ?? null);
    } catch (e: any) {
      setPerError('No se pudo cargar el personal.');
      setPerResults([]);
    } finally {
      setPerLoading(false);
    }
  }, [perNombre, perFecha, perFuncion, perLimit, perCot]);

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
      console.log('🔍 Modal Debug - Iniciando carga de confirmación para cotización:', cotRaw);

      if (!cotRaw) {
        console.log('🔍 Modal Debug - No hay cotización, limpiando estado');
        setConfirmacionInfo({ confirmadoPor: null, fechaConfirmacion: null });
        return;
      }

      try {
        const id = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;
        console.log('🔍 Modal Debug - ID normalizado:', id);

        const response = await fetch(`/api/agendas-asesorias/cotizacion/${encodeURIComponent(id)}/confirmacion-info`);

        if (response.ok) {
          const data = await response.json();
          console.log('🔍 Modal Debug - Respuesta API:', data);

          if (data.success) {
            if (data.data.confirmacionCliente !== undefined) setConfirmacionCliente(data.data.confirmacionCliente);
            if (data.data.confirmadoCalendario === 'si') {
              console.log('🔍 Modal Debug - Cotización confirmada, actualizando estado');
              setConfirmacionInfo({
                confirmadoPor: data.data.confirmadoPor,
                fechaConfirmacion: data.data.fechaConfirmacion,
                comentario: data.data.comentario ?? null,
              });
            } else {
              console.log('🔍 Modal Debug - Cotización no confirmada, limpiando estado');
              setConfirmacionInfo({ confirmadoPor: null, fechaConfirmacion: null });
            }
          }
        } else {
          console.log('🔍 Modal Debug - Error en respuesta API:', response.status);
          setConfirmacionInfo({ confirmadoPor: null, fechaConfirmacion: null });
        }
      } catch (error) {
        console.error('🔍 Modal Debug - Error al cargar información de confirmación:', error);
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
    if (!repEditing) return;
    const loadFirmas = async () => {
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

  const toggleComercialCheck = async (key: string) => {
    if (!persistKeyU || !checks) return;
    try {
      const currentValue = (checks as any)[key] || false;
      const newValue = !currentValue;

      console.log(`Toggle ${key}: ${currentValue} -> ${newValue}`);

      setChecks((prev) => {
        const updated = { ...(prev || {}), [key]: newValue };
        console.log('Estado actualizado inmediatamente:', updated);
        return updated;
      });

      const res = await fetch('/api/candelario/checks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: persistKeyU, updates: { [key]: newValue } }),
      });

      if (!res.ok) {
        console.error('Error en API:', res.status);
        setChecks((prev) => {
          const reverted = { ...(prev || {}), [key]: currentValue };
          console.log('Estado revertido por error API:', reverted);
          return reverted;
        });
        return;
      }

      console.log('API actualizada correctamente');

      try {
        window.dispatchEvent(new CustomEvent('candelario:checks-updated', {
          detail: { key: persistKeyU, updates: { [key]: newValue } }
        }));
      } catch (e) {
        console.error('Error en evento global:', e);
      }
    } catch (error) {
      console.error('Error en toggleComercialCheck:', error);
    }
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

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragCounter(prev => prev + 1);
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragCounter(prev => prev - 1);
    if (dragCounter === 1) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    setDragCounter(0);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUploadComercialFiles(e.dataTransfer.files);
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

  const CharacterizationIcons = ({ item }: { item: any }) => {
    const icons: any[] = [];
    const check = (v: any) => v === 'si' || v === 'SI' || v === 'Si' || v === true;

    if (check(item.c_moto)) icons.push({ Icon: Car, fg: 'text-blue-600', label: 'Moto' });
    if (check(item.c_coronita)) icons.push({ Icon: Crown, fg: 'text-yellow-600', label: 'Coronita' });
    if (check(item.c_casa)) icons.push({ Icon: Home, fg: 'text-green-600', label: 'Modulos' });
    if (check(item.c_persona_nueva)) icons.push({ Icon: UserPlus, fg: 'text-pink-600', label: 'Persona Nueva' });
    if (check(item.c_persona)) icons.push({ Icon: Users, fg: 'text-purple-600', label: 'Reseller' });
    if (check(item.c_bolso)) icons.push({ Icon: ShoppingBag, fg: 'text-amber-600', label: 'Bolso' });
    if (check(item.c_grabacion)) icons.push({ Icon: Video, fg: 'text-red-600', label: 'Grabación' });

    if (icons.length === 0) return null;

    return (
      <div className="flex items-center gap-1.5 mt-0.5 pointer-coarse:flex-wrap pointer-coarse:gap-x-2">
        {icons.map((ic, idx) => (
          <span
            key={idx}
            title={ic.label}
            aria-label={ic.label}
            className="cursor-pointer inline-flex items-center justify-center p-0.5 hover:bg-muted/50 rounded transition-colors"
          >
            <ic.Icon className={`w-3.5 h-3.5 ${ic.fg}`} />
            <span className="hidden pointer-coarse:inline ml-0.5 text-[11px] text-muted-foreground">{ic.label}</span>
          </span>
        ))}
      </div>
    );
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
      onClick={disabled ? undefined : onClick}
      disabled={checked || disabled}
      className={`
        inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors pointer-coarse:min-h-11
        ${checked
          ? 'bg-green-100 text-green-800 border border-green-200 cursor-not-allowed'
          : disabled
            ? 'bg-muted/50 text-muted-foreground/60 border border-border cursor-not-allowed'
            : 'bg-muted hover:bg-muted/80 text-foreground border border-border hover:border-primary/50'
        }
      `}
    >
      {icon}
      <span>{label}</span>
      {checked && <span className="text-green-600">✓</span>}
    </button>
  );

  const CheckBadgeToggle: React.FC<{
    label: string;
    checked: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    disabled?: boolean;
  }> = ({ label, checked, onClick, icon, disabled = false }) => (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`
        inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors pointer-coarse:min-h-11
        ${checked
          ? 'bg-green-100 text-green-800 border border-green-200 hover:bg-green-200'
          : disabled
            ? 'bg-muted/50 text-muted-foreground/60 border border-border cursor-not-allowed'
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

  const abrirConfirmacion = () => {
    if (!cotRaw) {
      toast({ variant: 'destructive', title: 'No hay número de cotización disponible' });
      return;
    }
    setErrorConfirmacion(null);
    setDialogoConfirmar(true);
  };

  const abrirDeshacer = () => {
    if (!cotRaw) {
      toast({ variant: 'destructive', title: 'No hay número de cotización disponible' });
      return;
    }
    setErrorConfirmacion(null);
    setDialogoDeshacer(true);
  };

  const handleConfirmar = async (comentario: string) => {
    if (!cotRaw) return;

    setGuardandoConfirmacion(true);
    setErrorConfirmacion(null);
    try {
      const confirmadoPor = user?.displayName || user?.email || 'Usuario desconocido';

      const response = await fetchPanel('/api/agendas-asesorias/cotizacion/confirmar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cotizacion: cotRaw,
          confirmadoPor: confirmadoPor,
          comentario,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Error al confirmar la cotización');
      }

      const result = await response.json();
      if (result.success) {
        const ahoraBogota = new Date();
        const opciones: Intl.DateTimeFormatOptions = {
          timeZone: 'America/Bogota',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        };
        const formatter = new Intl.DateTimeFormat('en-CA', opciones);
        const partes = formatter.formatToParts(ahoraBogota);
        const fechaBogota = partes.reduce((acc, parte) => {
          acc[parte.type] = parte.value;
          return acc;
        }, {} as any);

        const fechaConfirmacionBogota = `${fechaBogota.year}-${fechaBogota.month}-${fechaBogota.day} ${fechaBogota.hour}:${fechaBogota.minute}:${fechaBogota.second}`;

        const comentarioGuardado: string | null = result.data?.comentario ?? null;
        const quienConfirmo: string = result.data?.confirmadoPor || confirmadoPor;
        setConfirmacionInfo({
          confirmadoPor: quienConfirmo,
          fechaConfirmacion: fechaConfirmacionBogota,
          comentario: comentarioGuardado,
        });
        setDialogoConfirmar(false);

        const resumenComentario = comentarioGuardado && comentarioGuardado.length > 180
          ? `${comentarioGuardado.slice(0, 180).trimEnd()}…`
          : comentarioGuardado;
        toast({
          variant: 'success',
          title: `Cotización ${cotRaw} confirmada`,
          description: resumenComentario
            ? `Por ${quienConfirmo}. Se avisó a las demás áreas. Comentario: ${resumenComentario}`
            : `Por ${quienConfirmo}. Se avisó a las demás áreas.`,
          duration: resumenComentario ? 8000 : 4000,
        });
        onClose();
        window.dispatchEvent(new CustomEvent('candelario:status-changed'));
        onRefresh?.();
      } else {
        throw new Error(result.message || 'Error al confirmar');
      }
    } catch (error: any) {
      console.error('Error al confirmar cotización:', error);
      setErrorConfirmacion('Error al confirmar la cotización: ' + error.message);
    } finally {
      setGuardandoConfirmacion(false);
    }
  };

  const handleDesconfirmar = async () => {
    if (!cotRaw) return;

    setGuardandoConfirmacion(true);
    setErrorConfirmacion(null);
    try {
      const desconfirmadoPor = user?.displayName || user?.email || 'Usuario desconocido';

      const response = await fetchPanel('/api/agendas-asesorias/cotizacion/desconfirmar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cotizacion: cotRaw,
          desconfirmadoPor: desconfirmadoPor,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Error al desconfirmar la cotización');
      }

      const result = await response.json();
      if (result.success) {
        setConfirmacionInfo({
          confirmadoPor: null,
          fechaConfirmacion: null,
        });
        setDialogoDeshacer(false);

        toast({
          variant: 'success',
          title: `Cotización ${cotRaw} desconfirmada`,
          description: `Por ${result.data?.desconfirmadoPor || desconfirmadoPor}.`,
        });
        onClose();
        window.dispatchEvent(new CustomEvent('candelario:status-changed'));
        onRefresh?.();
      } else {
        throw new Error(result.message || 'Error al desconfirmar');
      }
    } catch (error: any) {
      console.error('Error al desconfirmar cotización:', error);
      setErrorConfirmacion('Error al desconfirmar la cotización: ' + error.message);
    } finally {
      setGuardandoConfirmacion(false);
    }
  };

  const abrirDialogoCliente = (tipo: 'confirmar' | 'deshacer') => {
    if (!cotRaw) {
      toast({ variant: 'destructive', title: 'No hay número de cotización disponible' });
      return;
    }
    setErrorCliente(null);
    setDialogoCliente(tipo);
  };

  const guardarConfirmacionCliente = async (method: 'POST' | 'DELETE') => {
    setGuardandoCliente(true);
    setErrorCliente(null);
    try {
      const response = await fetchPanel('/api/agendas-asesorias/cotizacion/confirmacion-cliente', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cotizacion: cotRaw }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok && response.status !== 409) {
        throw new Error(result.message || 'No se pudo guardar');
      }
      const nueva: ConfirmacionCliente | null = method === 'POST' ? (result.data ?? null) : null;
      const cuando = nueva ? fechaConfirmacionTexto(nueva.fecha) : '';
      setConfirmacionCliente(nueva);
      setDialogoCliente(null);
      toast(response.ok
        ? {
          variant: 'success',
          title: method === 'POST' ? `Cotización ${cotRaw} confirmada al cliente` : `Se deshizo la confirmación al cliente de ${cotRaw}`,
          description: `Por ${(method === 'POST' ? nueva?.por : result.data?.por) || '—'}${cuando ? ` · ${cuando}` : ''}.`,
        }
        : { variant: 'info', title: result.message || 'La cotización ya había cambiado', description: cuando || undefined });
      onRefresh?.();
    } catch (error: any) {
      console.error('Error al guardar la confirmación al cliente:', error);
      setErrorCliente(error.message || 'No se pudo guardar');
    } finally {
      setGuardandoCliente(false);
    }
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

  const handleSaveFechaSegunda = async (forceNull = false) => {
    if (!cotIdUpper) return;

    try {
      setSavingFechaSegunda(true);

      const valueToSend = forceNull ? null : tempFechaSegunda || null;

      console.log('🗑️ Enviando a API:', {
        id: cotIdUpper,
        segundaConvocatoriaISO: valueToSend
      });

      const response = await fetch('/api/candelario/servicio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cotIdUpper,
          segundaConvocatoriaISO: valueToSend
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Error al actualizar fecha segunda convocatoria');
      }

      const result = await response.json();
      console.log('✅ Respuesta API:', result);

      if (result.ok) {
        const updatedEvent = { ...event };
        if (!updatedEvent.meta) updatedEvent.meta = {};
        
        if (valueToSend) {
          updatedEvent.meta.segundaConvocatoria = result.data.c_fecha_segunda_convocatoria;
          updatedEvent.meta.fechaSegundaConvocatoria = result.data.c_fecha_segunda_convocatoria;
          updatedEvent.meta.c_fecha_segunda_convocatoria = result.data.c_fecha_segunda_convocatoria;
          updatedEvent.meta.secondStartISO = new Date(valueToSend).toISOString();
          console.log('📅 Fecha actualizada:', valueToSend);
        } else {
          delete updatedEvent.meta.segundaConvocatoria;
          delete updatedEvent.meta.fechaSegundaConvocatoria;
          delete updatedEvent.meta.c_fecha_segunda_convocatoria;
          delete updatedEvent.meta.secondStartISO;
          console.log('🗑️ Campos eliminados del meta');
        }

        window.dispatchEvent(new CustomEvent('candelario:event-updated', {
          detail: { event: updatedEvent, field: 'segundaConvocatoria' }
        }));

        if (onRefresh) {
          onRefresh();
        }

        setIsEditingFechaSegunda(false);
        setTempFechaSegunda('');
      } else {
        throw new Error(result.message || 'Error al actualizar fecha segunda convocatoria');
      }
    } catch (error: any) {
      console.error('Error guardando fecha segunda convocatoria:', error);
      alert('Error al guardar la fecha: ' + error.message);
    } finally {
      setSavingFechaSegunda(false);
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
            <div className={`flex ${conConfirmacionCliente ? 'items-start' : 'items-center'} gap-2 pointer-coarse:flex-wrap pointer-coarse:justify-end movil-md:contents`}>
              <div className={conConfirmacionCliente ? 'flex flex-col items-end gap-2 movil-md:contents' : 'contents'}>
              <div className={conConfirmacionCliente ? 'flex items-center gap-2 pointer-coarse:flex-wrap pointer-coarse:justify-end movil-md:contents' : 'contents'}>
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
              {hasAgendasAsesoriasAccess && allowConfirmacion && (
                <>
                  {confirmacionInfo.confirmadoPor ? (
                    <div className="flex items-center gap-2 movil-md:basis-full">
                      <button
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-500 text-white cursor-not-allowed transition-colors text-base font-medium pointer-coarse:min-h-11 movil-md:px-3 movil-md:text-sm"
                        title={`Cotización confirmada por ${confirmacionInfo.confirmadoPor}`}
                        disabled
                      >
                        <CheckCircle className="w-5 h-5" />
                        <span>Confirmado</span>
                      </button>
                      <button
                        onClick={abrirDeshacer}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors text-base font-medium pointer-coarse:min-h-11 movil-md:text-sm"
                        title="Deshacer confirmación"
                      >
                        <X className="w-4 h-4" />
                        <span>Deshacer</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={abrirConfirmacion}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors text-base font-medium pointer-coarse:min-h-11 movil-md:px-3 movil-md:text-sm"
                      title="Confirmar cotización"
                    >
                      <CheckCircle className="w-5 h-5" />
                      <span>Confirmar</span>
                    </button>
                  )}
                  {dialogoConfirmar && (
                    <ConfirmarCotizacionDialogo
                      cotizacion={cotRaw}
                      guardando={guardandoConfirmacion}
                      error={errorConfirmacion}
                      onCancelar={() => setDialogoConfirmar(false)}
                      onConfirmar={handleConfirmar}
                    />
                  )}
                  {dialogoDeshacer && (
                    <DeshacerConfirmacionDialogo
                      cotizacion={cotRaw}
                      guardando={guardandoConfirmacion}
                      error={errorConfirmacion}
                      onCancelar={() => setDialogoDeshacer(false)}
                      onDeshacer={handleDesconfirmar}
                    />
                  )}
                </>
              )}
              </div>
              {conConfirmacionCliente && (
                <>
                  {confirmacionCliente ? (
                    <div className="flex items-center gap-2 movil-md:basis-full">
                      <button
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-500 text-white cursor-not-allowed transition-colors text-base font-medium pointer-coarse:min-h-11 movil-md:px-3 movil-md:text-sm"
                        title={`Confirmada al cliente por ${confirmacionCliente.por || '—'}${confirmacionCliente.fecha ? ` · ${fechaConfirmacionTexto(confirmacionCliente.fecha)}` : ''}`}
                        disabled
                      >
                        <UserCheck className="w-5 h-5" />
                        <span>Confirmado al cliente</span>
                      </button>
                      <button
                        onClick={() => abrirDialogoCliente('deshacer')}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors text-base font-medium pointer-coarse:min-h-11 movil-md:text-sm"
                        title="Deshacer confirmación al cliente"
                      >
                        <X className="w-4 h-4" />
                        <span>Deshacer</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => abrirDialogoCliente('confirmar')}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors text-base font-medium pointer-coarse:min-h-11 movil-md:px-3 movil-md:text-sm"
                      title="Confirmación al cliente"
                    >
                      <UserCheck className="w-5 h-5" />
                      <span>Confirmación al cliente</span>
                    </button>
                  )}
                  {dialogoCliente === 'confirmar' && (
                    <ConfirmarClienteDialogo
                      cotizacion={cotRaw}
                      guardando={guardandoCliente}
                      error={errorCliente}
                      onCancelar={() => setDialogoCliente(null)}
                      onConfirmar={() => guardarConfirmacionCliente('POST')}
                    />
                  )}
                  {dialogoCliente === 'deshacer' && (
                    <DeshacerConfirmacionDialogo
                      cotizacion={cotRaw}
                      guardando={guardandoCliente}
                      error={errorCliente}
                      titulo="Deshacer confirmación al cliente"
                      pregunta={`¿Está seguro que desea deshacer la confirmación al cliente de la cotización ${cotRaw}?`}
                      onCancelar={() => setDialogoCliente(null)}
                      onDeshacer={() => guardarConfirmacionCliente('DELETE')}
                    />
                  )}
                </>
              )}
              </div>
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
                      {isEditingFechaPrimera && isTabEditable('fechaPrimeraConvocatoria') ? (
                        <div className="flex items-center gap-2 movil-md:flex-wrap">
                          <input
                            type="datetime-local"
                            value={tempFechaPrimera}
                            onChange={(e) => setTempFechaPrimera(e.target.value)}
                            className="flex-1 px-2 py-1 text-sm border border-border rounded-md bg-background pointer-coarse:min-h-11 movil-md:basis-full"
                            disabled={savingFechaPrimera}
                          />
                          <button
                            onClick={() => handleSaveFechaPrimera()}
                            disabled={savingFechaPrimera || !tempFechaPrimera}
                            className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-4"
                          >
                            {savingFechaPrimera ? 'Guardando...' : 'Guardar'}
                          </button>
                          <button
                            onClick={() => {
                              setIsEditingFechaPrimera(false);
                              setTempFechaPrimera('');
                            }}
                            disabled={savingFechaPrimera}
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
                            className={`opacity-0 group-hover:opacity-100 transition-opacity p-1 text-xs bg-muted hover:bg-muted/80 rounded pointer-coarse:opacity-100 pointer-coarse:p-2 area-tactil ${!isTabEditable('fechaPrimeraConvocatoria') ? 'hidden' : ''}`}
                            disabled={!isTabEditable('fechaPrimeraConvocatoria')}
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </dd>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-sm font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        Fecha 2da convocatoria
                      </span>
                    </dt>
                    <dd className="text-sm">
                      {isEditingFechaSegunda && isTabEditable('fechaSegundaConvocatoria') ? (
                        <div className="flex items-center gap-2 movil-md:flex-wrap">
                          <input
                            type="datetime-local"
                            value={tempFechaSegunda}
                            onChange={(e) => setTempFechaSegunda(e.target.value)}
                            className="flex-1 px-2 py-1 text-sm border border-border rounded-md bg-background pointer-coarse:min-h-11 movil-md:basis-full"
                            disabled={savingFechaSegunda}
                          />
                          <button
                            onClick={() => handleSaveFechaSegunda()}
                            disabled={savingFechaSegunda}
                            className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-4"
                          >
                            {savingFechaSegunda ? 'Guardando...' : 'Guardar'}
                          </button>
                          <button
                            onClick={() => {
                              setTempFechaSegunda('');
                              handleSaveFechaSegunda(true);
                            }}
                            disabled={savingFechaSegunda}
                            className="px-2 py-1 text-xs bg-destructive text-destructive-foreground rounded-md hover:bg-destructive/90 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-3"
                            title="Eliminar fecha"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => {
                              setIsEditingFechaSegunda(false);
                              setTempFechaSegunda('');
                            }}
                            disabled={savingFechaSegunda}
                            className="px-2 py-1 text-xs bg-muted text-muted-foreground rounded-md hover:bg-muted/80 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-4"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between group">
                          <span>{fmtDate((event as any).meta?.secondStartISO || (event as any).meta?.c_fecha_segunda_convocatoria || (event as any).meta?.segundaConvocatoria || null)}</span>
                          {isTabEditable('fechaSegundaConvocatoria') && (
                            <button
                              onClick={() => {
                                const segundaConv = new Date((event as any).meta?.secondStartISO || (event as any).meta?.c_fecha_segunda_convocatoria || (event as any).meta?.segundaConvocatoria || '');
                                if (!isNaN(segundaConv.getTime())) {
                                  setTempFechaSegunda(inputFechaHoraColombia(segundaConv));
                                }
                                setIsEditingFechaSegunda(true);
                              }}
                              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-xs bg-muted hover:bg-muted/80 rounded pointer-coarse:opacity-100 pointer-coarse:p-2 area-tactil"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </dd>
                  </div>
                  <InfoField label={<span className="inline-flex items-center gap-2"><MapPin className="w-4 h-4" /> Dirección</span>} value={fmtText(event.meta?.direccion || '')} />
                  <div className="space-y-1">
                    <dt className="text-sm font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-2">
                        <Wrench className="w-4 h-4" />
                        Modalidad
                      </span>
                    </dt>
                    <dd className="text-sm">
                      {isEditingModalidad ? (
                        <div className="flex items-center gap-2">
                          <select
                            defaultValue={event.serviceType || 'servicio'}
                            onChange={(e) => handleSaveModalidad(e.target.value)}
                            onBlur={() => setIsEditingModalidad(false)}
                            className="flex-1 px-2 py-1 text-sm border border-border rounded-md bg-background pointer-coarse:min-h-11 movil-md:basis-full"
                            disabled={savingModalidad}
                            autoFocus
                          >
                            <option value="servicio">Servicio</option>
                            <option value="alquiler">Alquiler</option>
                            <option value="reseller">Reseller</option>
                          </select>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between group">
                          <span className="capitalize">{fmtText(event.serviceType)}</span>
                          <button
                            onClick={() => setIsEditingModalidad(true)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-xs bg-muted hover:bg-muted/80 rounded pointer-coarse:opacity-100 pointer-coarse:p-2 area-tactil"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </dd>
                  </div>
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
                    <CheckCircle className="w-5 h-5" />
                    Cotización Confirmada
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <InfoField
                      label={<span className="inline-flex items-center gap-2"><Users className="w-4 h-4" /> Confirmado por</span>}
                      value={fmtText(confirmacionInfo.confirmadoPor)}
                    />
                    <InfoField
                      label={<span className="inline-flex items-center gap-2"><Calendar className="w-4 h-4" /> Fecha de confirmación</span>}
                      value={confirmacionInfo.fechaConfirmacion ? fmtDate(confirmacionInfo.fechaConfirmacion) : '—'}
                    />
                    {confirmacionInfo.comentario && (
                      <div className="md:col-span-2">
                        <InfoField
                          label={<span className="inline-flex items-center gap-2"><MessageSquareText className="w-4 h-4" /> Comentario</span>}
                          value={<span className="whitespace-pre-line break-words">{confirmacionInfo.comentario}</span>}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {conConfirmacionCliente && confirmacionCliente && (
                <div className="bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-800 rounded-lg p-4">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-violet-800 dark:text-violet-200">
                    <UserCheck className="w-5 h-5" />
                    Confirmada al cliente
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <InfoField
                      label={<span className="inline-flex items-center gap-2"><Users className="w-4 h-4" /> Confirmado por</span>}
                      value={fmtText(confirmacionCliente.por)}
                    />
                    <InfoField
                      label={<span className="inline-flex items-center gap-2"><Calendar className="w-4 h-4" /> Fecha de confirmación</span>}
                      value={confirmacionCliente.fecha ? fmtDate(confirmacionCliente.fecha) : '—'}
                    />
                  </div>
                </div>
              )}

              <div className="bg-muted/20 rounded-lg p-4">
                {loadingTags ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                    Cargando tags...
                  </div>
                ) : allowTagsEditing ? (
                  <TagsEditor
                    currentTags={serviceTags}
                    cotizacionId={cotIdUpper}
                    onTagsUpdated={(newTags) => {
                      setServiceTags(newTags.join(';'));
                      (event as any).meta = {
                        ...(event as any).meta,
                        serviceTags: newTags,
                        tags: newTags
                      };
                      setTimeout(() => onRefresh?.(), 500);
                    }}
                  />
                ) : (
                  <>
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <Tag className="w-5 h-5" />
                      Tags y Etiquetas
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {Array.isArray((event as any).meta?.tags) && (event as any).meta.tags.length > 0
                        ? (event as any).meta.tags.map((t: string) => (
                          <Badge
                            key={t}
                            variant="solid"
                            colorClass={resolveTagClasses(t, 'solid')}
                            className="text-sm px-3 py-1"
                          >
                            {t}
                          </Badge>
                        ))
                        : <span className="text-muted-foreground text-sm">Sin tags asignados</span>
                      }
                    </div>
                  </>
                )}
              </div>

              <div className="bg-muted/20 rounded-lg p-4">
                <div className="mb-4 flex items-center gap-2">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5" />
                    Documentos y Verificaciones
                  </h3>
                  {allowChecklistEditing && (
                    <button
                      type="button"
                      onClick={() => abrirGestionChecklist()}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar checklist
                    </button>
                  )}
                </div>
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
                <div className="mb-4 flex items-center gap-2">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <BadgeDollarSign className="w-5 h-5" />
                    Comercial
                  </h3>
                  {allowComercialEditing && (
                    <button
                      type="button"
                      onClick={() => abrirGestionComercial()}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar ítems
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {itemsComercial.map((item) => {
                    const Icono = iconoComercial(item);
                    const permiso = permisoComercial(item);
                    return item.reversible ? (
                      <CheckBadgeToggle
                        key={item.clave}
                        label={item.nombre}
                        checked={checks?.[item.clave] || false}
                        onClick={() => toggleComercialCheck(item.clave)}
                        icon={<Icono className="w-4 h-4" />}
                        disabled={!isTabEditable(permiso)}
                      />
                    ) : (
                      <CheckBadge
                        key={item.clave}
                        label={item.nombre}
                        checked={checks?.[item.clave] || false}
                        onClick={() => markModal(item.clave)}
                        icon={<Icono className="w-4 h-4" />}
                        disabled={!isTabEditable(permiso)}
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
                                disabled={!isTabEditable('comercialTab')}
                                className="p-1 rounded hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed area-tactil"
                                title="Eliminar"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors movil:p-4 ${isDragging
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20'
                      : 'border-gray-300 bg-gray-50 dark:bg-gray-800/50 hover:border-gray-400'
                      } ${!isTabEditable('comercialTab') ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                    onDragEnter={isTabEditable('comercialTab') ? handleDragEnter : undefined}
                    onDragLeave={isTabEditable('comercialTab') ? handleDragLeave : undefined}
                    onDragOver={isTabEditable('comercialTab') ? handleDragOver : undefined}
                    onDrop={isTabEditable('comercialTab') ? handleDrop : undefined}
                    onClick={() => isTabEditable('comercialTab') && comercialFileInputRef.current?.click()}
                  >
                    <input
                      ref={comercialFileInputRef}
                      type="file"
                      multiple
                      accept="application/pdf,image/*"
                      onChange={(e) => handleUploadComercialFiles(e.target.files)}
                      disabled={comercialUploading || !isTabEditable('comercialTab')}
                      className="hidden"
                    />

                    <div className="flex flex-col items-center space-y-4">
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center ${isDragging ? 'bg-blue-100 dark:bg-blue-900/30' : 'bg-gray-100 dark:bg-gray-700'
                        }`}>
                        <Upload className={`w-8 h-8 ${isDragging ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400'}`} />
                      </div>

                      <div className="space-y-2">
                        <p className={`text-lg font-medium ${isDragging ? 'text-blue-600 dark:text-blue-400' : 'text-gray-700 dark:text-gray-300'
                          }`}>
                          {isDragging ? 'Suelta los archivos aquí' : 'Suelta archivos aquí o haz clic para subirlos'}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Archivos permitidos: PDF e imágenes (PNG, JPG, JPEG, GIF, WebP)
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={comercialUploading || !isTabEditable('comercialTab')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors pointer-coarse:min-h-11 ${comercialUploading || !isTabEditable('comercialTab')
                          ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                          : 'bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600'
                          }`}
                      >
                        <FileText className="w-4 h-4" />
                        {comercialUploading ? 'Subiendo...' : 'Elegir archivo'}
                      </button>
                    </div>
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
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs pointer-coarse:min-h-11 pointer-coarse:px-3 ${!cot || !isTabEditable('cotizacionTab')
                        ? 'border-white/20 text-white/60 cursor-not-allowed'
                        : 'border-emerald-400 text-emerald-50 bg-emerald-600/30 hover:bg-emerald-600/40'
                        }`}
                      disabled={!cot || !isTabEditable('cotizacionTab')}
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
            onEditarPlantilla={allowPlantillaWhatsApp ? abrirGestionPlantillaWhatsApp : undefined}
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
                    className={`inline-flex items-center cursor-pointer gap-2 px-3 py-2 text-sm rounded-lg transition-colors pointer-coarse:min-h-11 ${!isTabEditable('rolesTab')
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
                        { key: 'actas', label: 'Acta' },
                        { key: 'virtual', label: 'Virtual' },
                        { key: 'registro', label: 'Registro' },
                        { key: 'conductor', label: 'Conductor' },
                        { key: 'conexion', label: 'Conexión' },
                        { key: 'soporte', label: 'Soporte' },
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
                                  <CharacterizationIcons item={op} />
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
                                    disabled={updatingColorIds.has(op.id) || !isTabEditable('rolesTab')}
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
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-rose-600 text-white rounded hover:bg-rose-700 disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:px-3"
                                  disabled={deletingOperarioIds.has(op.id) || !isTabEditable('rolesTab')}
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
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-muted-foreground mb-1">Función</label>
                          <select
                            className="w-full border rounded px-2 py-1 text-sm bg-background pointer-coarse:min-h-11"
                            value={perFuncion}
                            onChange={(e) => setPerFuncion(e.target.value)}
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
                          />
                        </div>
                      </div>

                      {perCot && (
                        <UbicacionServicio
                          cot={perCot}
                          ubicacion={perServicio}
                          editable={isTabEditable('rolesTab')}
                          onCambio={(nueva) => {
                            setPerServicio(nueva);
                            fetchPersonal();
                          }}
                        />
                      )}
                      {perServicio?.enlace && perResults.length > 0 && (
                        <p className="text-xs text-muted-foreground" aria-live="polite">
                          {perLoading
                            ? 'Actualizando distancias…'
                            : 'Ordenados del más cercano al más lejano del servicio (distancia en línea recta).'}
                        </p>
                      )}
                      {perError && (
                        <div className="text-sm text-red-500">{perError}</div>
                      )}
                      {perLoading && perResults.length === 0 && (
                        <div className="text-sm text-muted-foreground">Cargando personal...</div>
                      )}

                      {/* Al recalcular se deja la tabla a la vista (atenuada) y se reordena al llegar la respuesta. */}
                      {perResults.length > 0 && (
                        <div className={`overflow-x-auto border rounded-lg movil-md:border-0 transition-opacity ${perLoading ? 'opacity-60' : ''}`} aria-busy={perLoading}>
                          <table className="w-full text-sm tabla-tarjetas">
                            <thead className="bg-muted/50">
                              <tr>
                                <th className="px-3 py-2 text-left">Nombre</th>
                                <th className="px-3 py-2 text-left">Fecha</th>
                                <th className="px-3 py-2 text-left">Hora</th>
                                <th className="px-3 py-2 text-left">Distancia</th>
                                <th className="px-3 py-2 text-left">Funciones</th>
                                <th className="px-3 py-2 text-right">Acción</th>
                              </tr>
                            </thead>
                            <tbody>
                              {perResults.map((p, indice) => {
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
                                    <td className="px-3 py-2">
                                      <div className="font-medium">{p.c_c_full_name}</div>
                                      <CharacterizationIcons item={p} />
                                      <div className="text-xs text-muted-foreground font-mono">{p.c_documento || '—'}</div>
                                    </td>
                                    <td data-label="Fecha" className="px-3 py-2 whitespace-nowrap">{p.c_fecha_primera_convocatoria || '—'}</td>
                                    <td data-label="Hora" className="px-3 py-2 whitespace-nowrap">{p.c_hora_primera_convocatoria || '—'}</td>
                                    <td data-label="Distancia" className="px-3 py-2 whitespace-nowrap">
                                      <DistanciaOperario
                                        km={p.distancia_km}
                                        fuente={p.ubicacion_fuente}
                                        hayServicio={!!perServicio?.enlace}
                                        masCercano={!!perServicio?.enlace && p.distancia_km != null && perResults.findIndex((q) => !isPersonalAlreadyScheduled(q)) === indice}
                                      />
                                    </td>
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
                                            className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded pointer-coarse:min-h-11 pointer-coarse:px-3 ${already || pending || !isTabEditable('rolesTab')
                                              ? 'bg-muted text-muted-foreground cursor-not-allowed'
                                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                              }`}
                                            disabled={already || pending || !isTabEditable('rolesTab')}
                                            title={already ? 'Ya está agendado' : !isTabEditable('rolesTab') ? 'Función deshabilitada' : undefined}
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
