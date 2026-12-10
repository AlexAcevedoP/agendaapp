"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { usePestanaUrl } from '@/hooks/usePestanaUrl';
import RutaCotizacion from "../../calendarioComun/components/RutaCotizacion";
import { PestanaVistasPorArea } from "@/components/avisosConfirmacion/VistasPorArea";
import { useRegistrarVistaCalendario } from "@/lib/avisos-confirmacion/vistas";
import CoeficientesCotizacion from "../../calendarioComun/components/CoeficientesCotizacion";
import { useRegistroUrl } from '@/hooks/useRegistroUrl';
import { reemplazarParametroUrl } from '@/lib/parametro-url';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Users,
  MapPin,
  DollarSign,
  FileText,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  XCircle,
  Wrench,
  Tag,
  BadgeDollarSign,
  Building2,
  Edit3,
  Save,
  X,
  Volume2,
  Monitor,
  Link as LinkIcon,
  Search,
  Plus,
  Copy,
  ClockPlus,
  Timer,
  Mail,
  Send,
  UserCheck,
  NotebookPen,
  Hash,
  Phone,
  Maximize2,
  Minimize2,
  Upload,
  IdCard,
  FileCheck,
  MessageCircle,
  Edit3 as EditIcon,
  Trash2,
  RefreshCw,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  MoreHorizontal
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProductDropdownPortal } from "@/components/ProductDropdownPortal";
import ItemHistorial from "@/components/ItemHistorial";
import type { CandelarioEvent } from "../types";
import { getMonthMatrix, getWeekDays } from "../../calendarioComun/utils/date";
import { db, storage } from '@/lib/firebase';
import { fechaColombia, inputFechaHoraColombia, fechaColombiaDeInput, diaColombia } from '@/lib/hora-colombia';
import { collection, getDocs, query } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { extractExtras } from "../../calendarioComun/utils/tags";
import { resolveTagClasses } from "../../calendarioComun/utils/tagColors";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "@/lib/firebase";
import { useInformesConfirmacion } from "@/hooks/useInformesConfirmacion";
import { ConfirmarInformesBoton, InformesConfirmacionBadge } from "@/components/InformesConfirmacion";
import { ConfirmacionAsesoriasCelda } from "@/components/ConfirmacionAsesorias";
import { VistasEnCelda } from "@/components/avisosConfirmacion/VistasPorArea";
import { AvisoConfirmacionEnVivo, ChipResaltado, claseAnilloResaltado, claseFilaResaltada } from "@/components/avisosConfirmacion/ResaltadoConfirmacion";
import { useCambioConfirmacionEnVivo, useResaltadoConfirmacion, useResaltadosConfirmacion } from "@/lib/avisos-confirmacion/cambios";
import { filasPorUnidad, serviciosDeLaUnidad } from "@/lib/servicios-unidad";
import { ChipServiciosUnidad, SelectorServiciosUnidad } from "@/components/ServiciosUnidad";
import { Badge } from "../../calendarioComun/components/Badge";
import MensajeWhatsApp from "../../calendarioComun/components/MensajeWhatsApp";
import { useItemsComercial } from "../../calendarioComun/hooks/useChecklist";
import { iconoComercial, permisoComercial } from "../../calendarioComun/utils/checklist";
import { MonthView } from "../../calendarioComun/components/MonthView";
import { WeekView } from "../../calendarioComun/components/WeekView";
import { useParticipantsCount } from "../../calendarioComun/hooks/useParticipantsCount";
import { capitalizeFirst, cleanBrackets, extractCliente, extractCotizacion, extractModalidad, extractPrimeraConvocatoria, extractUsuariosCotizados, getStableId } from "../../calendarioComun/utils/eventos";
import { serviceAccentBg, serviceBg, serviceBorderClass, serviceIcon } from "../../calendarioComun/utils/servicio";

interface PlantillaItem {
  id: string;
  dateCreated: string;
  dateModified: string;
  createdBy: string;
  createdByName: string;
  modifiedBy: string;
  modifiedByName: string;
  c_nombre_dp: string;
  c_descripcion: string;
  c_precio: string;
  c_total: string;
  c_impuesto: string;
  c_fk: string;
  c_descuento: string;
  c_name: string;
  c_cantidad: string;
  c_descuento_val: string;
  c_val_iva: string;
  c_id_alegra: string;
  c_ppp: string;
  c_ts: string;
  c_subtotal: string;
}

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
  view: "week" | "month" | "list";
  currentDate: Date;
  from: Date;
  to: Date;
  onRefresh?: () => void;
  permissions?: CalendarGridPermissions;
  allowTagsEditing?: boolean;
}

type CheckKey =
  | 'comercialAnticipo'
  | 'comercialCitacion'
  | 'comercialBaseDatos'
  | 'comercialIndumentaria'
  | 'comercialRefrigeriosCafe';

interface InvoiceRef {
  numero: string;
  idAlegra: string | null;
  estado: string | null;
  anulado: boolean;
}

function useInvoiceNumbers() {
  const [invoicesByCot, setInvoicesByCot] = useState<Record<string, InvoiceRef[]>>({});
  const [batchLoading, setBatchLoading] = useState(false);
  const inFlightRef = React.useRef<Set<string>>(new Set());

  const normalizeCot = React.useCallback((cot: string) => {
    const c = String(cot || '').trim();
    if (!c) return '';
    return c.toUpperCase().startsWith('COT-') ? c.toUpperCase() : `COT-${c.toUpperCase()}`;
  }, []);

  const loadInvoicesBatch = React.useCallback(async (cotizaciones: string[]) => {
    const uniq = Array.from(new Set(cotizaciones.map(normalizeCot).filter(Boolean)))
      .filter((c) => invoicesByCot[c] === undefined && !inFlightRef.current.has(c));
    if (uniq.length === 0) return;

    uniq.forEach((c) => inFlightRef.current.add(c));
    try {
      setBatchLoading(true);
      const CHUNK = 200;
      const acc: Record<string, InvoiceRef[]> = {};
      for (let i = 0; i < uniq.length; i += CHUNK) {
        const chunk = uniq.slice(i, i + CHUNK);
        const response = await fetch(`/api/agendas-asesorias/invoices/batch?cotizaciones=${encodeURIComponent(chunk.join(','))}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        const data = await response.json();
        Object.assign(acc, (data?.results || {}) as Record<string, InvoiceRef[]>);
      }
      setInvoicesByCot((prev) => ({ ...prev, ...acc }));
    } catch (error) {
      console.error('Error al cargar números de factura:', error);
      const fallback: Record<string, InvoiceRef[]> = {};
      uniq.forEach((c) => (fallback[c] = []));
      setInvoicesByCot((prev) => ({ ...prev, ...fallback }));
    } finally {
      uniq.forEach((c) => inFlightRef.current.delete(c));
      setBatchLoading(false);
    }
  }, [normalizeCot, invoicesByCot]);

  const getInvoices = React.useCallback((cotizacion: string): InvoiceRef[] => {
    const cotKey = normalizeCot(cotizacion);
    if (!cotKey) return [];
    return invoicesByCot[cotKey] ?? [];
  }, [invoicesByCot, normalizeCot]);

  const isLoaded = React.useCallback((cotizacion: string): boolean => {
    const cotKey = normalizeCot(cotizacion);
    if (!cotKey) return true;
    return invoicesByCot[cotKey] !== undefined;
  }, [invoicesByCot, normalizeCot]);

  return { getInvoices, isLoaded, loadInvoicesBatch, invoicesLoading: batchLoading };
}

function useIrreversibleChecks() {
  const emptyChecks = React.useCallback((): Record<CheckKey, boolean> => ({
    comercialAnticipo: false,
    comercialCitacion: false,
    comercialBaseDatos: false,
    comercialIndumentaria: false,
    comercialRefrigeriosCafe: false,
  }), []);

  const [checks, setChecks] = useState<Record<string, Record<CheckKey, boolean>>>({});

  const normalizeKey = React.useCallback((k: string) => String(k || '').trim().toUpperCase(), []);

  const get = React.useCallback((eventId: string, key: CheckKey) => {
    const id = normalizeKey(eventId);
    if (!id) return false;
    return !!checks[id]?.[key];
  }, [checks, normalizeKey]);

  const loadKeys = React.useCallback(async (keys: string[]) => {
    const uniq = Array.from(new Set(keys.map(normalizeKey).filter(Boolean)));
    if (uniq.length === 0) return;
    try {
      const res = await fetch(`/api/candelario/checks?keys=${encodeURIComponent(uniq.join(','))}`);
      if (!res.ok) return;
      const json = await res.json();
      const data = (json?.data || {}) as Record<string, Partial<Record<CheckKey, boolean>>>;
      setChecks((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(data)) {
          const id = normalizeKey(k);
          const merged = { ...emptyChecks(), ...(v || {}) } as Record<CheckKey, boolean>;
          next[id] = merged;
        }
        return next;
      });
    } catch { }
  }, [normalizeKey, emptyChecks]);

  const mark = React.useCallback(async (eventId: string, key: CheckKey) => {
    const id = normalizeKey(eventId);
    if (!id) return;

    setChecks((prev) => {
      const cur = prev[id] ?? emptyChecks();
      if (cur[key]) return prev;
      return prev;
    });

    try {
      const res = await fetch('/api/candelario/checks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: id, updates: { [key]: true } }),
      });
      if (!res.ok) return;
      await res.json();
      setChecks((prev) => {
        const cur = prev[id] ?? emptyChecks();
        if (cur[key]) return prev;
        const nextForId = { ...cur, [key]: true } as Record<CheckKey, boolean>;
        return { ...prev, [id]: nextForId };
      });
    } catch { }
  }, [normalizeKey, emptyChecks]);

  React.useEffect(() => {
    const handler = (ev: any) => {
      const detail = ev?.detail || {};
      const key = normalizeKey(detail?.key);
      const updates = detail?.updates || {};
      if (!key) return;
      setChecks((prev) => {
        const cur = prev[key] ?? emptyChecks();
        const next = { ...cur } as Record<CheckKey, boolean>;
        (Object.keys(updates) as CheckKey[]).forEach((k) => {
          const v = updates[k];
          if (v === true) next[k] = true;
          if (v === false) next[k] = false;
        });
        return { ...prev, [key]: next };
      });
    };
    window.addEventListener('candelario:checks-updated', handler as any);
    return () => window.removeEventListener('candelario:checks-updated', handler as any);
  }, [normalizeKey, emptyChecks]);

  return { get, mark, loadKeys };
}

export default function CalendarGrid({ events, loading, error, year, view, currentDate, from, to, onRefresh, permissions, allowTagsEditing = true }: CalendarGridProps) {
  const defaultPermissions: CalendarGridPermissions = {
    generalTab: 'readonly',
    reportesTab: 'readonly',
    cotizacionTab: 'readonly',
    rolesTab: 'readonly',
    comercialTab: 'readonly',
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

  const [syncingInvoices, setSyncingInvoices] = useState<boolean>(false);

  const [showInvoiceModal, setShowInvoiceModal] = useState<boolean>(false);
  const [invoicePreview, setInvoicePreview] = useState<any>(null);
  const [lastSelectedEvent, setLastSelectedEvent] = useState<CandelarioEvent | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  const title = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(currentDate);
  const weekDayHeaders = useMemo(() => getWeekDays(currentDate).map(d => {
    const name = d.toLocaleDateString('es-CO', { weekday: 'long' });
    return name.charAt(0).toUpperCase() + name.slice(1);
  }), [currentDate]);

  React.useEffect(() => {
    console.log('🔄 Estado del modal cambiado:', { showInvoiceModal, invoicePreview: !!invoicePreview });
  }, [showInvoiceModal, invoicePreview]);

  const handleCreateInvoice = async (event?: CandelarioEvent) => {
    try {
      const currentEvent = event || selected;

      console.log('🔍 Evento recibido:', currentEvent);
      console.log('📋 Título del evento:', currentEvent?.title);

      if (!currentEvent) {
        console.error('No hay evento disponible');
        return;
      }

      const cotMatch = currentEvent.title.match(/#?COT[-\s]?(\d+)/i);
      console.log('🎯 Match de cotización:', cotMatch);

      if (!cotMatch) {
        console.error('No se encontró ID de cotización en el evento');
        alert('No se encontró un ID de cotización válido en este evento');
        return;
      }

      const cotRaw = cotMatch[1];
      const cotIdUpper = cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`;

      setSyncingInvoices(true);

      console.log('📡 Obteniendo datos de cotización:', cotIdUpper);
      const cotResponse = await fetch(`/api/candelario/cot/${cotIdUpper}`);
      if (!cotResponse.ok) {
        throw new Error('Error al obtener datos de la cotización');
      }
      const cotData = await cotResponse.json();
      console.log('📊 Datos de cotización:', cotData);

      console.log('📦 Obteniendo items de cotización:', cotIdUpper);
      const itemsResponse = await fetch(`/api/agendas-asesorias/items/${cotIdUpper}`);
      if (!itemsResponse.ok) {
        throw new Error('Error al obtener items de la cotización');
      }
      const itemsData = await itemsResponse.json();
      console.log('📋 Items de cotización:', itemsData);

      console.log('👤 Obteniendo datos del cliente:', cotIdUpper);
      const clienteResponse = await fetch(`/api/candelario/client/${cotIdUpper}`);
      if (!clienteResponse.ok) {
        throw new Error('Error al obtener datos del cliente');
      }
      const clienteData = await clienteResponse.json();
      console.log('🏢 Datos del cliente:', clienteData);

      console.log('🎭 Preparando datos para el modal...');

      const clientInfo = clienteData.cliente || {};
      const serviceInfo = clienteData.cotizacion?.servicio || {};
      const rawItems = itemsData.data?.data || clienteData.data?.data || [];

      console.log('📦 Raw Items mapeados:', rawItems);

      const modalData = {
        cotizacion: cotData,
        items: rawItems,
        cliente: {
          name: clientInfo.name || clientInfo.c_nombre_ph_empresa || clientInfo.c_nombre_admin || 'N/A',
          email: clientInfo.email || clientInfo.c_email_alegra || clientInfo.c_informes_correo || 'N/A',
          phone: clientInfo.phone || clientInfo.c_telefono_porteria || clientInfo.c_telefono_admin || 'N/A',
          position: clientInfo.position || (clientInfo.c_nombre_admin ? 'Administrador' : 'Cliente'),
          id: clientInfo.id || clientInfo.c_id_alegra || ''
        },
        totals: {
          subtotal: serviceInfo.totales?.subtotal || serviceInfo.c_subtotal || '0',
          descuento: serviceInfo.totales?.descuento || serviceInfo.c_descuento || '0',
          iva: serviceInfo.totales?.iva || serviceInfo.c_iva || '0',
          total_final: serviceInfo.totales?.total_final || serviceInfo.c_total_final || '0'
        },
        invoiceData: {
          items: rawItems.map((item: any) => ({
            ...item,
            id: item.c_id_alegra || item.id,
            quantity: item.c_cantidad || item.quantity || "1",
            price: item.c_precio || item.price || 0,
            description: item.c_descripcion || item.description || item.c_name || "",
            discount: item.c_descuento || item.discount || 0,
            c_impuesto: item.c_impuesto || item.tax || item.impuesto || 0,
            taxId: item.c_tax_id || item.taxId || "1"
          })),
          client: {
            id: clientInfo.id || clientInfo.c_id_alegra || '',
            name: clientInfo.c_nombre_ph_empresa || clientInfo.name || 'Cliente',
            nit: clientInfo.nit || clientInfo.c_NIT_cliente || '',
            email: clientInfo.email || clientInfo.c_email_alegra || ''
          },
          totals: {
            subtotal: serviceInfo.totales?.subtotal || serviceInfo.c_subtotal || '0',
            descuento: serviceInfo.totales?.descuento || serviceInfo.c_descuento || '0',
            iva: serviceInfo.totales?.iva || serviceInfo.c_iva || '0',
            total_final: serviceInfo.totales?.total_final || serviceInfo.c_total_final || '0'
          }
        },
        cotIdUpper
      };
      console.log('📝 Datos del modal mapeados:', modalData);

      setInvoicePreview(modalData);
      console.log('✅ InvoicePreview establecido');

      setShowInvoiceModal(true);
      console.log('🎬 Modal mostrado:', showInvoiceModal);

    } catch (error) {
      console.error('Error al preparar factura:', error);
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      alert(`Error al preparar factura: ${errorMessage}`);
    } finally {
      setSyncingInvoices(false);
    }
  };

  const confirmCreateInvoice = async () => {
    if (!invoicePreview) return;

    try {
      setSyncingInvoices(true);

      const alegraResponse = await fetch('/api/alegra/invoices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...invoicePreview.invoiceData, cotizacionId: invoicePreview.cotIdUpper }),
      });

      const alegraInvoice = await alegraResponse.json();

      if (!alegraResponse.ok) {
        if (alegraInvoice.itemsNoEncontrados && alegraInvoice.itemsNoEncontrados.length > 0) {
          const itemsList = alegraInvoice.itemsNoEncontrados.join('\n• ');
          throw new Error(`Los siguientes ítems no se encontraron en Alegra (verifica que existan y estén activos en tu inventario):\n\n• ${itemsList}`);
        }
        const alegraDetails = alegraInvoice.details
          ? JSON.stringify(alegraInvoice.details, null, 2)
          : alegraInvoice.error || 'Error desconocido';
        throw new Error(`Error en Alegra: ${alegraDetails}`);
      }

      const saveResponse = await fetch('/api/agendas-asesorias/invoices/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cotizacionId: invoicePreview.cotIdUpper,
          invoice: alegraInvoice
        }),
      });

      if (!saveResponse.ok) {
        throw new Error('Error al guardar factura en base de datos local');
      }

      alert('Factura creada exitosamente');

      if (alegraInvoice.id) {
        window.open(`https://app.alegra.com/invoice/view/id/${alegraInvoice.id}`, '_blank');
      }

      setShowInvoiceModal(false);
      if (onRefresh) onRefresh();

    } catch (error) {
      console.error('Error al crear factura:', error);
      const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
      setInvoiceError(errorMessage);
    } finally {
      setSyncingInvoices(false);
    }
  };

  const formatCOP = (value: number): string => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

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

      {view === "week" ? (
        <>
          <div className="mt-3 hidden md:grid md:grid-cols-7 text-xs text-muted-foreground px-1">
            {weekDayHeaders.map((d: string) => (
              <div key={d} className="text-center font-semibold">{d}</div>
            ))}
          </div>
          <WeekView days={getWeekDays(currentDate)} eventsByDay={eventsByDay} onSelect={abrirEvento} getInformes={getInformes} />
        </>
      ) : view === "month" ? (
        <>
          <div className="mt-3 hidden md:grid md:grid-cols-7 text-xs text-muted-foreground px-1">
            {weekDayHeaders.map((d: string) => (
              <div key={d} className="text-center font-semibold">{d}</div>
            ))}
          </div>
          <MonthView matrix={getMonthMatrix(currentDate)} eventsByDay={eventsByDay} currentMonth={currentDate.getMonth()} onSelect={abrirEvento} getInformes={getInformes} />
        </>
      ) : (
        <>
          <ListView events={events} onSelect={abrirEvento} onRefresh={onRefresh} />
        </>
      )}

      {selected && (
        <EventModal
          key={selected.isSecondConvocation ? `${getStableId(selected)}-2da` : getStableId(selected)}
          event={selected}
          onClose={() => {
            cerrarEvento();
          }}
          permissions={perms}
          allowTagsEditing={allowTagsEditing}
          onRefresh={onRefresh}
          onCreateInvoice={handleCreateInvoice}
          syncingInvoices={syncingInvoices}
          formatCOP={formatCOP}
          serviciosUnidad={serviciosJuntos && (
            <SelectorServiciosUnidad servicios={serviciosJuntos} actual={selected} idDe={getStableId} onElegir={abrirEvento} />
          )}
        />
      )}

      {(() => {
        console.log('🎭 Renderizando modal:', { showInvoiceModal, invoicePreview: !!invoicePreview });
        return showInvoiceModal && invoicePreview;
      })() && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-2xl max-w-4xl max-h-[90vh] overflow-y-auto m-4 border border-gray-200 hoja:m-0 hoja:h-dvh hoja:w-full hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto">
              <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50 movil-md:p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-900">Confirmar Creación de Factura</h2>
                  <button
                    onClick={() => {
                      setShowInvoiceModal(false);
                    }}
                    className="text-gray-400 hover:text-gray-600 transition-colors area-tactil hoja:inline-flex hoja:h-11 hoja:w-11 hoja:items-center hoja:justify-center"
                  >
                    <X className="h-6 w-6" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-6 movil-md:p-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    Información del Cliente
                  </h3>
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg border border-blue-100">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <p><strong>Nombre:</strong> {invoicePreview.cliente?.name || 'N/A'}</p>
                      <p><strong>Cotización:</strong> {invoicePreview.cotIdUpper}</p>
                    </div>
                  </div>
                </div>



                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                    Items de la Factura
                  </h3>
                  <div className="bg-white rounded-lg border border-purple-100 overflow-hidden">
                    {invoicePreview.items && invoicePreview.items.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-purple-50 text-purple-900 font-semibold border-b border-purple-100">
                            <tr>
                              <th className="px-4 py-3">Descripción</th>
                              <th className="px-4 py-3 text-center">Cant.</th>
                              <th className="px-4 py-3 text-right">Precio</th>
                              <th className="px-4 py-3 text-right">Subtotal</th>
                              <th className="px-4 py-3 text-right">Val. Descuento</th>
                              <th className="px-4 py-3 text-right">Valor IVA</th>
                              <th className="px-4 py-3 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {invoicePreview.items.map((item: any, index: number) => {
                              const cantidad = parseFloat(item.c_cantidad || item.quantity) || 1;
                              const precio = parseFloat(item.c_precio || item.price) || 0;
                              const descuento = parseFloat(item.c_descuento || item.discount) || 0;
                              const impuesto = parseFloat(item.c_impuesto || item.tax) || 0;

                              const subtotal = cantidad * precio;
                              const valorDescuento = subtotal * descuento;
                              const totalConDescuento = subtotal - valorDescuento;
                              const valorIVA = totalConDescuento * impuesto;
                              const totalFinal = totalConDescuento + valorIVA;

                              return (
                                <tr key={index} className="hover:bg-gray-50/50">
                                  <td className="px-4 py-3 text-gray-700 max-w-xs truncate" title={item.c_descripcion || item.description || item.c_name}>
                                    {item.c_descripcion || item.description || item.c_name}
                                  </td>
                                  <td className="px-4 py-3 text-center text-gray-600">
                                    {cantidad}
                                  </td>
                                  <td className="px-4 py-3 text-right text-gray-600 whitespace-nowrap">
                                    {formatCOP(precio)}
                                  </td>
                                  <td className="px-4 py-3 text-right text-gray-600 whitespace-nowrap">
                                    {formatCOP(subtotal)}
                                  </td>
                                  <td className="px-4 py-3 text-right text-gray-600 whitespace-nowrap">
                                    {formatCOP(valorDescuento)}
                                  </td>
                                  <td className="px-4 py-3 text-right text-gray-600 whitespace-nowrap">
                                    {formatCOP(valorIVA)}
                                  </td>
                                  <td className="px-4 py-3 text-right font-medium text-gray-900 whitespace-nowrap">
                                    {formatCOP(totalFinal)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="p-4 text-center text-gray-500 bg-purple-50/30">
                        No hay items para mostrar
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                    Resumen de Totales
                  </h3>
                  <div className="bg-gradient-to-r from-orange-50 to-amber-50 p-4 rounded-lg border border-orange-100">
                    {(() => {
                      const calculatedTotals = (invoicePreview.items || []).reduce((acc: any, item: any) => {
                        const cantidad = parseFloat(item.c_cantidad || item.quantity) || 1;
                        const precio = parseFloat(item.c_precio || item.price) || 0;
                        const descuento = parseFloat(item.c_descuento || item.discount) || 0;
                        const impuesto = parseFloat(item.c_impuesto || item.tax) || 0;

                        const subtotal = cantidad * precio;
                        const valorDescuento = subtotal * descuento;
                        const totalConDescuento = subtotal - valorDescuento;
                        const valorIVA = totalConDescuento * impuesto;
                        const totalFinal = totalConDescuento + valorIVA;

                        return {
                          subtotal: acc.subtotal + subtotal,
                          descuento: acc.descuento + valorDescuento,
                          iva: acc.iva + valorIVA,
                          total_final: acc.total_final + totalFinal
                        };
                      }, { subtotal: 0, descuento: 0, iva: 0, total_final: 0 });

                      return (
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span>Subtotal:</span>
                            <span>{formatCOP(calculatedTotals.subtotal)}</span>
                          </div>
                          <div className="flex justify-between text-red-600">
                            <span>Descuento:</span>
                            <span>-{formatCOP(calculatedTotals.descuento)}</span>
                          </div>
                          <div className="flex justify-between text-blue-600">
                            <span>IVA:</span>
                            <span>{formatCOP(calculatedTotals.iva)}</span>
                          </div>
                          <div className="flex justify-between font-bold text-lg border-t pt-2">
                            <span>Total:</span>
                            <span className="text-green-600">{formatCOP(calculatedTotals.total_final)}</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="p-6 border-t border-gray-200 flex justify-end gap-3 movil:flex-wrap movil-md:px-0">
                  <button
                    onClick={() => {
                      setShowInvoiceModal(false);
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-200 hover:bg-gray-300 rounded-md transition-colors pointer-coarse:min-h-11"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={confirmCreateInvoice}
                    disabled={syncingInvoices}
                    className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 pointer-coarse:min-h-11"
                  >
                    {syncingInvoices ? (
                      <>
                        <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Creando...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Confirmar y Crear Factura
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      {invoiceError && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full m-4 border border-red-200 overflow-hidden hoja:m-0 hoja:flex hoja:flex-col hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto">
            <div className="p-4 bg-gradient-to-r from-red-50 to-red-100 border-b border-red-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-red-800 flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-600" />
                Error al crear factura
              </h2>
              <button onClick={() => setInvoiceError(null)} className="text-red-400 hover:text-red-600 transition-colors area-tactil hoja:inline-flex hoja:h-11 hoja:w-11 hoja:items-center hoja:justify-center">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 hoja:flex-1">
              <pre className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-900 whitespace-pre-wrap break-words max-h-[60vh] overflow-y-auto">{invoiceError}</pre>
            </div>
            <div className="p-4 border-t border-red-100 flex justify-end">
              <button
                onClick={() => setInvoiceError(null)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md transition-colors pointer-coarse:min-h-11"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ListView({ events, onSelect, onRefresh }: { events: CandelarioEvent[]; onSelect: (e: CandelarioEvent) => void; onRefresh?: () => void }) {
  const { get, mark, loadKeys } = useIrreversibleChecks();
  const { getCount, isLoading, loadParticipantsBatch } = useParticipantsCount();
  const { getInvoices, isLoaded: isInvoicesLoaded, loadInvoicesBatch } = useInvoiceNumbers();
  const {
    get: getInformes,
    isLoaded: isInformesLoaded,
    loadKeys: loadInformesKeys,
  } = useInformesConfirmacion();
  const [contextMenu, setContextMenu] = React.useState<{ x: number; y: number; event: CandelarioEvent } | null>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!contextMenu || !menu || !window.matchMedia("(max-width: 767.98px), (pointer: coarse)").matches) return;
    const margen = 8;
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(margen, Math.min(contextMenu.x, window.innerWidth - width - margen))}px`;
    menu.style.top = `${Math.max(margen, Math.min(contextMenu.y, window.innerHeight - height - margen))}px`;
  }, [contextMenu]);
  const resaltadoDe = useResaltadosConfirmacion();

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
        if (db !== da) return db - da;
        return (a.cot || '').localeCompare(b.cot || '');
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

  React.useEffect(() => {
    const cotizaciones = rows.map(r => r.cot).filter(Boolean);
    if (cotizaciones.length > 0) {
      loadInvoicesBatch(cotizaciones);
    }
  }, [rows, loadInvoicesBatch]);

  const keys = React.useMemo(() => rows.map(r => getStableId(r.e)), [rows]);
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
    if (keys.length === 0) return;
    loadInformesKeys(keys);
  }, [loadInformesKeys, keys]);

  React.useEffect(() => {
    const handleClick = () => setContextMenu(null);
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  const handleContextMenu = (e: React.MouseEvent, event: CandelarioEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, event });
  };

  const changeEventColor = async (event: CandelarioEvent, color: string) => {
    try {
      const eventId = event.id;
      const response = await fetch('/api/candelario/events', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, color }),
      });

      if (!response.ok) throw new Error('Error al cambiar color');

      if (onRefresh) onRefresh();
    } catch (error) {
      console.error('Error:', error);
    }
    setContextMenu(null);
  };

  const menuOptions = [
    { label: 'Listo', color: 'bg-green-300', icon: CheckCircle },
    { label: 'Novedad crítica', color: 'bg-red-400', icon: XCircle },
    { label: 'Novedad', color: 'bg-yellow-300', icon: AlertTriangle },
    { label: 'Sin estado', color: 'bg-white', icon: AlertCircle }
  ];

  const getColorClass = (color: string | null | undefined) => {
    switch (color) {
      case 'bg-green-300': return 'bg-green-300 hover:bg-green-400';
      case 'bg-red-400': return 'bg-red-400 hover:bg-red-500';
      case 'bg-white': return 'bg-white hover:bg-gray-100';
      case 'bg-yellow-300': return 'bg-yellow-300 hover:bg-yellow-400';
      default: return 'hover:bg-muted/30';
    }
  };

  return (
    <div className="mt-4">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border border-border rounded-lg overflow-hidden tabla-tarjetas movil-md:border-0">
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-3 py-2 font-semibold">Cotización N°</th>
              <th className="px-3 py-2 font-semibold">Número Factura</th>
              <th className="px-3 py-2 font-semibold">Nombre del Cliente</th>
              <th className="px-3 py-2 font-semibold">Fecha de Primera Convocatoria</th>
              <th className="px-3 py-2 font-semibold">Tipo de Servicio</th>
              <th className="px-3 py-2 font-semibold">Usuarios Cotizados</th>
              <th className="px-3 py-2 font-semibold">Usuarios Reales</th>
              <th className="px-3 py-2 font-semibold">Informes</th>
              <th className="px-3 py-2 font-semibold">Confirmación Asesorías</th>
              <th className="px-3 py-2 font-semibold">Vista por áreas</th>
              <th className="px-3 py-2 font-semibold text-right">Total Cotización</th>
            </tr>
          </thead>
          <tbody key={filas.map(({ fila }) => getStableId(fila.e)).join(',')}>
            {filas.map(({ fila: { e, cot, cliente, primera, tags, usuarios }, grupo }) => {
              const persistKey = getStableId(e);
              const persistKeyU = persistKey.toUpperCase();
              const facturas = getInvoices(cot);
              const facturasListas = isInvoicesLoaded(cot);
              const continua = !!grupo && grupo.posicion > 0;
              const sigue = !!grupo && grupo.posicion < grupo.total - 1;
              const fechaUnida = !!grupo?.hora;
              const claseColor = getColorClass((e as any).meta?.color);
              const resaltado = resaltadoDe(persistKey);

              return (
                <tr
                  key={persistKey}
                  className={`${continua ? '' : 'border-t border-border '}cursor-pointer ${claseColor} ${claseFilaResaltada(resaltado, claseColor === 'hover:bg-muted/30')} ${continua ? 'movil-md:rounded-t-none!' : ''} ${sigue ? 'movil-md:mb-0! movil-md:rounded-b-none! movil-md:border-b-0!' : ''}`}
                  onClick={() => onSelect(e)}
                  onContextMenu={(event) => handleContextMenu(event, e)}
                >
                  <td className={`relative px-3 py-2 whitespace-nowrap ${grupo ? 'border-l-4 border-l-foreground/30' : ''} movil-md:text-base movil-md:font-semibold`}>
                    {resaltado && <ChipResaltado tipo={resaltado} className="pointer-events-none absolute -top-2 left-2 z-10" />}
                    <span className="text-foreground">{cot || '—'}</span>
                    <button type="button" aria-label="Estado de la fila" onClick={(ev) => handleContextMenu(ev, e)} className="hidden pointer-coarse:inline-flex ml-2 align-middle movil-md:ml-auto movil-md:self-center h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-background/80 text-foreground"><MoreHorizontal className="w-5 h-5" aria-hidden="true" /></button>
                  </td>
                  <td data-label="Número factura" className="px-3 py-2 whitespace-nowrap pointer-coarse:py-3">
                    {!cot ? (
                      <span className="text-muted-foreground">—</span>
                    ) : !facturasListas ? (
                      <span className="text-muted-foreground text-xs">Cargando...</span>
                    ) : facturas.length === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1 movil-md:justify-end pointer-coarse:gap-y-6">
                        {facturas.map((f, i) => (
                          <button
                            key={`${f.numero}-${i}`}
                            type="button"
                            disabled={!f.idAlegra}
                            title={f.idAlegra ? 'Ver factura en Alegra' : 'Sin ID de Alegra'}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              if (f.idAlegra) window.open(`https://app.alegra.com/invoice/view/id/${f.idAlegra}`, '_blank');
                            }}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${f.anulado
                              ? 'border-red-200 bg-red-50 text-red-700 line-through'
                              : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                              } ${f.idAlegra ? 'cursor-pointer' : 'cursor-default opacity-70'} area-tactil`}
                          >
                            <FileText className="w-3 h-3" />
                            {f.numero}
                          </button>
                        ))}
                      </div>
                    )}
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
                  <td data-label="Vista por áreas" className="px-3 py-2">
                    {(e as any).meta?.confirmadoCalendario === "si" ? <VistasEnCelda cotizacion={persistKey} /> : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td data-label="Total cotización" className="px-3 py-2 text-right font-semibold">
                    {(() => {
                      const total = (e as any).totalCotizacion || 0;
                      return total > 0 ? `$${total.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : '—';
                    })()}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td className="px-3 py-6 text-center text-muted-foreground" colSpan={11}>Sin resultados</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {contextMenu && (
        <div
          ref={menuRef}
          className="fixed bg-white border border-border rounded-lg shadow-lg py-2 z-50 min-w-[160px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {menuOptions.map((option) => (
            <button
              key={option.color}
              className="w-full px-4 py-2 text-left hover:bg-muted/50 flex items-center gap-3 text-sm pointer-coarse:min-h-11"
              onClick={() => changeEventColor(contextMenu.event, option.color)}
            >
              <option.icon className="w-4 h-4" />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const CONSULTA_PESTANAS_DESPLAZABLES = "(max-width: 767.98px), (pointer: coarse)";

const SECCIONES_EVENTO = ["general", "reportes", "cotizacion", "roles", "comercial", "ruta", "vistas"] as const;

function EventModal({ event, onClose, permissions, allowTagsEditing = true, onRefresh, onCreateInvoice, syncingInvoices, formatCOP, serviciosUnidad }: {
  event: CandelarioEvent;
  onClose: () => void;
  permissions?: CalendarGridPermissions;
  allowTagsEditing?: boolean;
  onRefresh?: () => void;
  onCreateInvoice?: (event?: CandelarioEvent) => Promise<void>;
  syncingInvoices?: boolean;
  formatCOP?: (value: number) => string;
  serviciosUnidad?: React.ReactNode;
}) {
  const [localSyncing, setLocalSyncing] = useState(false);
  const main = cleanBrackets(event.title);
  const mainNoCot = main.replace(/#?COT[-\s]?\d+/i, '').replace(/[\-–—]\s*$/, '').trim();

  const defaultPermissions: CalendarGridPermissions = {
    generalTab: 'readonly',
    reportesTab: 'readonly',
    cotizacionTab: 'readonly',
    rolesTab: 'readonly',
    comercialTab: 'readonly',
    comercialIndumentaria: 'readonly',
    comercialRefrigeriosCafe: 'readonly',
    fechaPrimeraConvocatoria: 'editable',
    fechaSegundaConvocatoria: 'readonly'
  };

  const perms = permissions || defaultPermissions;
  const isTabEditable = (tab: keyof CalendarGridPermissions) => perms[tab] === 'editable';

  const [user] = useAuthState(auth);

  const [confirmacionInfo, setConfirmacionInfo] = useState<{
    confirmadoPor: string | null;
    fechaConfirmacion: string | null;
    comentario?: string | null;
  }>({ confirmadoPor: null, fechaConfirmacion: null });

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
  const cotIdUpper = cotRaw ? (cotRaw.toUpperCase().startsWith('COT-') ? cotRaw.toUpperCase() : `COT-${cotRaw.toUpperCase()}`) : '';
  const [checks, setChecks] = useState<null | Record<string, boolean | undefined>>(null);
  const itemsComercial = useItemsComercial();
  const {
    get: getInformes,
    isLoaded: isInformesLoaded,
    loadKeys: loadInformesKeys,
    confirm: confirmInformes,
    confirmando: confirmandoInformes,
  } = useInformesConfirmacion();
  const informesEstado = getInformes(persistKeyU);

  useEffect(() => {
    if (!persistKeyU) return;
    loadInformesKeys([persistKeyU]);
  }, [persistKeyU, loadInformesKeys]);

  const handleConfirmarInformes = async () => {
    if (!persistKeyU) return;
    const ok = window.confirm(
      '¿Confirmar los informes de esta cotización?\n\n' +
      'Quedará registrado tu nombre como responsable y esta acción no se puede deshacer.'
    );
    if (!ok) return;
    const done = await confirmInformes(persistKeyU);
    if (!done) {
      window.alert('No se pudo registrar la confirmación. Verifica tu sesión e inténtalo de nuevo.');
    }
  };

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
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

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

  const [isEditingFechaSegunda, setIsEditingFechaSegunda] = useState(false);
  const [tempFechaSegunda, setTempFechaSegunda] = useState('');
  const [savingFechaSegunda, setSavingFechaSegunda] = useState(false);

  const [clienteTelefono, setClienteTelefono] = useState<string>('');
  const [clienteAdminName, setClienteAdminName] = useState<string>('');

  const [cotLoading, setCotLoading] = useState(false);
  const [cotError, setCotError] = useState<string | null>(null);
  const [cotHeaderData, setCotHeaderData] = useState<any>(null);
  const [cotItems, setCotItems] = useState<any[]>([]);

  const [plantillaItems, setPlantillaItems] = useState<PlantillaItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [productosServicios, setProductosServicios] = useState<any[]>([]);
  const [loadingProductos, setLoadingProductos] = useState(false);
  const productosFetchedRef = React.useRef(false);
  const [editingFields, setEditingFields] = useState<Record<string, Record<string, boolean>>>({});
  const [tempValues, setTempValues] = useState<Record<string, Record<string, string>>>({});
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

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
    if (activeTab === 'cotizacion' && cotIdUpper && plantillaItems.length === 0) {
      fetchPlantillaItems();
    }
    if (activeTab === 'cotizacion' && !productosFetchedRef.current) {
      fetchProductosServicios();
    }
  }, [activeTab, cotIdUpper]);

  useEffect(() => {
    if (plantillaItems.length > 0 && cotIdUpper) {
      const totales = calcularTotalesTabla();
      const totalFinal = totales.totalFinal.toString();

      console.log('📊 Actualizando totales en BD (CalendarGrid):', totales);

      updateTotalesServicio({
        subtotal: totales.subtotalTotal.toString(),
        iva: totales.ivaTotal.toString(),
        descuento: totales.descuentoTotal.toString(),
        totalFinal: totalFinal
      });
    }
  }, [plantillaItems, cotIdUpper]);

  useEffect(() => {
    if (activeTab === 'reportes' && cotIdUpper) {
      loadFacturasContabilidad();
      loadInvoices();
      loadAdvanceStatus();
      loadAdvanceValue();
    }
  }, [activeTab, cotIdUpper]);

  const fetchPlantillaItems = async () => {
    if (!cotIdUpper) return;

    setLoadingItems(true);
    try {
      const response = await fetch(`/api/agendas-asesorias/plantilla/${cotIdUpper}`);
      const result = await response.json();

      if (result.error) {
        console.error('Error al cargar items:', result.message);
      } else {
        setPlantillaItems(result.data || []);
      }
    } catch (error) {
      console.error('Error al cargar items:', error);
    } finally {
      setLoadingItems(false);
    }
  };

  const fetchProductosServicios = async () => {
    setLoadingProductos(true);
    try {
      const response = await fetch('/api/productos-servicios');
      const result = await response.json();
      if (result.data) {
        setProductosServicios(result.data);
        productosFetchedRef.current = true;
      }
    } catch (error) {
      console.error('Error al cargar productos:', error);
    } finally {
      setLoadingProductos(false);
    }
  };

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

  const [contabilidadLoading, setContabilidadLoading] = useState<boolean>(false);
  const [facturasContabilidad, setFacturasContabilidad] = useState<Array<{
    id: string;
    numero: string;
    total: number;
    cobrado: number;
    creado: string;
    reembolsado: number;
    estado: string;
    anulado: boolean;
    correoEnviaFactura: string;
  }>>([]);
  const [invoices, setInvoices] = useState<Array<{
    id: string;
    numero: string;
    total: number;
    cobrado: number;
    creado: string;
    reembolsado: number;
    estado: string;
    anulado: boolean;
    correoEnviaFactura: string;
    c_id_invoice: string;
  }>>([]);
  const [valorAnticipo, setValorAnticipo] = useState<string>('0.00');
  const [valorAnticipoRaw, setValorAnticipoRaw] = useState<number>(0);
  const [editingValorAnticipo, setEditingValorAnticipo] = useState<boolean>(false);
  const [advanceStatus, setAdvanceStatus] = useState<'no_recibido' | 'recibido'>('no_recibido');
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

  const startEditing = (itemId: string, field: string, value: string) => {
    setEditingFields(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: true } }));
    setTempValues(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: value } }));
  };

  const cancelEditing = (itemId: string, field: string) => {
    setEditingFields(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: false } }));
    setTempValues(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: '' } }));
  };

  const saveField = async (itemId: string, field: string, value: string) => {
    try {
      let processedValue = value;
      if (field === 'descuento' || field === 'impuesto') {
        processedValue = (parseFloat(value) / 100).toString();
      }

      const response = await fetch(`/api/agendas-asesorias/plantilla/${itemId}/field`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          field: `c_${field}`,
          value: processedValue,
          modifiedBy: user?.email || 'admin',
          modifiedByName: user?.displayName || user?.email || 'admin'
        }),
      });

      if (!response.ok) throw new Error('Error al guardar campo');

      const result = await response.json();

      setPlantillaItems(prev => prev.map(item => {
        if (item.id === itemId) {
          const updatedItem = { ...item, [`c_${field}`]: processedValue };

          if (field === 'cantidad' || field === 'precio' || field === 'descuento' || field === 'impuesto') {
            const cantidad = parseFloat(field === 'cantidad' ? processedValue : item.c_cantidad) || 1;
            const precio = parseFloat(field === 'precio' ? processedValue : item.c_precio) || 0;
            const descuento = parseFloat(field === 'descuento' ? processedValue : item.c_descuento) || 0;
            const impuesto = parseFloat(field === 'impuesto' ? processedValue : item.c_impuesto) || 0;

            const subtotal = cantidad * precio;
            const valorDescuento = subtotal * descuento;
            const totalConDescuento = subtotal - valorDescuento;
            const valorIVA = totalConDescuento * impuesto;
            const totalFinal = totalConDescuento + valorIVA;

            saveCalculatedFields(itemId, {
              subtotal: subtotal.toString(),
              descuento_val: valorDescuento.toString(),
              val_iva: valorIVA.toString(),
              total: totalFinal.toString()
            });

            return {
              ...updatedItem,
              c_subtotal: subtotal.toString(),
              c_descuento_val: valorDescuento.toString(),
              c_val_iva: valorIVA.toString(),
              c_total: totalFinal.toString()
            };
          }

          return updatedItem;
        }
        return item;
      }));

      setEditingFields(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: false } }));
      setTempValues(prev => ({ ...prev, [itemId]: { ...prev[itemId], [field]: '' } }));
    } catch (error) {
      console.error('Error al guardar campo:', error);
      alert('Error al guardar el campo');
    }
  };

  const saveCalculatedFields = async (itemId: string, calculatedValues: any) => {
    try {
      const promises = Object.entries(calculatedValues).map(([field, value]) =>
        fetch(`/api/agendas-asesorias/plantilla/${itemId}/field`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            field: `c_${field}`,
            value: value,
            modifiedBy: user?.email || 'admin',
            modifiedByName: user?.displayName || user?.email || 'admin'
          }),
        })
      );

      await Promise.all(promises);
    } catch (error) {
      console.error('Error al guardar campos calculados:', error);
    }
  };

  const saveNewItem = async (item: PlantillaItem) => {
    try {
      const response = await fetch('/api/agendas-asesorias/plantilla', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...item,
          createdBy: user?.email || 'admin',
          createdByName: user?.displayName || user?.email || 'admin'
        }),
      });

      if (!response.ok) throw new Error('Error al guardar item');

      const result = await response.json();

      setPlantillaItems(prev => prev.map(i =>
        i.id === item.id ? { ...i, id: result.data.id } : i
      ));

      return result.data;
    } catch (error) {
      console.error('Error al guardar nuevo item:', error);
      setPlantillaItems(prev => prev.filter(i => i.id !== item.id));
      alert('Error al guardar el item');
      return null;
    }
  };

  const deleteItem = async (itemId: string) => {
    if (!confirm('¿Está seguro de que desea eliminar este item?')) {
      return;
    }

    try {
      const delParams = new URLSearchParams({
        modifiedBy: user?.email || 'admin',
        modifiedByName: user?.displayName || user?.email || 'admin'
      });
      const response = await fetch(`/api/agendas-asesorias/plantilla/${itemId}?${delParams}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Error al eliminar item');

      setPlantillaItems(prev => prev.filter(item => item.id !== itemId));
    } catch (error) {
      console.error('Error al eliminar item:', error);
      alert('Error al eliminar el item');
    }
  };

  const updateTotalesServicio = async (totales: { subtotal: string, iva: string, descuento: string, totalFinal: string }) => {
    if (!cotIdUpper) return;

    try {
      const response = await fetch(`/api/agendas-asesorias/totales-servicio/${cotIdUpper}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(totales),
      });

      if (!response.ok) {
        throw new Error('Error al actualizar los totales del servicio');
      }

      const result = await response.json();
      console.log('✅ Totales del servicio actualizados en BD:', result.data);

    } catch (error) {
      console.error('Error al actualizar totales del servicio:', error);
    }
  };

  const handleUpdateAdvanceStatus = async () => {
    if (!cotIdUpper) return;

    const newStatus = advanceStatus === 'no_recibido' ? 'recibido' : 'no_recibido';

    try {
      const response = await fetch(`/api/agendas-asesorias/client-advance-status/${cotIdUpper}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          c_advance_status: newStatus
        }),
      });

      if (!response.ok) {
        throw new Error('Error al actualizar el estado del anticipo');
      }

      const result = await response.json();
      console.log('✅ Estado de anticipo actualizado en BD:', result.data);

      setAdvanceStatus(newStatus);
    } catch (error) {
      console.error('Error al actualizar estado de anticipo:', error);
    }
  };

  const handleUpdateAdvanceValue = async () => {
    try {
      console.log('Actualizando valor de anticipo:', valorAnticipo);
    } catch (error) {
      console.error('Error al actualizar valor de anticipo:', error);
    }
  };

  const parseCOP = (formattedValue: string): number => {
    const cleanValue = formattedValue.replace(/[$\s.]/g, '').replace(',', '.');
    return parseFloat(cleanValue) || 0;
  };

  const loadAdvanceValue = async () => {
    if (!cotIdUpper) return;

    try {
      const response = await fetch(`/api/agendas-asesorias/advance-value/${cotIdUpper}`);

      if (!response.ok) {
        setValorAnticipoRaw(0);
        setValorAnticipo(formatCOP ? formatCOP(0) : '$0');
        return;
      }

      const result = await response.json();

      if (result.error) {
        console.error('Error al cargar valor de anticipo:', result.message);
        setValorAnticipoRaw(0);
        setValorAnticipo(formatCOP ? formatCOP(0) : '$0');
      } else {
        const value = result.data?.c_advance_value || 0;
        setValorAnticipoRaw(value);
        setValorAnticipo(formatCOP ? formatCOP(value) : `$${value.toLocaleString('es-CO')}`);
        console.log('💰 Valor de anticipo cargado:', value);
      }
    } catch (error) {
      console.error('Error al cargar valor de anticipo:', error);
      setValorAnticipoRaw(0);
      setValorAnticipo(formatCOP ? formatCOP(0) : '$0');
    }
  };

  const saveAdvanceValue = async () => {
    if (!cotIdUpper) return;

    try {
      const response = await fetch(`/api/agendas-asesorias/advance-value/${cotIdUpper}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          c_advance_value: valorAnticipoRaw
        }),
      });

      if (!response.ok) {
        throw new Error('Error al guardar el valor del anticipo');
      }

      const result = await response.json();
      console.log('💰 Valor de anticipo guardado:', result.data);

      setEditingValorAnticipo(false);

    } catch (error) {
      console.error('Error al guardar valor de anticipo:', error);
    }
  };

  const handleValorAnticipoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setValorAnticipo(value);

    const numericValue = parseCOP(value);
    setValorAnticipoRaw(numericValue);
  };

  const toggleEditValorAnticipo = () => {
    if (editingValorAnticipo) {
      saveAdvanceValue();
    } else {
      setValorAnticipo(valorAnticipoRaw.toString());
      setEditingValorAnticipo(true);
    }
  };

  const loadAdvanceStatus = async () => {
    if (!cotIdUpper) return;

    try {
      const response = await fetch(`/api/agendas-asesorias/client-advance-status/${cotIdUpper}`);

      if (!response.ok) {
        setAdvanceStatus('no_recibido');
        return;
      }

      const result = await response.json();

      if (result.error) {
        console.error('Error al cargar estado de anticipo:', result.message);
        setAdvanceStatus('no_recibido');
      } else {
        const status = result.data?.c_advance_status || 'no_recibido';
        setAdvanceStatus(status as 'no_recibido' | 'recibido');
        console.log('📊 Estado de anticipo cargado:', status);
      }
    } catch (error) {
      console.error('Error al cargar estado de anticipo:', error);
      setAdvanceStatus('no_recibido');
    }
  };

  const loadFacturasContabilidad = async () => {
    if (!cotIdUpper) return;

    setContabilidadLoading(true);
    try {
      const facturasEjemplo: Array<{
        id: string;
        numero: string;
        total: number;
        cobrado: number;
        creado: string;
        reembolsado: number;
        estado: string;
        anulado: boolean;
        correoEnviaFactura: string;
      }> = [];
      setFacturasContabilidad(facturasEjemplo);
    } catch (error) {
      console.error('Error al cargar facturas:', error);
    } finally {
      setContabilidadLoading(false);
    }
  };

  const loadInvoices = async () => {
    if (!cotIdUpper) return;

    try {
      const response = await fetch(`/api/agendas-asesorias/invoices/${cotIdUpper}`);

      if (!response.ok) {
        setInvoices([]);
        return;
      }

      const result = await response.json();

      if (result.error) {
        console.error('Error al cargar facturas:', result.message);
        setInvoices([]);
      } else {
        const invoicesData = result.data || [];
        setInvoices(invoicesData);
        console.log('📄 Facturas cargadas:', invoicesData.length);
      }
    } catch (error) {
      console.error('Error al cargar facturas:', error);
      setInvoices([]);
    }
  };

  const syncInvoices = async () => {
    if (!cotIdUpper) return;

    setLocalSyncing(true);
    try {
      const response = await fetch(`/api/agendas-asesorias/invoices/${cotIdUpper}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Error al sincronizar facturas');
      }

      const result = await response.json();
      console.log('📄 Facturas sincronizadas:', result.data);

      await loadInvoices();

    } catch (error) {
      console.error('Error al sincronizar facturas:', error);
    } finally {
      setLocalSyncing(false);
    }
  };

  const handleEmailChange = (invoiceId: string, email: string) => {
    setInvoices(prev => prev.map(invoice =>
      invoice.id === invoiceId
        ? { ...invoice, correoEnviaFactura: email }
        : invoice
    ));
  };

  const handleEmailSave = async (invoiceId: string) => {
    try {
      const invoice = invoices.find(inv => inv.id === invoiceId);
      if (!invoice) return;

      const response = await fetch(`/api/agendas-asesorias/invoices/email/${invoiceId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: invoice.correoEnviaFactura
        }),
      });

      if (!response.ok) {
        throw new Error('Error al guardar email');
      }

      console.log('Email guardado correctamente');
    } catch (error) {
      console.error('Error al guardar email:', error);
    }
  };

  const formatDateLong = (dateString: string): string => {
    if (!dateString) return '';

    try {
      let dateToProcess = dateString;
      if (dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
        dateToProcess = dateString + 'T12:00:00';
      }

      const date = new Date(dateToProcess);
      const day = date.getDate();
      const months = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
      ];
      const month = months[date.getMonth()];
      const year = date.getFullYear();

      return `${day}, ${month} del ${year}`;
    } catch (error) {
      return dateString;
    }
  };

  const formatPaymentStatus = (invoice: any): string => {
    if (invoice.anulado > 0) return 'ANULADO';
    if (invoice.estado === 'closed') return 'PAGO';
    if (invoice.estado === 'open') {
      const paid = parseFloat(invoice.cobrado) || 0;
      return paid === 0 ? 'PENDIENTE' : 'RESTA';
    }
    return 'PENDIENTE';
  };

  const getInvoiceStatusColor = (status: string): string => {
    switch (status) {
      case "PENDIENTE":
        return "bg-red-100 text-red-800";
      case "RESTA":
        return "bg-yellow-100 text-yellow-800";
      case "PAGO":
        return "bg-green-100 text-green-800";
      case "ANULADO":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const calcularTotalesTabla = () => {
    return plantillaItems.reduce((acc, it) => {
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
        subtotalTotal: acc.subtotalTotal + itemSubtotal,
        descuentoTotal: acc.descuentoTotal + itemDescVal,
        ivaTotal: acc.ivaTotal + itemTaxVal,
        totalFinal: acc.totalFinal + itemTotal
      };
    }, {
      subtotalTotal: 0,
      descuentoTotal: 0,
      ivaTotal: 0,
      totalFinal: 0
    });
  };

  const handleProductoSelect = async (itemId: string, producto: any) => {
    try {
      const cantidad = parseFloat(producto.cantidad || '1');
      const precio = parseFloat(producto.precio || '0');
      const descuento = parseFloat(producto.descuento || '0');
      const impuesto = parseFloat(producto.impuesto || '0');

      const subtotal = cantidad * precio;
      const valorDescuento = subtotal * descuento;
      const totalConDescuento = subtotal - valorDescuento;
      const valorIVA = totalConDescuento * impuesto;
      const totalFinal = totalConDescuento + valorIVA;

      setPlantillaItems(prev => prev.map(item => {
        if (item.id === itemId) {
          return {
            ...item,
            c_name: producto.nombre,
            c_nombre_dp: producto.id,
            c_descripcion: producto.descripcion,
            c_precio: precio.toString(),
            c_impuesto: impuesto.toString(),
            c_cantidad: cantidad.toString(),
            c_descuento: descuento.toString(),
            c_subtotal: subtotal.toString(),
            c_descuento_val: valorDescuento.toString(),
            c_val_iva: valorIVA.toString(),
            c_total: totalFinal.toString()
          };
        }
        return item;
      }));

      if (itemId.startsWith('temp-')) {
        await saveNewItem({
          ...plantillaItems.find(item => item.id === itemId)!,
          c_name: producto.nombre,
          c_nombre_dp: producto.id,
          c_descripcion: producto.descripcion,
          c_precio: precio.toString(),
          c_impuesto: impuesto.toString(),
          c_cantidad: cantidad.toString(),
          c_descuento: descuento.toString(),
          c_subtotal: subtotal.toString(),
          c_descuento_val: valorDescuento.toString(),
          c_val_iva: valorIVA.toString(),
          c_total: totalFinal.toString()
        });
      } else {
        await fetch(`/api/agendas-asesorias/plantilla/${itemId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            c_name: producto.nombre,
            c_nombre_dp: producto.id,
            c_descripcion: producto.descripcion,
            c_precio: precio.toString(),
            c_impuesto: impuesto.toString(),
            c_cantidad: cantidad.toString(),
            c_descuento: descuento.toString(),
            c_subtotal: subtotal.toString(),
            c_descuento_val: valorDescuento.toString(),
            c_val_iva: valorIVA.toString(),
            c_total: totalFinal.toString(),
            modifiedBy: user?.email || 'admin',
            modifiedByName: user?.displayName || user?.email || 'admin'
          }),
        });
      }
    } catch (error) {
      console.error('Error al seleccionar producto:', error);
      alert('Error al seleccionar el producto');
    }
  };

  const formatCurrency = (amount: string) => {
    if (!amount) return '$0';
    const num = parseFloat(amount);
    if (isNaN(num)) return '$0';
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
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
    readonly?: boolean;
  }> = ({ label, checked, onClick, icon, readonly = false }) => (
    <button
      onClick={readonly ? undefined : onClick}
      disabled={readonly ? false : checked}
      className={`
        inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors pointer-coarse:min-h-11
        ${checked
          ? 'bg-green-100 text-green-800 border border-green-200 cursor-not-allowed'
          : readonly
            ? 'bg-muted text-foreground border border-border cursor-not-allowed opacity-60'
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
    readonly?: boolean;
  }> = ({ label, checked, onClick, icon, readonly = false }) => (
    <button
      onClick={readonly ? undefined : onClick}
      className={`
        inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors pointer-coarse:min-h-11
        ${checked
          ? 'bg-green-100 text-green-800 border border-green-200 hover:bg-green-200'
          : readonly
            ? 'bg-muted text-foreground border border-border cursor-not-allowed opacity-60'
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

  const handleSaveFechaSegunda = async () => {
    if (!tempFechaSegunda || !cotIdUpper) return;

    try {
      setSavingFechaSegunda(true);

      const response = await fetch('/api/candelario/servicio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: cotIdUpper,
          segundaConvocatoriaISO: tempFechaSegunda
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Error al actualizar fecha segunda convocatoria');
      }

      const result = await response.json();
      if (result.ok) {
        const updatedEvent = { ...event };
        if (!updatedEvent.meta) updatedEvent.meta = {};
        updatedEvent.meta.segundaConvocatoria = result.data.c_fecha_segunda_convocatoria;
        updatedEvent.meta.fechaSegundaConvocatoria = result.data.c_fecha_segunda_convocatoria;
        updatedEvent.meta.c_fecha_segunda_convocatoria = result.data.c_fecha_segunda_convocatoria;

        if (tempFechaSegunda) {
          updatedEvent.meta.secondStartISO = fechaColombiaDeInput(tempFechaSegunda)?.toISOString() ?? null;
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
              <div className="flex items-center gap-3 pointer-coarse:flex-wrap movil-md:contents pointer-coarse:[&>:last-child]:min-h-11">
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
                  puedeConfirmar
                  confirmando={confirmandoInformes === persistKeyU}
                  onConfirm={handleConfirmarInformes}
                />
              </div>
              <div className="flex items-center gap-1 text-white/90 movil-md:-order-1 movil-md:basis-full movil-md:text-sm">
                <Calendar className="w-4 h-4" />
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
            <TabButton id="reportes" label="Contabilidad y Reportes" isActive={activeTab === 'reportes'} onClick={() => setActiveTab('reportes')} />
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
                  <Calendar className="w-5 h-5" />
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
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-xs bg-muted hover:bg-muted/80 rounded pointer-coarse:opacity-100 pointer-coarse:p-2 area-tactil"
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
                      {isEditingFechaSegunda ? (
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
                            disabled={savingFechaSegunda || !tempFechaSegunda}
                            className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:px-4"
                          >
                            {savingFechaSegunda ? 'Guardando...' : 'Guardar'}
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
                    <Calendar className="w-5 h-5" />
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
                    const Icono = iconoComercial(item, { comercialCitacion: Calendar });
                    const permiso = permisoComercial(item);
                    return item.reversible ? (
                      <CheckBadgeToggle
                        key={item.clave}
                        label={item.nombre}
                        checked={checks?.[item.clave] || false}
                        onClick={() => isTabEditable(permiso) && toggleComercialCheck(item.clave)}
                        icon={<Icono className="w-4 h-4" />}
                        readonly={!isTabEditable(permiso)}
                      />
                    ) : (
                      <CheckBadge
                        key={item.clave}
                        label={item.nombre}
                        checked={checks?.[item.clave] || false}
                        onClick={() => isTabEditable(permiso) && markModal(item.clave)}
                        icon={<Icono className="w-4 h-4" />}
                        readonly={!isTabEditable(permiso)}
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
                                onClick={isTabEditable('comercialTab') ? () => handleRemoveComercialFile(r) : undefined}
                                className={`p-1 rounded transition-colors area-tactil ${isTabEditable('comercialTab') ? 'hover:bg-muted' : 'cursor-not-allowed opacity-50'}`}
                                title={isTabEditable('comercialTab') ? "Eliminar" : "Solo lectura"}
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
                      disabled={comercialUploading}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => isTabEditable('comercialTab') && comercialFileInputRef.current?.click()}
                      disabled={!isTabEditable('comercialTab') || comercialUploading}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm font-medium transition-colors pointer-coarse:min-h-11 ${!isTabEditable('comercialTab') || comercialUploading
                        ? 'opacity-50 cursor-not-allowed bg-muted/50'
                        : 'bg-muted/50 hover:bg-muted'
                        }`}
                    >
                      <Upload className="w-4 h-4" />
                      {!isTabEditable('comercialTab') ? 'Solo lectura' : comercialUploading ? 'Subiendo...' : 'Subir archivos'}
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
                      <div className="flex justify-between items-center mb-4">
                        <div className="text-sm text-gray-600">
                          {plantillaItems.length} {plantillaItems.length === 1 ? 'item' : 'items'}
                        </div>
                        <Button
                          onClick={async () => {
                            const newItem: PlantillaItem = {
                              id: `temp-${Date.now()}`,
                              dateCreated: new Date().toISOString(),
                              dateModified: new Date().toISOString(),
                              createdBy: 'admin',
                              createdByName: 'Admin',
                              modifiedBy: 'admin',
                              modifiedByName: 'Admin',
                              c_nombre_dp: '',
                              c_descripcion: '',
                              c_precio: '0',
                              c_total: '0',
                              c_impuesto: '0',
                              c_fk: cotIdUpper || '',
                              c_descuento: '0',
                              c_name: '',
                              c_cantidad: '1',
                              c_descuento_val: '0',
                              c_val_iva: '0',
                              c_id_alegra: '',
                              c_ppp: '',
                              c_ts: '',
                              c_subtotal: '0'
                            };
                            setPlantillaItems(prev => [...prev, newItem]);
                            await saveNewItem(newItem);
                          }}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Agregar Item
                        </Button>
                      </div>
                      <div className="border rounded-lg shadow-sm movil-md:overflow-x-auto pointer-coarse:overflow-x-auto">
                        <table className="w-full caption-bottom text-sm border-collapse">
                          <thead className="[&_tr]:border-b sticky top-0 z-20 bg-gray-100 shadow-sm">
                            <tr className="border-b transition-colors">
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-left align-middle font-semibold whitespace-nowrap py-3">Nombre</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-center align-middle font-semibold whitespace-nowrap py-3">Descuento</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-right align-middle font-semibold whitespace-nowrap py-3">Precio</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-center align-middle font-semibold whitespace-nowrap py-3">Impuesto</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-center align-middle font-semibold whitespace-nowrap py-3">Cantidad</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-right align-middle font-semibold whitespace-nowrap py-3">Subtotal</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-right align-middle font-semibold whitespace-nowrap py-3">Val. Descuento</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-right align-middle font-semibold whitespace-nowrap py-3">Valor IVA</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-right align-middle font-semibold whitespace-nowrap py-3">Total</th>
                              <th className="bg-gray-100 text-foreground h-10 px-4 text-center align-middle font-semibold whitespace-nowrap py-3">Acciones</th>
                            </tr>
                          </thead>
                          <tbody className="[&_tr:last-child]:border-0">
                            {loadingItems ? (
                              <tr className="border-b transition-colors">
                                <td colSpan={11} className="text-center py-8 p-2 align-middle">
                                  <div className="flex items-center justify-center">
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                                    Cargando items...
                                  </div>
                                </td>
                              </tr>
                            ) : plantillaItems.length === 0 ? (
                              <tr className="border-b transition-colors">
                                <td colSpan={11} className="text-center py-8 text-muted-foreground p-2 align-middle">
                                  No hay items agregados
                                </td>
                              </tr>
                            ) : (
                              plantillaItems.map((item) => {
                                const cantidad = parseFloat(item.c_cantidad) || 1;
                                const precio = parseFloat(item.c_precio) || 0;
                                const descuento = parseFloat(item.c_descuento) || 0;
                                const impuesto = parseFloat(item.c_impuesto) || 0;

                                const subtotal = cantidad * precio;
                                const valorDescuento = subtotal * descuento;
                                const totalConDescuento = subtotal - valorDescuento;
                                const valorIVA = totalConDescuento * impuesto;
                                const totalFinal = totalConDescuento + valorIVA;

                                return (
                                  <tr key={item.id} className="hover:bg-muted/50 border-b transition-colors">
                                    <td className="font-medium align-top py-4 px-4 max-w-xs p-2">
                                      <div className="flex flex-col gap-1">
                                        <ProductDropdownPortal
                                          itemId={item.id}
                                          currentValue={item.c_name || item.c_nombre_dp || ''}
                                          onSelect={(producto: any) => handleProductoSelect(item.id, producto)}
                                          productosServicios={productosServicios}
                                          formatCurrency={formatCurrency}
                                          loading={loadingProductos}
                                        />
                                        <button
                                          onClick={() => {
                                            const newExpanded = new Set(expandedItems);
                                            if (newExpanded.has(item.id)) {
                                              newExpanded.delete(item.id);
                                            } else {
                                              newExpanded.add(item.id);
                                            }
                                            setExpandedItems(newExpanded);
                                          }}
                                          className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 mt-1 w-fit pointer-coarse:min-h-11"
                                        >
                                          {expandedItems.has(item.id) ? <XCircle className="w-3 h-3" /> : <Search className="w-3 h-3" />}
                                          {expandedItems.has(item.id) ? 'Cerrar descripción' : 'Ver/Editar descripción'}
                                        </button>
                                        {expandedItems.has(item.id) && (
                                          <div className="mt-2 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                                            <textarea
                                              value={tempValues[item.id]?.descripcion || item.c_descripcion || ''}
                                              onChange={(e) => {
                                                setTempValues(prev => ({
                                                  ...prev,
                                                  [item.id]: { ...prev[item.id], descripcion: e.target.value }
                                                }));
                                              }}
                                              onBlur={(e) => saveField(item.id, 'descripcion', e.target.value)}
                                              placeholder="Escriba la descripción aquí..."
                                              className="w-full min-h-[80px] p-2 text-xs border rounded bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y shadow-sm"
                                            />
                                          </div>
                                        )}
                                      </div>
                                    </td>
                                    <td className="align-top py-4 px-4 text-center p-2">
                                      {editingFields[item.id]?.descuento ? (
                                        <div className="flex items-center gap-1">
                                          <input
                                            type="number"
                                            value={tempValues[item.id]?.descuento || (parseFloat(item.c_descuento || '0') * 100).toString()}
                                            onChange={(e) => {
                                              setTempValues(prev => ({
                                                ...prev,
                                                [item.id]: { ...prev[item.id], descuento: e.target.value }
                                              }));
                                            }}
                                            ref={(input) => {
                                              if (input) {
                                                input.focus();
                                                input.select();
                                              }
                                            }}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                saveField(item.id, 'descuento', e.currentTarget.value);
                                              } else if (e.key === 'Escape') {
                                                cancelEditing(item.id, 'descuento');
                                              }
                                            }}
                                            onBlur={(e) => saveField(item.id, 'descuento', e.target.value)}
                                            className="w-16 p-1 border rounded text-sm text-center pointer-coarse:min-h-11"
                                            min="0"
                                            max="100"
                                            step="0.1"
                                          />
                                          <span className="text-xs">%</span>
                                        </div>
                                      ) : (
                                        <div className="flex items-center justify-center gap-1">
                                          <span>{(parseFloat(item.c_descuento || '0') * 100).toFixed(1)}%</span>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => startEditing(item.id, 'descuento', (parseFloat(item.c_descuento || '0') * 100).toString())}
                                            className="h-6 w-6 p-0"
                                          >
                                            <EditIcon className="w-3 h-3" />
                                          </Button>
                                        </div>
                                      )}
                                    </td>
                                    <td className="align-top py-4 px-4 text-right font-medium p-2">
                                      {editingFields[item.id]?.precio ? (
                                        <input
                                          type="number"
                                          defaultValue={item.c_precio || '0'}
                                          ref={(input) => {
                                            if (input) {
                                              input.focus();
                                              input.select();
                                            }
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              saveField(item.id, 'precio', e.currentTarget.value);
                                            } else if (e.key === 'Escape') {
                                              cancelEditing(item.id, 'precio');
                                            }
                                          }}
                                          onBlur={(e) => saveField(item.id, 'precio', e.currentTarget.value)}
                                          className="w-24 p-1 border rounded text-sm text-right pointer-coarse:min-h-11"
                                          min="0"
                                          step="1"
                                        />
                                      ) : (
                                        <div className="flex items-center justify-end gap-1">
                                          <span>{formatCurrency(item.c_precio)}</span>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => startEditing(item.id, 'precio', item.c_precio || '0')}
                                            className="h-6 w-6 p-0"
                                          >
                                            <EditIcon className="w-3 h-3" />
                                          </Button>
                                        </div>
                                      )}
                                    </td>
                                    <td className="align-top py-4 px-4 text-center p-2">
                                      {editingFields[item.id]?.impuesto ? (
                                        <div className="flex items-center gap-1">
                                          <input
                                            type="number"
                                            value={tempValues[item.id]?.impuesto || (parseFloat(item.c_impuesto || '0') * 100).toString()}
                                            onChange={(e) => {
                                              setTempValues(prev => ({
                                                ...prev,
                                                [item.id]: { ...prev[item.id], impuesto: e.target.value }
                                              }));
                                            }}
                                            ref={(input) => {
                                              if (input) {
                                                input.focus();
                                                input.select();
                                              }
                                            }}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                saveField(item.id, 'impuesto', e.currentTarget.value);
                                              } else if (e.key === 'Escape') {
                                                cancelEditing(item.id, 'impuesto');
                                              }
                                            }}
                                            onBlur={(e) => saveField(item.id, 'impuesto', e.target.value)}
                                            className="w-16 p-1 border rounded text-sm text-center pointer-coarse:min-h-11"
                                            min="0"
                                            max="100"
                                            step="0.1"
                                          />
                                          <span className="text-xs">%</span>
                                        </div>
                                      ) : (
                                        <div className="flex items-center justify-center gap-1">
                                          <span>{(parseFloat(item.c_impuesto || '0') * 100).toFixed(1)}%</span>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => startEditing(item.id, 'impuesto', (parseFloat(item.c_impuesto || '0') * 100).toString())}
                                            className="h-6 w-6 p-0"
                                          >
                                            <EditIcon className="w-3 h-3" />
                                          </Button>
                                        </div>
                                      )}
                                    </td>
                                    <td className="align-top py-4 px-4 text-center p-2">
                                      {editingFields[item.id]?.cantidad ? (
                                        <input
                                          type="number"
                                          defaultValue={item.c_cantidad || '1'}
                                          ref={(input) => {
                                            if (input) {
                                              input.focus();
                                              input.select();
                                            }
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              saveField(item.id, 'cantidad', e.currentTarget.value);
                                            } else if (e.key === 'Escape') {
                                              cancelEditing(item.id, 'cantidad');
                                            }
                                          }}
                                          onBlur={(e) => saveField(item.id, 'cantidad', e.currentTarget.value)}
                                          className="w-16 p-1 border rounded text-sm text-center pointer-coarse:min-h-11"
                                          min="1"
                                          step="1"
                                        />
                                      ) : (
                                        <div className="flex items-center justify-center gap-1">
                                          <span>{Number(item.c_cantidad || 0)}</span>
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => startEditing(item.id, 'cantidad', item.c_cantidad || '1')}
                                            className="h-6 w-6 p-0"
                                          >
                                            <EditIcon className="w-3 h-3" />
                                          </Button>
                                        </div>
                                      )}
                                    </td>
                                    <td className="align-top py-4 px-4 text-right font-medium p-2">{formatCurrency(subtotal.toString())}</td>
                                    <td className="align-top py-4 px-4 text-right font-medium p-2">{formatCurrency(valorDescuento.toString())}</td>
                                    <td className="align-top py-4 px-4 text-right font-medium p-2">{formatCurrency(valorIVA.toString())}</td>
                                    <td className="align-top py-4 px-4 text-right font-bold p-2">{formatCurrency(totalFinal.toString())}</td>
                                    <td className="align-top py-4 px-4 p-2">
                                      <div className="flex flex-col items-center gap-1">
                                        <div className="flex items-center gap-1 pointer-coarse:gap-3">
                                          <ItemHistorial itemId={item.id} itemName={item.c_name || item.c_nombre_dp || 'Item'} />
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => deleteItem(item.id)}
                                            className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                            title="Eliminar item"
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </Button>
                                        </div>
                                        {item.modifiedByName && !/admin/i.test(item.modifiedByName) && (
                                          <span className="text-[10px] text-gray-400 leading-tight text-center" title={`Modificado por ${item.modifiedByName}`}>
                                            {item.modifiedByName}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>

                      {(() => {
                        const summary = plantillaItems.reduce((acc, it) => {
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
                                <span className="font-medium">{formatCurrency(subtotal.toString())}</span>
                              </div>
                              <div className="flex items-center justify-between py-1">
                                <span className="text-muted-foreground">Total Descuento</span>
                                <span className="font-medium">{formatCurrency(descuento.toString())}</span>
                              </div>
                              <div className="flex items-center justify-between py-1">
                                <span className="text-muted-foreground">IVA</span>
                                <span className="font-medium">{formatCurrency(iva.toString())}</span>
                              </div>
                              <div className="border-t my-2" />
                              <div className="flex items-center justify-between py-1 text-lg">
                                <span className="font-semibold">TOTAL</span>
                                <span className="font-bold">{formatCurrency(total.toString())}</span>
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
                <div className="flex items-center justify-between mb-4 movil:flex-wrap movil:gap-2">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <DollarSign className="w-5 h-5" />
                    Contabilidad
                  </h3>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => onCreateInvoice?.(event)}
                      disabled={syncingInvoices}
                      className="bg-green-600 text-white hover:bg-green-700 rounded px-3 py-1 text-sm"
                      size="sm"
                    >
                      {syncingInvoices ? 'Creando...' : 'Facturar'}
                    </Button>
                    <Button
                      onClick={syncInvoices}
                      disabled={syncingInvoices || localSyncing}
                      className="bg-blue-600 text-white hover:bg-blue-700 rounded-full p-2"
                      size="sm"
                    >
                      <RefreshCw className={`w-4 h-4 ${localSyncing ? 'animate-spin' : ''}`} />
                    </Button>
                  </div>
                </div>

                <div className="mb-6">
                  <div className="overflow-x-auto border rounded-lg movil-md:border-0">
                    <Table className="tabla-tarjetas">
                      <TableHeader className="bg-gray-100">
                        <TableRow>
                          <TableHead className="p-3 text-left font-semibold text-gray-700">Número</TableHead>
                          <TableHead className="p-3 text-left font-semibold text-gray-700">Total</TableHead>
                          <TableHead className="p-3 text-left font-semibold text-gray-700">Cobrado</TableHead>
                          <TableHead className="p-3 text-left font-semibold text-gray-700">Creado</TableHead>
                          <TableHead className="p-3 text-left font-semibold text-gray-700">Estado</TableHead>
                          <TableHead className="p-3 text-left font-semibold text-gray-700">Correo envía factura</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invoices.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center p-4 text-gray-500">
                              No hay facturas registradas
                            </td>
                          </tr>
                        ) : (
                          invoices.map((invoice) => (
                            <tr key={invoice.id} className="border-b border-gray-100 hover:bg-gray-50">
                              <td className="p-3">
                                <button
                                  onClick={() => window.open(`https://app.alegra.com/invoice/view/id/${invoice.c_id_invoice}`, '_blank')}
                                  className="text-blue-600 hover:text-blue-800 hover:underline font-medium transition-colors"
                                  title="Ver factura en Alegra"
                                >
                                  {invoice.numero}
                                </button>
                              </td>
                              <td data-label="Total" className="p-3">{formatCOP ? formatCOP(invoice.total) : `$${invoice.total}`}</td>
                              <td data-label="Cobrado" className="p-3">{formatCOP ? formatCOP(invoice.cobrado) : `$${invoice.cobrado}`}</td>
                              <td data-label="Creado" className="p-3">{formatDateLong(invoice.creado)}</td>
                              <td data-label="Estado" className="p-3">
                                <span className={`px-2 py-1 rounded text-xs font-medium ${getInvoiceStatusColor(formatPaymentStatus(invoice))}`}>
                                  {formatPaymentStatus(invoice)}
                                </span>
                              </td>
                              <td data-label="Correo envía factura" className="p-3">
                                <input
                                  type="email"
                                  value={invoice.correoEnviaFactura || ''}
                                  onChange={(e) => handleEmailChange(invoice.id, e.target.value)}
                                  onBlur={() => handleEmailSave(invoice.id)}
                                  placeholder="correo@ejemplo.com"
                                  className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pointer-coarse:min-h-11"
                                />
                              </td>
                            </tr>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    className={`rounded-full w-8 h-8 p-0 flex items-center justify-center ${advanceStatus === 'recibido'
                      ? 'bg-green-500 border border-green-600 hover:bg-green-600'
                      : 'bg-gray-400 border border-gray-600 hover:bg-gray-500'
                      }`}
                    onClick={handleUpdateAdvanceStatus}
                  >
                    <CheckCircle className="w-4 h-4" />
                  </Button>
                  <div className="flex flex-col w-full">
                    <div className="text-base font-semibold text-gray-800">Valor de anticipo</div>
                    <div className="flex items-center gap-2">
                      {editingValorAnticipo ? (
                        <input
                          type="number"
                          value={valorAnticipo}
                          onChange={handleValorAnticipoChange}
                          className="flex-1 p-2 border border-gray-300 rounded-lg bg-white"
                          step="1"
                          min="0"
                          placeholder="0"
                          autoFocus
                        />
                      ) : (
                        <div className="flex-1 p-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-700 font-medium">
                          {formatCOP ? formatCOP(valorAnticipoRaw) : `$${valorAnticipoRaw.toLocaleString('es-CO')}`}
                        </div>
                      )}
                      <Button
                        onClick={toggleEditValorAnticipo}
                        className={`px-3 py-2 text-sm rounded-lg ${editingValorAnticipo
                          ? 'bg-green-600 text-white hover:bg-green-700'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                          }`}
                      >
                        {editingValorAnticipo ? (
                          <div className="flex items-center gap-1">
                            <Save className="w-4 h-4" />
                            Guardar
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Edit3 className="w-4 h-4" />
                            Editar
                          </div>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-muted/20 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Reportes
                </h3>
                <div className="flex items-center gap-2 mb-4">
                  {!repEditing ? (
                    <button
                      onClick={() => setRepEditing(true)}
                      className="inline-flex items-center gap-1 px-3 py-1 text-sm bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors pointer-coarse:min-h-11"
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
                          onFocus={() => {
                            if (!repHoraFinDate) {
                              const pc = extractPrimeraConvocatoria(event);
                              if (pc) {
                                const [defaultDate, defaultTime] = inputFechaHoraColombia(pc).split('T');
                                setRepHoraFinDate(defaultDate);
                                if (!repHoraFinTime) {
                                  setRepHoraFinTime(defaultTime);
                                  syncHoraFinISO(defaultDate, defaultTime);
                                } else {
                                  syncHoraFinISO(defaultDate, repHoraFinTime);
                                }
                                setRepDirty(true);
                              }
                            }
                          }}
                          className="w-full p-2 border border-border rounded-lg bg-background"
                          disabled={repLoading}
                        />
                        <input
                          type="time"
                          step="60"
                          value={repHoraFinTime}
                          onChange={(e) => { const v = e.target.value; setRepHoraFinTime(v); syncHoraFinISO(repHoraFinDate, v); setRepDirty(true); }}
                          onFocus={() => {
                            if (!repHoraFinTime) {
                              const pc = extractPrimeraConvocatoria(event);
                              if (pc) {
                                const [defaultDate, defaultTime] = inputFechaHoraColombia(pc).split('T');
                                setRepHoraFinTime(defaultTime);
                                if (!repHoraFinDate) {
                                  setRepHoraFinDate(defaultDate);
                                  syncHoraFinISO(defaultDate, defaultTime);
                                } else {
                                  syncHoraFinISO(repHoraFinDate, defaultTime);
                                }
                                setRepDirty(true);
                              }
                            }
                          }}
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
                    className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 pointer-coarse:min-h-11"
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
                          {isTabEditable('rolesTab') && <th className="px-3 py-2 text-left">Color</th>}
                          {isTabEditable('rolesTab') && <th className="px-3 py-2 text-right">Acciones</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {loadingOperarios ? (
                          <tr><td className="px-3 py-3 text-muted-foreground" colSpan={isTabEditable('rolesTab') ? 5 : 3}>Cargando...</td></tr>
                        ) : operarios.length === 0 ? (
                          <tr><td className="px-3 py-3 text-muted-foreground" colSpan={isTabEditable('rolesTab') ? 5 : 3}>Sin operarios agendados</td></tr>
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
                              {isTabEditable('rolesTab') && (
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
                              )}
                              {isTabEditable('rolesTab') && (
                              <td className="px-3 py-2 text-right">
                                <button
                                  onClick={() => handleDeleteOperario(op.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-rose-600 text-white rounded hover:bg-rose-700 disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:px-3"
                                  disabled={deletingOperarioIds.has(op.id)}
                                  title="Eliminar asignación"
                                >
                                  <X className="w-3.5 h-3.5" /> {deletingOperarioIds.has(op.id) ? 'Eliminando...' : 'Eliminar'}
                                </button>
                              </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  {isTabEditable('rolesTab') && (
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

                      {perError && (
                        <div className="text-sm text-red-500">{perError}</div>
                      )}
                      {perLoading && (
                        <div className="text-sm text-muted-foreground">Cargando personal...</div>
                      )}

                      {!perLoading && perResults.length > 0 && (
                        <div className="overflow-x-auto border rounded-lg movil-md:border-0">
                          <table className="w-full text-sm tabla-tarjetas">
                            <thead className="bg-gray-50 border-b border-gray-200">
                              <tr>
                                <th className="p-3 text-left font-medium text-gray-700">Número</th>
                                <th className="p-3 text-left font-medium text-gray-700">Total</th>
                                <th className="p-3 text-left font-medium text-gray-700">Cobrado</th>
                                <th className="p-3 text-left font-medium text-gray-700">Creado</th>
                                <th className="p-3 text-left font-medium text-gray-700">Estado</th>
                                <th className="p-3 text-left font-medium text-gray-700">Correo envía factura</th>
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
                                            className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded pointer-coarse:min-h-11 pointer-coarse:px-3 ${already || pending ? 'bg-muted text-muted-foreground cursor-not-allowed' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}
                                            disabled={already || pending}
                                            title={already ? 'Ya está agendado' : undefined}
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
                  )}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
