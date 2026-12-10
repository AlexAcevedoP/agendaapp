"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Calendar, RefreshCw, Search, X, Plus, ChevronDown, ChevronUp, ChevronRight, GripVertical, Filter, Trash2, RotateCcw, AlertTriangle, CheckCircle2, Info, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter, useSearchParams } from "next/navigation";
import { usePermissions } from "@/contexts/PermissionsContext";
import { useCortes } from "@/hooks/useCortes";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { useControlPagosSync } from "@/hooks/useControlPagosSync";
import { usePresence } from "@/hooks/usePresence";
import CorteModal from "@/components/CorteModal";
import {
  DndContext,
  closestCenter,
  pointerWithin,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  DragEndEvent,
  CollisionDetection,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface PaymentControl {
  alegra_bill_id: string;
  control_id: number | null;
  cuenta_cobro_id: number | null;
  documento_soporte: string;
  documento_pago: string;
  prestador_servicio: string;
  fecha_servicio: string;
  unidad: string;
  valor_cdc: number;
  banco_destino: string;
  inscrito_como: '' | 'PROVEEDOR' | 'NOMINA';
  retencion_descuento: number;
  valor_devolver: number;
  valor_a_pagar: number;
  pasa_por_banco: boolean;
  aprobado: boolean;
  pagado: boolean;
  status: string;
  entidad_bancaria: string;
  tipo_cuenta: string;
  numero_cuenta: string;
  observaciones?: string;
  observacionescontabilidad?: string;
  identificacion?: string;
  group_id?: number | null;
  estado?: '' | 'montado' | 'confirmado' | 'novedad';
  sort_order?: number;
  corte_id?: number | null;
  corte_name?: string | null;
}

type BulkField = 'banco_destino' | 'inscrito_como' | 'estado' | 'pasa_por_banco' | 'fecha_envio' | 'unidad';

type BulkFieldState = { enabled: boolean; value: any };

const BULK_FIELD_LABELS: Record<BulkField, string> = {
  banco_destino: "Banco",
  inscrito_como: "Tipo",
  estado: "Estado",
  pasa_por_banco: "Pasa Banco",
  fecha_envio: "Fecha",
  unidad: "Unidad",
};

const EMPTY_BULK_FIELDS: Record<BulkField, BulkFieldState> = {
  banco_destino: { enabled: false, value: '' },
  inscrito_como: { enabled: false, value: '' },
  estado: { enabled: false, value: '' },
  pasa_por_banco: { enabled: false, value: true },
  fecha_envio: { enabled: false, value: '' },
  unidad: { enabled: false, value: '' },
};

interface Toast {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}

let toastIdCounter = 0;

const LINEA_FILA_MOVIL = "movil-md:bg-[linear-gradient(to_top,var(--border)_1px,transparent_1px)] dark:movil-md:bg-[linear-gradient(to_top,var(--color-gray-700)_1px,transparent_1px)]";
const LINEA_GRUPO_MOVIL = "movil-md:bg-[linear-gradient(to_bottom,var(--color-gray-400)_4px,transparent_4px)] dark:movil-md:bg-[linear-gradient(to_bottom,var(--color-gray-500)_4px,transparent_4px)]";
const SOMBRA_FIJA_MOVIL = "movil-md:shadow-[6px_0_6px_-6px_rgb(0_0_0/0.25)] dark:movil-md:shadow-[6px_0_6px_-6px_rgb(0_0_0/0.7)]";
const CABECERA_FIJA_MOVIL = `movil-md:z-[12] movil-md:bg-gray-100 dark:movil-md:bg-gray-800 ${LINEA_FILA_MOVIL}`;
const ETIQUETA_SOLO_TACTIL = "hidden pointer-coarse:absolute pointer-coarse:inset-0 pointer-coarse:block";

function fondoFijoMovil(row: PaymentControl, nueva: boolean): string {
  if (nueva) return "movil-md:bg-blue-50 dark:movil-md:bg-[color-mix(in_srgb,var(--color-blue-900)_30%,var(--color-gray-900))]";
  if (row.estado === 'novedad') return "movil-md:bg-orange-100 dark:movil-md:bg-[color-mix(in_srgb,var(--color-orange-900)_40%,var(--color-gray-900))]";
  if (row.pasa_por_banco) return "movil-md:bg-[#70ad47]";
  if (row.estado === 'confirmado') return "movil-md:bg-green-100 dark:movil-md:bg-[color-mix(in_srgb,var(--color-green-800)_40%,var(--color-gray-900))]";
  if (row.estado === 'montado') return "movil-md:bg-blue-50 dark:movil-md:bg-[color-mix(in_srgb,var(--color-blue-900)_30%,var(--color-gray-900))]";
  return "movil-md:bg-white dark:movil-md:bg-gray-900";
}

function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[13000] flex flex-col gap-2 max-w-sm movil:left-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-sm font-medium animate-slide-in ${
            t.type === "error"
              ? "bg-red-600 text-white"
              : t.type === "success"
                ? "bg-green-600 text-white"
                : "bg-gray-800 text-white"
          }`}
        >
          {t.type === "error" && <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
          {t.type === "success" && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
          {t.type === "info" && <Info className="w-4 h-4 flex-shrink-0" />}
          <span className="flex-1">{t.message}</span>
          <button onClick={() => onDismiss(t.id)} aria-label="Cerrar aviso" className="ml-2 opacity-70 hover:opacity-100 cursor-pointer area-tactil">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function DroppableCorteHeader({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <tbody
      ref={setNodeRef}
      style={{
        outline: isOver ? '3px solid #6366f1' : undefined,
        background: isOver ? 'rgba(99, 102, 241, 0.15)' : undefined,
      }}
    >
      {children}
    </tbody>
  );
}

const corteAwareCollision: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  const corteCollision = pointerCollisions.find(c => String(c.id).startsWith('corte-drop-'));
  if (corteCollision) return [corteCollision];
  return closestCenter(args);
};

function SortableTableBody({
  id,
  children,
}: {
  id: string;
  children: (dragHandleProps: { attributes: Record<string, any>; listeners: Record<string, any> | undefined }) => React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <tbody ref={setNodeRef} style={style} className="movil-md:relative movil-md:has-aria-pressed:z-20">
      {children({ attributes, listeners })}
    </tbody>
  );
}

export default function ControlPagos() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasModuleAccessByName, userEmail } = usePermissions();
  const [data, setData] = useState<PaymentControl[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismissToast = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  const showToast = useCallback((type: Toast["type"], message: string) => {
    const id = ++toastIdCounter;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), type === "error" ? 6000 : 3000);
  }, []);

  const [groupingMode, setGroupingMode] = useState(false);
  const [selectedForGroup, setSelectedForGroup] = useState<Set<string>>(new Set());

  const [bulkMode, setBulkMode] = useState(false);
  const [selectedForBulk, setSelectedForBulk] = useState<Set<string>>(new Set());
  const [bulkModal, setBulkModal] = useState(false);
  const [bulkFields, setBulkFields] = useState<Record<BulkField, BulkFieldState>>(EMPTY_BULK_FIELDS);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useEstadoSesion<Set<number>>("pagos:gruposPlegados", () => new Set());
  const [collapsedCortes, setCollapsedCortes] = useEstadoSesion<Set<string>>("pagos:cortesPlegados", () => new Set());

  const [year, setYear] = useEstadoSesion("pagos:anio", () => new Date().getFullYear());
  const [month, setMonth] = useEstadoSesion("pagos:mes", () => new Date().getMonth() + 1);
  const [quincena, setQuincena] = useEstadoSesion<"all" | "1" | "2">("pagos:quincena", "all");
  const initialSearch = searchParams.get("search") || "";
  const [searchTerm, setSearchTerm] = useEstadoSesion("pagos:busqueda", initialSearch);
  const [localSearchTerm, setLocalSearchTerm] = useEstadoSesion("pagos:busquedaLocal", "");

  useEffect(() => {
    if (initialSearch) {
      setSearchTerm(initialSearch);
      setLocalSearchTerm("");
      const url = new URL(window.location.href);
      url.searchParams.delete("search");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const [pageSize] = useState(5000);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [sortConfig, setSortConfig] = useEstadoSesion<{ key: string; direction: 'asc' | 'desc' } | null>("pagos:orden", null);
  const [columnFilters, setColumnFilters] = useEstadoSesion<Record<string, string[]>>("pagos:filtrosColumna", {});
  const [activeFilterColumn, setActiveFilterColumn] = useState<string | null>(null);
  const [filterSearchTerm, setFilterSearchTerm] = useState<string>("");

  const [editingCell, setEditingCell] = useState<{ rowId: string; field: string } | null>(null);
  const [editValue, setEditValue] = useState<any>(null);

  const toggleSelectForGroup = (rowId: string) => {
    setSelectedForGroup(prev => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  };

  const toggleSelectForBulk = (rowId: string) => {
    setSelectedForBulk(prev => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  };

  const toggleSelectAllBulk = (rows: PaymentControl[]) => {
    setSelectedForBulk(prev => {
      const allSelected = rows.length > 0 && rows.every(r => prev.has(r.alegra_bill_id));
      if (allSelected) return new Set();
      return new Set(rows.map(r => r.alegra_bill_id));
    });
  };

  const exitBulkMode = () => {
    setBulkMode(false);
    setSelectedForBulk(new Set());
    setBulkModal(false);
    setBulkFields(EMPTY_BULK_FIELDS);
  };

  const applyBulkEdit = async () => {
    const ids = Array.from(selectedForBulk);
    if (ids.length === 0) return;

    const activeFields = (Object.keys(bulkFields) as BulkField[]).filter(f => bulkFields[f].enabled);
    if (activeFields.length === 0) {
      showToast("error", "Marca al menos un campo para aplicar");
      return;
    }

    const rowsByBillId = new Map(data.map(r => [r.alegra_bill_id, r] as const));
    const rows = ids.map(id => rowsByBillId.get(id)).filter(Boolean) as PaymentControl[];

    const sinControlId = rows.filter(r => !r.control_id);
    if (sinControlId.length > 0) {
      showToast("error", `${sinControlId.length} fila(s) sin registro guardado. Actualiza la tabla primero.`);
      return;
    }

    const updates: Record<string, any> = {};
    for (const f of activeFields) updates[f] = bulkFields[f].value;

    setBulkSaving(true);
    try {
      const res = await fetch('/api/control-pagos/bulk', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: rows.map(r => r.control_id), updates })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al aplicar los cambios');
      }

      const selected = new Set(ids);
      setData(prev => prev.map(item => {
        if (!selected.has(item.alegra_bill_id)) return item;
        const next: any = { ...item };
        for (const f of activeFields) {
          if (f === 'fecha_envio') next.fecha_servicio = bulkFields[f].value;
          else next[f] = bulkFields[f].value;
        }
        return next;
      }));

      const nombres = activeFields.map(f => BULK_FIELD_LABELS[f]).join(', ');
      showToast("success", `${rows.length} registro(s) actualizados: ${nombres}`);
      exitBulkMode();
    } catch (e: any) {
      showToast("error", e.message || "Error al aplicar los cambios");
    } finally {
      setBulkSaving(false);
    }
  };

  const toggleGroupCollapse = (groupId: number) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const applyGroupIdToSelected = async (groupId: number | null) => {
    const ids = Array.from(selectedForGroup);
    if (ids.length === 0) return;

    const rowsByBillId = new Map(data.map(r => [r.alegra_bill_id, r] as const));
    const rows = ids.map(id => rowsByBillId.get(id)).filter(Boolean) as PaymentControl[];
    const missingControlId = rows.some(r => !r.control_id);
    if (missingControlId) {
      showToast("error", "Hay filas sin control_id. Actualiza la tabla antes de agrupar.");
      return;
    }

    try {
      await Promise.all(
        rows.map(r =>
          fetch(`/api/control-pagos/${r.control_id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ group_id: groupId })
          })
        )
      );

      setData(prev => prev.map(item => (selectedForGroup.has(item.alegra_bill_id) ? { ...item, group_id: groupId } : item)));
      setSelectedForGroup(new Set());
      showToast("success", groupId === null ? `${ids.length} registro(s) desagrupados` : `${ids.length} registro(s) agrupados`);
    } catch (e: any) {
      showToast("error", "Error al agrupar: " + (e?.message || String(e)));
    }
  };

  const assignCorteToSelected = async (corteId: number | null) => {
    const ids = Array.from(selectedForCorte);
    if (ids.length === 0) return;
    const rowsByBillId = new Map(data.map(r => [r.alegra_bill_id, r] as const));
    const rows = ids.map(id => rowsByBillId.get(id)).filter(Boolean) as PaymentControl[];
    const missingControlId = rows.some(r => !r.control_id);
    if (missingControlId) {
      showToast("error", "Hay filas sin control_id. Actualiza la tabla primero.");
      return;
    }
    const corteName = corteId ? cortes.find(c => c.id === corteId)?.name || null : null;
    try {
      await assignCorteToItems(ids, corteId, async (billId, cId) => {
        const row = rowsByBillId.get(billId);
        if (!row?.control_id) return;
        await fetch(`/api/control-pagos/${row.control_id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ corte_id: cId })
        });
      });
      setData(prev => prev.map(item =>
        ids.includes(item.alegra_bill_id)
          ? { ...item, corte_id: corteId, corte_name: corteName }
          : item
      ));
      showToast("success", corteId ? `${ids.length} registro(s) asignados al corte "${corteName}"` : `${ids.length} registro(s) sin corte`);
    } catch {
      showToast("error", "Error al asignar corte");
    }
  };

  const handleDeleteCorte = async (corteId: number) => {
    setConfirmState({
      open: true,
      title: "Eliminar corte",
      message: (
        <div>
          Se eliminará el corte: <span className="font-medium">{cortes.find(c => c.id === corteId)?.name}</span>. Los registros asociados quedarán sin corte.
        </div>
      ),
      onConfirm: async () => {
        await deleteCorte(corteId);
        setData(prev => prev.map(item =>
          item.corte_id === corteId ? { ...item, corte_id: null, corte_name: null } : item
        ));
        setConfirmState({ open: false });
      }
    });
  };

  const [banks, setBanks] = useState<Array<{ id: number; name: string }>>([]);
  const [bankModal, setBankModal] = useState<{ open: boolean; billId: string | null; name: string; mode: 'add' | 'manage' }>({ open: false, billId: null, name: "", mode: 'add' });
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title?: string;
    message?: React.ReactNode;
    onConfirm?: () => void;
  }>({ open: false });

  const cortesHook = useCortes();
  const {
    cortes, corteFilter, setCorteFilter,
    corteMode, setCorteMode,
    selectedForCorte, setSelectedForCorte, toggleSelectForCorte,
    corteModal, setCorteModal,
    newCorteName, setNewCorteName,
    selectedCorteId, setSelectedCorteId,
    createCorte, deleteCorte, assignCorteToItems,
  } = cortesHook;

  const { setActiveCell, getCellEditor, otherUsers } = usePresence('control-pagos', userEmail);

  const [newRowId, setNewRowId] = useState<string | null>(null);

  const [trashModal, setTrashModal] = useState(false);
  const [trashData, setTrashData] = useState<any[]>([]);
  const [trashPage, setTrashPage] = useState(1);
  const [trashTotalPages, setTrashTotalPages] = useState(1);
  const [trashTotal, setTrashTotal] = useState(0);
  const [trashSearch, setTrashSearch] = useState('');
  const [trashLoading, setTrashLoading] = useState(false);

  const fetchTrash = useCallback(async (page = 1, search = '') => {
    setTrashLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (search) params.set('search', search);
      const res = await fetch(`/api/control-pagos/trash?${params}`);
      if (res.ok) {
        const json = await res.json();
        setTrashData(json.data || []);
        setTrashPage(json.page);
        setTrashTotalPages(json.totalPages);
        setTrashTotal(json.total);
      }
    } catch (e) {
      console.error('Error cargando papelera:', e);
    } finally {
      setTrashLoading(false);
    }
  }, []);

  const handleTrashAction = async (action: 'restore' | 'permanent-delete', ids: number[]) => {
    try {
      const res = await fetch('/api/control-pagos/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ids })
      });
      if (res.ok) {
        fetchTrash(trashPage, trashSearch);
        if (action === 'restore') {
          fetchData();
          showToast("success", `${ids.length} registro(s) restaurados`);
        } else {
          showToast("success", `${ids.length} registro(s) eliminados permanentemente`);
        }
      } else {
        showToast("error", action === 'restore' ? "Error al restaurar registro(s)" : "Error al eliminar permanentemente");
      }
    } catch {
      showToast("error", action === 'restore' ? "Error al restaurar registro(s)" : "Error al eliminar permanentemente");
    }
  };

  useEffect(() => {
    fetchData();
  }, [year, corteFilter]);

  const handleSort = (key: string) => {
    setSortConfig(prev => {
      if (prev?.key === key) {
        if (prev.direction === 'asc') return { key, direction: 'desc' as const };
        return null;
      }
      return { key, direction: 'asc' as const };
    });
  };

  const toggleColumnFilter = (column: string, value: string) => {
    setColumnFilters(prev => {
      const current = prev[column] || [];
      const newValues = current.includes(value)
        ? current.filter(v => v !== value)
        : [...current, value];
      return { ...prev, [column]: newValues };
    });
  };

  useEffect(() => {
    if (!activeFilterColumn) return;
    const handler = () => setActiveFilterColumn(null);
    const timer = setTimeout(() => document.addEventListener('click', handler), 0);
    return () => { clearTimeout(timer); document.removeEventListener('click', handler); };
  }, [activeFilterColumn]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1, 1);
    d.setMonth(d.getMonth() + delta);
    setYear(d.getFullYear());
    setMonth(d.getMonth() + 1);
  };

  useEffect(() => {
    const loadBanks = async () => {
      const res = await fetch(`/api/banks`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setBanks(data);
      } else {
        setBanks([
          { id: 1, name: "Bancolombia" },
          { id: 2, name: "Davivienda" },
        ]);
      }
    };
    loadBanks();
  }, []);


  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31);

      const params = new URLSearchParams({
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
        page: '1',
        pageSize: String(pageSize)
      });
      if (corteFilter !== 'all') params.set('corte_id', corteFilter);

      console.log('🔍 Fetching control-pagos:', `/api/control-pagos?${params.toString()}`);

      const res = await fetch(`/api/control-pagos?${params.toString()}`);

      if (!res.ok) {
        const errorText = await res.text();
        console.error('❌ Error response:', errorText);
        throw new Error('Error al cargar datos');
      }

      const json = await res.json();
      console.log('✅ Data received:', json);
      console.log('📊 Bills count:', json.data?.length || 0, 'page:', json.page, 'totalPages:', json.totalPages);

      setData(json.data || []);
      setTotal(json.total || 0);
      setTotalPages(1);
    } catch (e: any) {
      console.error('❌ Fetch error:', e);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const silentFetchData = useCallback(async () => {
    try {
      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31);
      const params = new URLSearchParams({
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
        page: '1',
        pageSize: String(pageSize)
      });
      if (corteFilter !== 'all') params.set('corte_id', corteFilter);
      const res = await fetch(`/api/control-pagos?${params.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      setData(json.data || []);
      setTotal(json.total || 0);
    } catch {}
  }, [year, pageSize, corteFilter]);

  useControlPagosSync(silentFetchData);

  const startEdit = (rowId: string, field: string, currentValue: any) => {
    setEditingCell({ rowId, field });
    setEditValue(currentValue);
    setActiveCell(rowId, field);
  };

  const fieldLabel = (field: string): string => ({
    banco_destino: "Banco",
    inscrito_como: "Tipo",
    entidad_bancaria: "Info Bancaria",
    info_bancaria: "Info Bancaria",
    fecha_servicio: "Fecha",
    fecha_envio: "Fecha",
    prestador_servicio: "Prestador",
    unidad: "Unidad",
    documento_pago: "Doc. Pago",
    alegra_payment_number: "Doc. Pago",
    documento_soporte: "Doc. Soporte",
    alegra_bill_number: "Doc. Soporte",
    cuenta_cobro_id: "# CDC",
    valor_cdc: "Valor CDC",
    retencion_descuento: "Retener",
    valor_devolver: "Devolver",
    valor_a_pagar: "A Pagar",
    pasa_por_banco: "Pasa Banco",
    observaciones: "Obs. T. Humano",
    observacionescontabilidad: "Obs. Contabilidad",
    estado: "Estado",
    corte_name: "Corte",
  }[field] ?? field);

  const saveInlineEdit = async (row: PaymentControl, field: string, value: any) => {
    try {
      let updateData = { [field]: value };

      if (field === 'valor_cdc') {
        updateData = { valor_total: value };
      } else if (field === 'prestador_servicio') {
        updateData = { prestador_nombre: value };
      } else if (field === 'fecha_envio') {
        updateData = { fecha_envio: value };
      } else if (field === 'alegra_payment_number') {
        updateData = { alegra_payment_number: value };
      } else if (field === 'alegra_bill_number') {
        updateData = { alegra_bill_number: value };
      }

      if (!row.control_id) {
        const res = await fetch('/api/control-pagos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            alegra_bill_id: row.alegra_bill_id,
            alegra_bill_number: row.documento_soporte,
            cuenta_cobro_id: row.cuenta_cobro_id,
            ...updateData
          })
        });
        if (!res.ok) throw new Error('Error al crear registro');
      } else {
        const res = await fetch(`/api/control-pagos/${row.control_id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updateData)
        });
        if (!res.ok) throw new Error('Error al actualizar');
      }

      const fieldToUpdate = field === 'valor_cdc' ? 'valor_cdc' : field;
      const currentEstado = row.estado;
      
      console.log('🎯 Cambiando estado:', { field, value, currentEstado });
      
      setData(prev => {
        const newData = prev.map(item =>
          item.alegra_bill_id === row.alegra_bill_id 
            ? { ...item, [fieldToUpdate]: value }
            : item
        );
        console.log('✅ Estado local actualizado:', newData.find(item => item.alegra_bill_id === row.alegra_bill_id)?.estado);
        return newData;
      });

      const controlId = row.control_id;
      if (controlId) {
        try {
          const refreshRes = await fetch(`/api/control-pagos/${controlId}`);
          if (refreshRes.ok) {
            const updatedRow = await refreshRes.json();
            
            const estadoToPreserve = field === 'estado' ? value : currentEstado;
            setData(prev => prev.map(item =>
              item.alegra_bill_id === row.alegra_bill_id 
                ? { ...item, ...updatedRow, estado: estadoToPreserve }
                : item
            ));
          }
        } catch (refreshError) {}
      } else {
        fetchData();
      }

      setEditingCell(null);
      setEditValue(null);
      setActiveCell(null, null);
      setNewRowId(null);
      showToast("success", `"${fieldLabel(field)}" guardado`);
    } catch (e: any) {
      showToast("error", "Error al guardar: " + e.message);
    }
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue(null);
    setActiveCell(null, null);
    setNewRowId(null);
  };

  const createRecordInline = async () => {
    const alegraId = `MANUAL-${Date.now()}`;
    try {
      const res = await fetch('/api/control-pagos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alegra_bill_id: alegraId,
          alegra_bill_number: 'MANUAL',
          prestador_nombre: '',
          valor_total: 0,
          fecha_envio: new Date().toISOString().split('T')[0],
          unidad: '',
          banco_destino: '',
          inscrito_como: '',
          retencion_descuento: 0,
          valor_devolver: 0,
          pasa_por_banco: false,
          entidad_bancaria: '',
          tipo_cuenta: '',
          numero_cuenta: '',
        }),
      });
      if (!res.ok) throw new Error('Error al crear registro');
      const created = await res.json();
      const newRow: PaymentControl = {
        alegra_bill_id: alegraId,
        control_id: created.id,
        cuenta_cobro_id: null,
        documento_soporte: 'MANUAL',
        documento_pago: '',
        prestador_servicio: '',
        fecha_servicio: new Date().toISOString().split('T')[0],
        unidad: '',
        valor_cdc: 0,
        banco_destino: '',
        inscrito_como: '',
        retencion_descuento: 0,
        valor_devolver: 0,
        valor_a_pagar: 0,
        pasa_por_banco: false,
        aprobado: false,
        pagado: false,
        status: '',
        entidad_bancaria: '',
        tipo_cuenta: '',
        numero_cuenta: '',
        observaciones: '',
        observacionescontabilidad: '',
        identificacion: '',
        group_id: null,
        estado: '',
        sort_order: 0,
        corte_id: null,
        corte_name: null,
      };
      setData(prev => [newRow, ...prev]);
      setNewRowId(alegraId);
      setTimeout(() => {
        setEditingCell({ rowId: alegraId, field: 'prestador_servicio' });
        setEditValue('');
      }, 100);
    } catch (e: any) {
      showToast("error", "Error al crear registro: " + e.message);
    }
  };

  const isEditingCell = (rowId: string, field: string) => {
    return editingCell?.rowId === rowId && editingCell?.field === field;
  };

  const PresenceBadge = ({ rowId, field }: { rowId: string; field: string }) => {
    const editor = getCellEditor(rowId, field);
    if (!editor) return null;
    return (
      <span className="absolute -top-2.5 left-0 text-[8px] font-bold px-1 rounded text-white z-10 whitespace-nowrap pointer-events-none" style={{ backgroundColor: editor.color }}>
        {editor.displayName.split(' ')[0]}
      </span>
    );
  };

  const cellPresenceStyle = (rowId: string, field: string): React.CSSProperties | undefined => {
    const editor = getCellEditor(rowId, field);
    if (!editor) return undefined;
    return { boxShadow: `inset 0 0 0 2px ${editor.color}`, position: 'relative' };
  };

  const calculateTotalsByBank = (items: PaymentControl[]): Record<string, number> => {
    const totals: Record<string, number> = {};

    items.forEach(item => {
      const banco = item.banco_destino || 'SIN BANCO';
      totals[banco] = (totals[banco] || 0) + item.valor_a_pagar;
    });

    return totals;
  };

  const getMonthName = (m: number): string => {
    const months = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return months[m - 1] || '';
  };

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0
    }).format(value);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  type DragEntry =
    | { type: 'group'; groupId: number; items: PaymentControl[] }
    | { type: 'single'; item: PaymentControl };

  const buildDragEntries = (items: PaymentControl[]): DragEntry[] => {
    const entries: DragEntry[] = [];
    const groupsById = new Map<number, PaymentControl[]>();
    const seenGroup = new Set<number>();

    items.forEach((p) => {
      const gid = p.group_id;
      if (gid) {
        if (!groupsById.has(gid)) groupsById.set(gid, []);
        groupsById.get(gid)!.push(p);

        if (!seenGroup.has(gid)) {
          seenGroup.add(gid);
          entries.push({ type: 'group', groupId: gid, items: groupsById.get(gid)! });
        }
      } else {
        entries.push({ type: 'single', item: p });
      }
    });

    return entries;
  };

  const getDragId = (entry: DragEntry): string => {
    return entry.type === 'group' ? `group-${entry.groupId}` : `single-${entry.item.alegra_bill_id}`;
  };

  const handleDragEnd = async (items: PaymentControl[], event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const overId = String(over.id);

    if (overId.startsWith('corte-drop-')) {
      const corteIdStr = overId.replace('corte-drop-', '');
      const newCorteId = corteIdStr === 'none' ? null : Number(corteIdStr);
      const newCorteName = newCorteId ? cortes.find(c => c.id === newCorteId)?.name || null : null;

      const activeId = String(active.id);
      const entries = buildDragEntries(items);
      const draggedEntry = entries.find(e => getDragId(e) === activeId);
      if (!draggedEntry) return;

      const draggedItems = draggedEntry.type === 'group' ? draggedEntry.items : [draggedEntry.item];
      const draggedIds = new Set(draggedItems.map(i => i.alegra_bill_id));

      setData(prev => prev.map(item =>
        draggedIds.has(item.alegra_bill_id)
          ? { ...item, corte_id: newCorteId, corte_name: newCorteName }
          : item
      ));

      for (const item of draggedItems) {
        if (item.control_id) {
          try {
            await fetch(`/api/control-pagos/${item.control_id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ corte_id: newCorteId })
            });
          } catch (err) {
            console.error('Error asignando corte:', err);
          }
        }
      }
      return;
    }

    const entries = buildDragEntries(items);
    const dragIds = entries.map(getDragId);

    const oldIndex = dragIds.indexOf(String(active.id));
    const newIndex = dragIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(entries, oldIndex, newIndex);

    const updates: { id: number; sort_order: number }[] = [];
    const newItems: PaymentControl[] = [];
    let sortIdx = 1;

    reordered.forEach((entry) => {
      if (entry.type === 'group') {
        entry.items.forEach((item) => {
          newItems.push({ ...item, sort_order: sortIdx });
          if (item.control_id) {
            updates.push({ id: item.control_id, sort_order: sortIdx });
          }
          sortIdx++;
        });
      } else {
        newItems.push({ ...entry.item, sort_order: sortIdx });
        if (entry.item.control_id) {
          updates.push({ id: entry.item.control_id, sort_order: sortIdx });
        }
        sortIdx++;
      }
    });

    const newItemsMap = new Map(newItems.map(item => [item.alegra_bill_id, item]));
    setData(prev => {
      const updated = prev.map(item => {
        const u = newItemsMap.get(item.alegra_bill_id);
        return u ? { ...item, sort_order: u.sort_order } : item;
      });
      return updated.sort((a, b) => {
        const sa = a.sort_order ?? 0;
        const sb = b.sort_order ?? 0;
        if (sa !== sb) return sa - sb;
        return 0;
      });
    });

    if (updates.length > 0) {
      try {
        await fetch('/api/control-pagos/reorder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates })
        });
      } catch (err) {
        console.error('Error actualizando orden:', err);
      }
    }
  };

  const matchesSearch = (item: PaymentControl, term: string) => {
    const t = term.toLowerCase();
    return (
      item.prestador_servicio.toLowerCase().includes(t) ||
      item.documento_soporte.toLowerCase().includes(t) ||
      item.documento_pago.toLowerCase().includes(t) ||
      item.unidad.toLowerCase().includes(t) ||
      (item.identificacion && item.identificacion.toLowerCase().includes(t)) ||
      (item.cuenta_cobro_id != null && String(item.cuenta_cobro_id).includes(t))
    );
  };

  const globalSearchData = searchTerm
    ? data.filter(item => matchesSearch(item, searchTerm))
    : null;

  const monthFilteredData = useMemo(() => {
    if (corteFilter !== 'all') return data;

    const inRange = data.filter(item => {
      if (!item.fecha_servicio) return false;
      const d = new Date(item.fecha_servicio + 'T00:00:00');
      if (d.getMonth() + 1 !== month) return false;
      if (quincena === '1') return d.getDate() <= 15;
      if (quincena === '2') return d.getDate() >= 16;
      return true;
    });

    const corteIds = new Set<number>();
    inRange.forEach(item => { if (item.corte_id) corteIds.add(item.corte_id); });

    if (corteIds.size === 0) return inRange;

    const inRangeIds = new Set(inRange.map(item => item.alegra_bill_id));
    const extras = data.filter(item =>
      item.corte_id && corteIds.has(item.corte_id) && !inRangeIds.has(item.alegra_bill_id)
    );

    return [...inRange, ...extras];
  }, [data, corteFilter, month, quincena]);

  const filteredData = (globalSearchData ?? monthFilteredData).filter(item => {
    if (!localSearchTerm) return true;
    return matchesSearch(item, localSearchTerm);
  });

  const columnFilteredData = filteredData.filter(item => {
    return Object.entries(columnFilters).every(([column, values]) => {
      if (values.length === 0) return true;
      const itemValue = column === 'entidad_bancaria'
        ? getInfoBancariaValue(item)
        : String((item as any)[column] ?? '');
      return values.includes(itemValue);
    });
  });

  const processedData = sortConfig
    ? [...columnFilteredData].sort((a, b) => {
        const { key, direction } = sortConfig;
        let aVal = (a as any)[key];
        let bVal = (b as any)[key];
        if (typeof aVal === 'boolean') aVal = aVal ? 1 : 0;
        if (typeof bVal === 'boolean') bVal = bVal ? 1 : 0;
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return direction === 'asc' ? aVal - bVal : bVal - aVal;
        }
        const aStr = String(aVal ?? '');
        const bStr = String(bVal ?? '');
        return direction === 'asc' ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
      })
    : columnFilteredData;

  const getInfoBancariaValue = (item: any): string => {
    const parts = [
      item.identificacion ? `Cc: ${item.identificacion}` : '',
      item.entidad_bancaria || '',
      item.tipo_cuenta && item.numero_cuenta ? `${item.tipo_cuenta} - ${item.numero_cuenta}` : '',
    ].filter(Boolean);
    return parts.join(' | ') || '';
  };

  const getUniqueValues = (column: string): string[] => {
    if (column === 'entidad_bancaria') {
      const values = new Set<string>(filteredData.map((item: PaymentControl) => getInfoBancariaValue(item)));
      return [...values].sort();
    }
    const values = new Set<string>(filteredData.map((item: PaymentControl) => String((item as any)[column] ?? '')));
    return [...values].sort();
  };

  const getFilterDisplayValue = (column: string, value: string): string => {
    if (column === 'pasa_por_banco') return value === 'true' ? 'SÍ' : 'NO';
    if (column === 'estado') {
      if (value === 'montado') return 'MONTADO';
      if (value === 'confirmado') return 'CONFIRMADO';
      if (value === 'novedad') return 'NOVEDAD';
      if (!value) return '(Sin estado)';
    }
    if (!value) return '(vacío)';
    return value;
  };

  const renderSortFilterHeader = (column: string, label: string, options?: { filterable?: boolean; align?: 'left' | 'right' | 'center' }) => {
    const { filterable = false, align = 'left' } = options || {};
    const isSorted = sortConfig?.key === column;
    const filterValues = columnFilters[column] || [];
    const isFiltered = filterValues.length > 0;

    const alignClass = align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
    const justifyClass = align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : '';
    const fijaMovil = column === 'prestador_servicio' ? `movil-md:sticky movil-md:left-13 ${CABECERA_FIJA_MOVIL} ${SOMBRA_FIJA_MOVIL}` : '';

    return (
      <th key={column} className={`px-3 py-3 font-semibold text-gray-700 dark:text-gray-300 ${alignClass} pointer-coarse:py-3.5 ${fijaMovil}`}>
        <div className={`flex items-center gap-1 ${justifyClass} pointer-coarse:gap-4`}>
          <button
            onClick={() => handleSort(column)}
            className="flex items-center gap-1 hover:text-blue-600 cursor-pointer select-none area-tactil"
          >
            <span className="text-xs">{label}</span>
            {isSorted ? (
              sortConfig!.direction === 'asc'
                ? <ChevronUp className="w-3 h-3" />
                : <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3 opacity-20" />
            )}
          </button>
          {filterable && (
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => { setActiveFilterColumn(prev => prev === column ? null : column); setFilterSearchTerm(""); }}
                aria-label={`Filtrar ${label}`}
                className={`p-0.5 rounded hover:bg-gray-200 dark:hover:bg-gray-600 cursor-pointer ${isFiltered ? 'text-blue-600' : 'text-gray-400'} area-tactil`}
              >
                <Filter className="w-3 h-3" />
              </button>
              {activeFilterColumn === column && (() => {
                const allValues = getUniqueValues(column);
                const visibleValues = filterSearchTerm
                  ? allValues.filter(v => getFilterDisplayValue(column, v).toLowerCase().includes(filterSearchTerm.toLowerCase()))
                  : allValues;
                return (
                <div className="absolute top-full left-0 z-[100] mt-1 bg-white dark:bg-gray-800 border dark:border-gray-600 rounded-lg shadow-lg p-2 min-w-[200px] movil-md:fixed movil-md:inset-x-2 movil-md:top-20 movil-md:mx-auto movil-md:mt-0 movil-md:max-w-sm movil-md:max-h-[calc(100dvh-6rem)] movil-md:overflow-y-auto">
                  <div className="flex justify-between items-center mb-2 pb-1 border-b dark:border-gray-600">
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-300">Filtrar</span>
                    {isFiltered && (
                      <button
                        onClick={() => setColumnFilters(prev => ({ ...prev, [column]: [] }))}
                        className="text-xs text-red-500 hover:text-red-700 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-2"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>
                  {allValues.length > 8 && (
                    <div className="mb-2">
                      <input
                        type="text"
                        value={filterSearchTerm}
                        onChange={(e) => setFilterSearchTerm(e.target.value)}
                        placeholder="Buscar..."
                        className="w-full border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-xs bg-white dark:bg-gray-700 dark:text-gray-200 pointer-coarse:h-11"
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  )}
                  <div className="max-h-[220px] overflow-auto movil-md:max-h-[55dvh]">
                  {visibleValues.map(val => (
                    <div key={val} onClick={() => toggleColumnFilter(column, val)} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 text-xs cursor-pointer rounded select-none pointer-coarse:min-h-11">
                      <input
                        type="checkbox"
                        checked={filterValues.includes(val)}
                        readOnly
                        className="h-3 w-3 pointer-events-none"
                      />
                      <span className="truncate">{getFilterDisplayValue(column, val)}</span>
                    </div>
                  ))}
                  {visibleValues.length === 0 && (
                    <p className="text-xs text-gray-400 px-2 py-1">Sin resultados</p>
                  )}
                  </div>
                </div>
                );
              })()}
            </div>
          )}
        </div>
      </th>
    );
  };

  const totalPorBanco = calculateTotalsByBank(processedData);
  const extraCols = (groupingMode || corteMode || bulkMode) ? 1 : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">Error: {error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow p-3">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="flex gap-3 items-center movil-md:flex-wrap pointer-coarse:flex-wrap">
            <Calendar className="w-5 h-5 text-gray-500 dark:text-gray-400" />

            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11"
            >
              {[2024, 2025, 2026].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <option key={m} value={m}>{getMonthName(m)}</option>
              ))}
            </select>

            <select
              value={quincena}
              onChange={(e) => setQuincena(e.target.value as "all" | "1" | "2")}
              className="border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11"
            >
              <option value="all">Todo el mes</option>
              <option value="1">1ra Quincena (1-15)</option>
              <option value="2">2da Quincena (16-fin)</option>
            </select>

            <select
              value={corteFilter}
              onChange={(e) => setCorteFilter(e.target.value)}
              className="border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11"
            >
              <option value="all">Todos los cortes</option>
              <option value="none">Sin corte</option>
              {cortes.map(c => (
                <option key={c.id} value={String(c.id)}>{c.name}</option>
              ))}
            </select>

          </div>

          <div className="flex gap-3 items-center movil-md:flex-wrap pointer-coarse:flex-wrap">
            <div className="relative movil-md:w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar en filtros..."
                value={localSearchTerm}
                onChange={(e) => { setLocalSearchTerm(e.target.value); setSearchTerm(''); }}
                className="border border-gray-300 dark:border-gray-600 rounded pl-10 pr-8 py-2 w-52 bg-white dark:bg-gray-800 dark:text-gray-200 movil-md:w-full pointer-coarse:h-11 pointer-coarse:pr-11"
              />
              {localSearchTerm && (
                <button
                  onClick={() => setLocalSearchTerm('')}
                  aria-label="Borrar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer area-tactil"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="relative movil-md:w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-400" />
              <input
                type="text"
                placeholder="Buscar global (todo el año)..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setLocalSearchTerm(''); }}
                className="border-2 border-blue-400 dark:border-blue-500 rounded pl-10 pr-8 py-2 w-60 bg-blue-50 dark:bg-blue-950 text-blue-900 dark:text-blue-100 placeholder-blue-400 dark:placeholder-blue-500 focus:ring-2 focus:ring-blue-300 movil-md:w-full pointer-coarse:h-11 pointer-coarse:pr-11"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  aria-label="Borrar búsqueda global"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-400 hover:text-blue-600 cursor-pointer area-tactil"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              onClick={() => {
                fetchData();
              }}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 cursor-pointer pointer-coarse:min-h-11"
            >
              <RefreshCw className="w-4 h-4" />
              Actualizar
            </button>

            <span className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              En vivo
            </span>

            <button
              onClick={() => {
                setGroupingMode(v => !v);
                setSelectedForGroup(new Set());
                exitBulkMode();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${groupingMode ? 'bg-blue-700 text-white hover:bg-blue-800' : 'bg-gray-800 text-white hover:bg-gray-700'} pointer-coarse:min-h-11`}
            >
              {groupingMode ? 'Salir de agrupar' : 'Agrupar'}
            </button>

            {groupingMode && (
              <>
                <button
                  disabled={selectedForGroup.size === 0}
                  onClick={() => applyGroupIdToSelected(Math.floor(Date.now() / 1000))}
                  className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${selectedForGroup.size === 0 ? 'bg-gray-200 text-gray-400' : 'bg-green-600 text-white hover:bg-green-700'} pointer-coarse:min-h-11`}
                >
                  Crear grupo
                </button>
                <button
                  disabled={selectedForGroup.size === 0}
                  onClick={() => applyGroupIdToSelected(null)}
                  className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${selectedForGroup.size === 0 ? 'bg-gray-200 text-gray-400' : 'bg-red-600 text-white hover:bg-red-700'} pointer-coarse:min-h-11`}
                >
                  Desagrupar
                </button>
              </>
            )}

            <button
              onClick={() => {
                setCorteMode(!corteMode);
                setSelectedForCorte(new Set());
                exitBulkMode();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${corteMode ? 'bg-indigo-700 text-white hover:bg-indigo-800' : 'bg-gray-800 text-white hover:bg-gray-700'} pointer-coarse:min-h-11`}
            >
              {corteMode ? 'Salir de cortes' : 'Asignar corte'}
            </button>

            {corteMode && selectedForCorte.size > 0 && (
              <button
                onClick={() => setCorteModal({ open: true, mode: 'assign' })}
                className="flex items-center gap-2 px-4 py-2 rounded cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700 pointer-coarse:min-h-11"
              >
                Asignar corte ({selectedForCorte.size})
              </button>
            )}

            <button
              onClick={() => {
                if (bulkMode) {
                  exitBulkMode();
                } else {
                  setGroupingMode(false);
                  setSelectedForGroup(new Set());
                  setCorteMode(false);
                  setSelectedForCorte(new Set());
                  setBulkMode(true);
                }
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${bulkMode ? 'bg-amber-600 text-white hover:bg-amber-700' : 'bg-gray-800 text-white hover:bg-gray-700'} pointer-coarse:min-h-11`}
            >
              <PencilLine className="w-4 h-4" />
              {bulkMode ? 'Salir de edición masiva' : 'Edición masiva'}
            </button>

            {bulkMode && (
              <button
                disabled={selectedForBulk.size === 0}
                onClick={() => { setBulkFields(EMPTY_BULK_FIELDS); setBulkModal(true); }}
                className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${selectedForBulk.size === 0 ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-amber-500 text-white hover:bg-amber-600'} pointer-coarse:min-h-11`}
              >
                Editar {selectedForBulk.size} registro{selectedForBulk.size === 1 ? '' : 's'}
              </button>
            )}

            <button
              onClick={() => setCorteModal({ open: true, mode: 'manage' })}
              className="flex items-center gap-2 px-4 py-2 rounded cursor-pointer bg-gray-800 text-white hover:bg-gray-700 pointer-coarse:min-h-11"
            >
              Gestionar cortes
            </button>

            <button
              onClick={createRecordInline}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 cursor-pointer pointer-coarse:min-h-11"
            >
              <Plus className="w-4 h-4" />
              Agregar registro
            </button>

            <button
              onClick={() => {
                setTrashModal(true);
                setTrashSearch('');
                fetchTrash(1, '');
              }}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 cursor-pointer pointer-coarse:min-h-11"
            >
              <Trash2 className="w-4 h-4" />
              Papelera
            </button>
          </div>
        </div>
      </div>

      {(Object.entries(columnFilters).some(([, v]) => v.length > 0) || sortConfig) && (
        <div className="bg-blue-50 dark:bg-blue-900/30 rounded-lg px-4 py-2 flex flex-wrap gap-2 items-center pointer-coarse:gap-y-6">
          <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">Filtros activos:</span>
          {sortConfig && (
            <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded text-xs movil-md:max-w-full movil-md:wrap-anywhere">
              Orden: {sortConfig.key} {sortConfig.direction === 'asc' ? '↑' : '↓'}
              <button onClick={() => setSortConfig(null)} aria-label="Quitar orden" className="hover:text-blue-900 cursor-pointer area-tactil"><X className="w-3 h-3" /></button>
            </span>
          )}
          {Object.entries(columnFilters).filter(([, v]) => v.length > 0).map(([col, values]) => (
            <span key={col} className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded text-xs movil-md:max-w-full movil-md:wrap-anywhere">
              {col}: {values.map(v => getFilterDisplayValue(col, v)).join(', ')}
              <button onClick={() => setColumnFilters(prev => ({ ...prev, [col]: [] }))} aria-label={`Quitar filtro ${col}`} className="hover:text-blue-900 cursor-pointer area-tactil"><X className="w-3 h-3" /></button>
            </span>
          ))}
          <button
            onClick={() => { setSortConfig(null); setColumnFilters({}); }}
            className="text-xs text-red-500 hover:text-red-700 ml-2 cursor-pointer area-tactil"
          >
            Limpiar todo
          </button>
        </div>
      )}

      {otherUsers.length > 0 && (
        <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm movil-md:flex-wrap pointer-coarse:flex-wrap">
          <span className="text-gray-500 dark:text-gray-400 text-xs">En línea:</span>
          {otherUsers.map(u => (
            <span key={u.email} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium text-white movil-md:max-w-full movil-md:wrap-anywhere" style={{ backgroundColor: u.color }}>
              <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulse" />
              {u.displayName}
              {u.field && <span className="opacity-75">({u.field})</span>}
            </span>
          ))}
        </div>
      )}

      {processedData.length > 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow overflow-hidden">
            <DndContext
              sensors={sensors}
              collisionDetection={corteAwareCollision}
              onDragEnd={(event) => handleDragEnd(processedData, event)}
            >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100 dark:bg-gray-800 border-b dark:border-gray-700">
                  <tr>
                    <th className={`px-1 py-3 w-8 movil-md:sticky movil-md:left-0 movil-md:w-13 ${CABECERA_FIJA_MOVIL}`}></th>
                    {(groupingMode || corteMode || bulkMode) && (
                      <th className="px-3 py-3 text-center font-semibold text-gray-700 dark:text-gray-300 text-xs pointer-coarse:relative">
                        {bulkMode ? (
                          <>
                          <input
                            id="cp-masiva-todas"
                            type="checkbox"
                            title="Seleccionar todas las filas visibles"
                            aria-label="Seleccionar todas las filas visibles"
                            checked={processedData.length > 0 && processedData.every(r => selectedForBulk.has(r.alegra_bill_id))}
                            onChange={() => toggleSelectAllBulk(processedData)}
                            className="h-4 w-4 cursor-pointer pointer-coarse:size-5"
                          />
                          <label htmlFor="cp-masiva-todas" aria-hidden="true" className={ETIQUETA_SOLO_TACTIL} />
                          </>
                        ) : 'Sel'}
                      </th>
                    )}
                    {renderSortFilterHeader('banco_destino', 'Banco', { filterable: true })}
                    {renderSortFilterHeader('inscrito_como', 'Tipo', { filterable: true })}
                    {renderSortFilterHeader('entidad_bancaria', 'Info Bancaria', { filterable: true })}
                    {renderSortFilterHeader('fecha_servicio', 'Fecha', { filterable: true })}
                    {renderSortFilterHeader('prestador_servicio', 'Prestador', { filterable: true })}
                    {renderSortFilterHeader('unidad', 'Unidad', { filterable: true })}
                    {renderSortFilterHeader('documento_pago', 'Doc. Pago', { filterable: true })}
                    {renderSortFilterHeader('documento_soporte', 'Doc. Soporte', { filterable: true })}
                    {renderSortFilterHeader('cuenta_cobro_id', '# CDC', { filterable: true })}
                    {renderSortFilterHeader('valor_cdc', 'Valor CDC', { filterable: true, align: 'right' })}
                    {renderSortFilterHeader('retencion_descuento', 'Retener', { filterable: true, align: 'right' })}
                    {renderSortFilterHeader('valor_devolver', 'Devolver', { filterable: true, align: 'right' })}
                    {renderSortFilterHeader('valor_a_pagar', 'A Pagar', { filterable: true, align: 'right' })}
                    {renderSortFilterHeader('pasa_por_banco', 'Pasa Banco', { filterable: true, align: 'center' })}
                    {renderSortFilterHeader('observaciones', 'Obs. T. Humano', { filterable: true })}
                    {renderSortFilterHeader('observacionescontabilidad', 'Obs. Contabilidad', { filterable: true })}
                    {renderSortFilterHeader('estado', 'Estado', { filterable: true, align: 'center' })}
                    {renderSortFilterHeader('corte_name', 'Corte', { filterable: true })}
                    <th className="px-3 py-3 text-center font-semibold text-gray-700 dark:text-gray-300 text-xs">Acciones</th>
                  </tr>
                </thead>
                <SortableContext
                  items={buildDragEntries(processedData).map(getDragId)}
                  strategy={verticalListSortingStrategy}
                >
                {(() => {
                    const columnsCount = 20 + extraCols;
                    const entries = buildDragEntries(processedData);

                    const renderPaymentRow = (row: PaymentControl, key: string, dragHandleProps?: { attributes: Record<string, any>; listeners: Record<string, any> | undefined }) => {
                      let rowClass = "border-b dark:border-gray-700 dark:text-gray-200 transition-colors";

                      if (row.estado === 'novedad') {
                        rowClass += " bg-orange-100 hover:bg-orange-200 dark:bg-orange-900/40 dark:hover:bg-orange-900/50";
                      } else if (row.pasa_por_banco) {
                        rowClass += " bg-[#70ad47] bg-opacity-20 hover:bg-opacity-30";
                      } else if (row.estado === 'confirmado') {
                        rowClass += " bg-green-100 hover:bg-green-200 dark:bg-green-800/40 dark:hover:bg-green-800/50";
                      } else if (row.estado === 'montado') {
                        rowClass += " bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/40";
                      } else {
                        rowClass += " hover:bg-gray-50 dark:hover:bg-gray-800";
                      }

                      if (newRowId === row.alegra_bill_id) {
                        rowClass += " ring-2 ring-blue-400 bg-blue-50 dark:bg-blue-900/30";
                      }

                      const rowEditors = otherUsers.filter(u => u.rowId === row.alegra_bill_id);
                      const celdaFijaMovil = `movil-md:z-[11] ${fondoFijoMovil(row, newRowId === row.alegra_bill_id)} ${LINEA_FILA_MOVIL}`;

                      return (
                        <tr key={key} className={rowClass} style={rowEditors.length > 0 ? { boxShadow: `inset 3px 0 0 ${rowEditors[0].color}` } : undefined}>
                          <td className={`px-1 py-2 w-8 movil-md:sticky movil-md:left-0 ${celdaFijaMovil} ${rowEditors.length > 0 ? 'movil-md:[box-shadow:inherit]' : ''} pointer-coarse:py-0`}>
                            {rowEditors.length > 0 && (
                              <div className="flex flex-col gap-0.5 mb-1">
                                {rowEditors.map(u => (
                                  <span key={u.email} title={`${u.displayName} editando ${u.field || 'esta fila'}`} className="text-[9px] font-bold px-1 rounded truncate max-w-[60px] block text-white movil-md:max-w-11" style={{ backgroundColor: u.color }}>
                                    {u.displayName.split(' ')[0]}
                                  </span>
                                ))}
                              </div>
                            )}
                            {dragHandleProps ? (
                              <div
                                {...dragHandleProps.attributes}
                                {...dragHandleProps.listeners}
                                className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 pointer-coarse:touch-none pointer-coarse:p-3.5"
                              >
                                <GripVertical className="h-4 w-4 text-gray-400" />
                              </div>
                            ) : (
                              <span className="w-4 h-4 block pointer-coarse:h-11" />
                            )}
                          </td>
                          {groupingMode && (
                            <td className="px-3 py-2 text-center pointer-coarse:relative">
                              <input
                                id={"cp-grupo-" + key}
                                type="checkbox"
                                checked={selectedForGroup.has(row.alegra_bill_id)}
                                onChange={() => toggleSelectForGroup(row.alegra_bill_id)}
                                className="h-4 w-4 pointer-coarse:size-5"
                              />
                              <label htmlFor={"cp-grupo-" + key} aria-hidden="true" className={ETIQUETA_SOLO_TACTIL} />
                            </td>
                          )}
                          {corteMode && !groupingMode && (
                            <td className="px-3 py-2 text-center pointer-coarse:relative">
                              <input
                                id={"cp-corte-" + key}
                                type="checkbox"
                                checked={selectedForCorte.has(row.alegra_bill_id)}
                                onChange={() => toggleSelectForCorte(row.alegra_bill_id)}
                                className="h-4 w-4 pointer-coarse:size-5"
                              />
                              <label htmlFor={"cp-corte-" + key} aria-hidden="true" className={ETIQUETA_SOLO_TACTIL} />
                            </td>
                          )}
                          {bulkMode && !groupingMode && !corteMode && (
                            <td className="px-3 py-2 text-center pointer-coarse:relative">
                              <input
                                id={"cp-masiva-" + key}
                                type="checkbox"
                                checked={selectedForBulk.has(row.alegra_bill_id)}
                                onChange={() => toggleSelectForBulk(row.alegra_bill_id)}
                                className="h-4 w-4 cursor-pointer pointer-coarse:size-5"
                              />
                              <label htmlFor={"cp-masiva-" + key} aria-hidden="true" className={ETIQUETA_SOLO_TACTIL} />
                            </td>
                          )}
                          <td className="px-3 py-2" style={cellPresenceStyle(row.alegra_bill_id, 'banco_destino')}>
                            <PresenceBadge rowId={row.alegra_bill_id} field="banco_destino" />
                            {isEditingCell(row.alegra_bill_id, 'banco_destino') ? (
                              <div className="flex gap-1">
                                <select
                                  value={editValue || ''}
                                  onChange={(e) => {
                                    if (e.target.value === "__manage__") {
                                      setBankModal({ open: true, billId: row.alegra_bill_id, name: "", mode: 'add' });
                                    } else {
                                      setEditValue(e.target.value);
                                    }
                                  }}
                                  onBlur={() => saveInlineEdit(row, 'banco_destino', editValue)}
                                  autoFocus
                                  className="border rounded px-2 py-1 text-sm bg-white pointer-coarse:h-11"
                                >
                                  <option value="">Selecciona banco</option>
                                  {banks.map((b) => (
                                    <option key={b.id} value={b.name}>{b.name}</option>
                                  ))}
                                  <option value="__manage__">+ Gestionar bancos…</option>
                                </select>
                                <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() => startEdit(row.alegra_bill_id, 'banco_destino', row.banco_destino)}
                                className="font-medium cursor-pointer hover:bg-blue-50 px-2 py-1 rounded area-tactil"
                              >
                                {row.banco_destino || '—'}
                              </span>
                            )}
                          </td>

                        <td className="px-3 py-2" style={cellPresenceStyle(row.alegra_bill_id, 'inscrito_como')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="inscrito_como" />
                          {isEditingCell(row.alegra_bill_id, 'inscrito_como') ? (
                            <div className="flex gap-1">
                              <select
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'inscrito_como', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 text-sm pointer-coarse:h-11"
                              >
                                <option value="">Seleccionar...</option>
                                <option value="PROVEEDOR">PROVEEDOR</option>
                                <option value="NOMINA">NOMINA</option>
                              </select>
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'inscrito_como', row.inscrito_como)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded area-tactil"
                            >
                              {row.inscrito_como ? (
                                <span className={`px-2 py-1 rounded text-xs font-medium ${row.inscrito_como === 'NOMINA'
                                  ? 'bg-purple-100 text-purple-800'
                                  : 'bg-blue-100 text-blue-800'
                                  }`}>
                                  {row.inscrito_como}
                                </span>
                              ) : (
                                <span className="text-gray-400 text-xs">—</span>
                              )}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-xs text-gray-600" style={cellPresenceStyle(row.alegra_bill_id, 'info_bancaria')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="info_bancaria" />
                          {isEditingCell(row.alegra_bill_id, 'info_bancaria') ? (
                            <div className="flex flex-col gap-1 min-w-[180px]">
                              <input
                                type="text"
                                value={editValue?.identificacion ?? ''}
                                onChange={(e) => setEditValue((prev: any) => ({ ...prev, identificacion: e.target.value }))}
                                placeholder="Identificación"
                                className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                                autoFocus
                              />
                              <input
                                type="text"
                                value={editValue?.entidad_bancaria ?? ''}
                                onChange={(e) => setEditValue((prev: any) => ({ ...prev, entidad_bancaria: e.target.value }))}
                                placeholder="Entidad bancaria"
                                className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                              />
                              <select
                                value={editValue?.tipo_cuenta ?? ''}
                                onChange={(e) => setEditValue((prev: any) => ({ ...prev, tipo_cuenta: e.target.value }))}
                                className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                              >
                                <option value="">Tipo cuenta...</option>
                                <option value="Ahorros">Ahorros</option>
                                <option value="Corriente">Corriente</option>
                              </select>
                              <input
                                type="text"
                                value={editValue?.numero_cuenta ?? ''}
                                onChange={(e) => setEditValue((prev: any) => ({ ...prev, numero_cuenta: e.target.value }))}
                                placeholder="Número de cuenta"
                                className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                              />
                              <div className="flex gap-1 justify-end pointer-coarse:gap-2">
                                <button
                                  onClick={async () => {
                                    const vals = editValue || {};
                                    const updateData = {
                                      identificacion: vals.identificacion ?? '',
                                      entidad_bancaria: vals.entidad_bancaria ?? '',
                                      tipo_cuenta: vals.tipo_cuenta ?? '',
                                      numero_cuenta: vals.numero_cuenta ?? '',
                                    };
                                    try {
                                      if (!row.control_id) {
                                        await fetch('/api/control-pagos', {
                                          method: 'POST',
                                          headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify({
                                            alegra_bill_id: row.alegra_bill_id,
                                            alegra_bill_number: row.documento_soporte,
                                            cuenta_cobro_id: row.cuenta_cobro_id,
                                            ...updateData
                                          })
                                        });
                                      } else {
                                        await fetch(`/api/control-pagos/${row.control_id}`, {
                                          method: 'PATCH',
                                          headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify(updateData)
                                        });
                                      }
                                      setData(prev => prev.map(item =>
                                        item.alegra_bill_id === row.alegra_bill_id
                                          ? { ...item, ...updateData }
                                          : item
                                      ));
                                      showToast("success", "Info bancaria guardada");
                                    } catch (e: any) {
                                      showToast("error", "Error al guardar: " + e.message);
                                    }
                                    setEditingCell(null);
                                    setEditValue(null);
                                  }}
                                  className="px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
                                >
                                  Guardar
                                </button>
                                <button onClick={cancelEdit} className="px-2 py-1 border rounded text-xs hover:bg-gray-100 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3">
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div
                              onClick={() => startEdit(row.alegra_bill_id, 'info_bancaria', {
                                identificacion: row.identificacion || '',
                                entidad_bancaria: row.entidad_bancaria || '',
                                tipo_cuenta: row.tipo_cuenta || '',
                                numero_cuenta: row.numero_cuenta || '',
                              })}
                              className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded border border-transparent hover:border-gray-200 min-h-[20px] area-tactil"
                              title="Haz clic para editar info bancaria"
                            >
                              {row.entidad_bancaria || row.identificacion ? (
                                <div className="flex flex-col gap-0.5">
                                  {row.identificacion && (
                                    <span className="font-medium">Cc: {row.identificacion}</span>
                                  )}
                                  {row.entidad_bancaria && (
                                    <span className="font-medium">{row.entidad_bancaria}</span>
                                  )}
                                  {row.tipo_cuenta && row.numero_cuenta && (
                                    <span className="text-gray-500">{row.tipo_cuenta} - {row.numero_cuenta}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-gray-300 italic">Sin info bancaria</span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-2 text-xs" style={cellPresenceStyle(row.alegra_bill_id, 'fecha_envio')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="fecha_envio" />
                          {isEditingCell(row.alegra_bill_id, 'fecha_envio') ? (
                            <div className="flex gap-1">
                              <input
                                type="date"
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'fecha_envio', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'fecha_envio', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 text-xs w-32 pointer-coarse:h-11"
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'fecha_envio', row.fecha_servicio)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                              title="Haz clic para editar fecha"
                            >
                              {row.fecha_servicio ? new Date(row.fecha_servicio + 'T00:00:00').toLocaleDateString('es-CO', { timeZone: 'America/Bogota' }) : '—'}
                            </span>
                          )}
                        </td>

                        <td className={`px-3 py-2 font-medium movil-md:sticky! movil-md:left-13 ${celdaFijaMovil} ${SOMBRA_FIJA_MOVIL}`} style={cellPresenceStyle(row.alegra_bill_id, 'prestador_servicio')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="prestador_servicio" />
                          {isEditingCell(row.alegra_bill_id, 'prestador_servicio') ? (
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'prestador_servicio', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'prestador_servicio', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 text-sm w-full min-w-[150px] pointer-coarse:h-11"
                                placeholder="Nombre del prestador..."
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'prestador_servicio', row.prestador_servicio)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 block min-h-[20px] min-w-[100px] area-tactil"
                              title="Haz clic para editar nombre del prestador"
                            >
                              {row.prestador_servicio || <span className="text-gray-300 italic">Sin nombre</span>}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-xs text-gray-600" style={cellPresenceStyle(row.alegra_bill_id, 'unidad')} title={row.unidad}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="unidad" />
                          {isEditingCell(row.alegra_bill_id, 'unidad') ? (
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'unidad', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'unidad', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 text-xs w-full min-w-[100px] pointer-coarse:h-11"
                                placeholder="Unidad..."
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'unidad', row.unidad)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 block min-h-[20px] min-w-[80px] area-tactil"
                              title="Haz clic para editar unidad"
                            >
                              {row.unidad || <span className="text-gray-300 italic">—</span>}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-xs font-mono" style={cellPresenceStyle(row.alegra_bill_id, 'alegra_payment_number')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="alegra_payment_number" />
                          {isEditingCell(row.alegra_bill_id, 'alegra_payment_number') ? (
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'alegra_payment_number', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'alegra_payment_number', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 w-24 text-xs pointer-coarse:h-11"
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'alegra_payment_number', row.documento_pago === '—' ? '' : row.documento_pago)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                              title="Haz clic para editar"
                            >
                              {row.documento_pago || '—'}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-xs font-mono" style={cellPresenceStyle(row.alegra_bill_id, 'documento_soporte')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="documento_soporte" />
                          {isEditingCell(row.alegra_bill_id, 'documento_soporte') ? (
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'alegra_bill_number', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'alegra_bill_number', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 w-32 text-xs pointer-coarse:h-11"
                                placeholder="Doc. soporte..."
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'documento_soporte', row.documento_soporte === '—' ? '' : row.documento_soporte)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                              title="Haz clic para editar documento de soporte"
                            >
                              {row.documento_soporte || '—'}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-center" style={cellPresenceStyle(row.alegra_bill_id, 'cuenta_cobro_id')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="cuenta_cobro_id" />
                          {row.cuenta_cobro_id ? (
                            <div className="flex items-center gap-1 justify-center">
                              <span
                                onClick={() => {
                                  const ccId = row.cuenta_cobro_id;
                                  const targetUrl = `/dashboard?module=Cuentas+de+cobro&ccId=CC-${ccId}`;

                                  if (hasModuleAccessByName('Cuentas de cobro (Aprobación)')) {
                                    router.push(`/dashboard?module=Cuentas+de+cobro+(Aprobación)&ccId=CC-${ccId}`);
                                    return;
                                  }

                                  if (hasModuleAccessByName('Cuentas de cobro (Pagos)')) {
                                    router.push(`/dashboard?module=Cuentas+de+cobro+(Pagos)&ccId=CC-${ccId}`);
                                    return;
                                  }

                                  if (hasModuleAccessByName('Cuentas de cobro')) {
                                    router.push(targetUrl);
                                    return;
                                  }

                                  console.log('No tiene permisos para ver detalle de cuenta de cobro');
                                }}
                                className="text-blue-600 hover:underline font-mono text-xs cursor-pointer area-tactil"
                                title="Click para ver detalles"
                              >
                                #{row.cuenta_cobro_id}
                              </span>
                            </div>
                          ) : (
                            <span className="text-gray-400 text-xs">—</span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-right font-semibold" style={cellPresenceStyle(row.alegra_bill_id, 'valor_cdc')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="valor_cdc" />
                          {isEditingCell(row.alegra_bill_id, 'valor_cdc') ? (
                            <div className="flex gap-1 justify-end">
                              <input
                                type="number"
                                value={editValue ?? 0}
                                onChange={(e) => setEditValue(parseFloat(e.target.value) || 0)}
                                onBlur={() => saveInlineEdit(row, 'valor_cdc', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'valor_cdc', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 w-24 text-right text-sm pointer-coarse:h-11"
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'valor_cdc', row.valor_cdc)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 inline-block min-w-[100px] area-tactil"
                              title="Haz clic para editar Valor CDC"
                            >
                              {formatCurrency(row.valor_cdc)}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-right" style={cellPresenceStyle(row.alegra_bill_id, 'retencion_descuento')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="retencion_descuento" />
                          {isEditingCell(row.alegra_bill_id, 'retencion_descuento') ? (
                            <div className="flex gap-1 justify-end">
                              <input
                                type="number"
                                value={editValue || 0}
                                onChange={(e) => setEditValue(parseFloat(e.target.value) || 0)}
                                onBlur={() => saveInlineEdit(row, 'retencion_descuento', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'retencion_descuento', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 w-24 text-right text-sm pointer-coarse:h-11"
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'retencion_descuento', row.retencion_descuento)}
                              className="text-red-600 cursor-pointer hover:bg-red-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                            >
                              {formatCurrency(row.retencion_descuento)}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-right" style={cellPresenceStyle(row.alegra_bill_id, 'valor_devolver')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="valor_devolver" />
                          {isEditingCell(row.alegra_bill_id, 'valor_devolver') ? (
                            <div className="flex gap-1 justify-end">
                              <input
                                type="number"
                                value={editValue || 0}
                                onChange={(e) => setEditValue(parseFloat(e.target.value) || 0)}
                                onBlur={() => saveInlineEdit(row, 'valor_devolver', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'valor_devolver', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 w-24 text-right text-sm pointer-coarse:h-11"
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'valor_devolver', row.valor_devolver)}
                              className="text-green-600 cursor-pointer hover:bg-green-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                            >
                              {formatCurrency(row.valor_devolver)}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-right font-bold text-blue-700">
                          {formatCurrency(row.valor_a_pagar)}
                        </td>

                        <td className="px-3 py-2 text-center">
                          <span
                            onClick={() => saveInlineEdit(row, 'pasa_por_banco', !row.pasa_por_banco)}
                            className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${row.pasa_por_banco ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                              } area-tactil`}
                          >
                            {row.pasa_por_banco ? 'SÍ' : 'NO'}
                          </span>
                        </td>

                        <td className="px-3 py-2" style={cellPresenceStyle(row.alegra_bill_id, 'observaciones')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="observaciones" />
                          {isEditingCell(row.alegra_bill_id, 'observaciones') ? (
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'observaciones', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'observaciones', editValue)}
                                autoFocus
                                placeholder="Observaciones Talento Humano..."
                                className="border rounded px-2 py-1 text-xs w-full min-w-[150px] pointer-coarse:h-11"
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'observaciones', row.observaciones)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 block min-h-[20px] min-w-[100px] area-tactil"
                              title="Haz clic para editar observaciones Talento Humano"
                            >
                              {row.observaciones || <span className="text-gray-300 italic text-xs">Sin observaciones</span>}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2" style={cellPresenceStyle(row.alegra_bill_id, 'observacionescontabilidad')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="observacionescontabilidad" />
                          {isEditingCell(row.alegra_bill_id, 'observacionescontabilidad') ? (
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'observacionescontabilidad', editValue)}
                                onKeyDown={(e) => e.key === 'Enter' && saveInlineEdit(row, 'observacionescontabilidad', editValue)}
                                autoFocus
                                placeholder="Observaciones Contabilidad..."
                                className="border rounded px-2 py-1 text-xs w-full min-w-[150px] pointer-coarse:h-11"
                              />
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'observacionescontabilidad', row.observacionescontabilidad)}
                              className="cursor-pointer hover:bg-blue-50 px-2 py-1 rounded border border-transparent hover:border-gray-200 block min-h-[20px] min-w-[100px] area-tactil"
                              title="Haz clic para editar observaciones Contabilidad"
                            >
                              {row.observacionescontabilidad || <span className="text-gray-300 italic text-xs">Sin observaciones</span>}
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-center" style={cellPresenceStyle(row.alegra_bill_id, 'estado')}>
                          <PresenceBadge rowId={row.alegra_bill_id} field="estado" />
                          {isEditingCell(row.alegra_bill_id, 'estado') ? (
                            <div className="flex gap-1 justify-center">
                              <select
                                value={editValue || ''}
                                onChange={(e) => setEditValue(e.target.value)}
                                onBlur={() => saveInlineEdit(row, 'estado', editValue)}
                                autoFocus
                                className="border rounded px-2 py-1 text-xs pointer-coarse:h-11"
                              >
                                <option value="">Sin estado</option>
                                <option value="montado">Montado</option>
                                <option value="confirmado">Confirmado</option>
                                <option value="novedad">Novedad</option>
                              </select>
                              <button onClick={cancelEdit} aria-label="Cancelar edición" className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5">
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : row.estado ? (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'estado', row.estado)}
                              className={`cursor-pointer px-2 py-1 rounded text-xs font-bold border border-transparent hover:brightness-95 ${row.estado === 'confirmado'
                                ? 'bg-green-100 text-green-800'
                                : row.estado === 'novedad'
                                  ? 'bg-orange-100 text-orange-800'
                                  : 'bg-blue-100 text-blue-800'
                                } area-tactil`}
                            >
                              {row.estado.toUpperCase()}
                            </span>
                          ) : (
                            <span
                              onClick={() => startEdit(row.alegra_bill_id, 'estado', '')}
                              className="cursor-pointer text-gray-400 text-xs hover:text-gray-600 area-tactil"
                            >
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-3 py-2 text-xs">
                          <select
                            value={row.corte_id ? String(row.corte_id) : ""}
                            onChange={async (e) => {
                              const newCorteId = e.target.value ? Number(e.target.value) : null;
                              const corteName = newCorteId ? cortes.find(c => c.id === newCorteId)?.name || null : null;
                              setData(prev => prev.map(item =>
                                item.alegra_bill_id === row.alegra_bill_id
                                  ? { ...item, corte_id: newCorteId, corte_name: corteName }
                                  : item
                              ));
                              if (!row.control_id) {
                                try {
                                  await fetch('/api/control-pagos', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      alegra_bill_id: row.alegra_bill_id,
                                      alegra_bill_number: row.documento_soporte,
                                      cuenta_cobro_id: row.cuenta_cobro_id,
                                      corte_id: newCorteId
                                    })
                                  });
                                  fetchData();
                                } catch {}
                              } else {
                                try {
                                  await fetch(`/api/control-pagos/${row.control_id}`, {
                                    method: 'PATCH',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ corte_id: newCorteId })
                                  });
                                } catch {}
                              }
                            }}
                            className={`h-7 px-2 border rounded text-xs cursor-pointer bg-transparent ${row.corte_name ? 'border-indigo-300 text-indigo-800 dark:border-indigo-600 dark:text-indigo-300' : 'border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400'} pointer-coarse:h-11`}
                          >
                            <option value="">Sin corte</option>
                            {cortes.map(c => (
                              <option key={c.id} value={String(c.id)}>{c.name}</option>
                            ))}
                          </select>
                        </td>

                        <td className="px-3 py-2 text-center">
                          {row.control_id ? (
                            <button
                              onClick={() => {
                                setConfirmState({
                                  open: true,
                                  title: "Eliminar registro",
                                  message: "¿Seguro que deseas eliminar este registro?",
                                  onConfirm: async () => {
                                    const res = await fetch(`/api/control-pagos/${row.control_id}`, { method: 'DELETE' });
                                    if (res.ok) {
                                      setData((prev) => prev.filter((x) => x.control_id !== row.control_id));
                                    }
                                    setConfirmState({ open: false });
                                  }
                                });
                              }}
                              className="px-2 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700 cursor-pointer area-tactil"
                            >
                              Eliminar
                            </button>
                          ) : (
                            <span className="text-gray-300 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                      );
                    };

                    const corteGroupsMap = new Map<string, typeof entries>();
                    entries.forEach(entry => {
                      const cn = entry.type === 'group' ? (entry.items[0]?.corte_name || '') : (entry.item.corte_name || '');
                      if (!corteGroupsMap.has(cn)) corteGroupsMap.set(cn, []);
                      corteGroupsMap.get(cn)!.push(entry);
                    });

                    return Array.from(corteGroupsMap.entries()).flatMap(([corteName, corteEntries]) => {
                      const nodes: React.ReactNode[] = [];

                      const corteObj = cortes.find(c => c.name === corteName);
                      const droppableCorteId = corteObj ? `corte-drop-${corteObj.id}` : 'corte-drop-none';
                      const corteKey = corteName || '__sin_corte__';
                      const isCorteCollapsed = collapsedCortes.has(corteKey);
                      nodes.push(
                        <DroppableCorteHeader id={droppableCorteId} key={`corte-hdr-${corteName || 'sin-corte'}`}>
                          <tr
                            className="bg-indigo-100 dark:bg-indigo-900/40 border-t-4 border-indigo-400 dark:border-indigo-600 cursor-pointer hover:bg-indigo-200 dark:hover:bg-indigo-900/60 transition-colors"
                            onClick={() => setCollapsedCortes(prev => {
                              const next = new Set(prev);
                              if (next.has(corteKey)) next.delete(corteKey); else next.add(corteKey);
                              return next;
                            })}
                          >
                            <td colSpan={columnsCount} className="px-4 py-3">
                              <span className="text-sm font-bold text-indigo-800 dark:text-indigo-300 uppercase flex items-center gap-2 movil-md:sticky movil-md:left-4 movil-md:w-fit">
                                {isCorteCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                {corteName || 'Sin corte'}
                                <span className="text-xs font-normal opacity-70">
                                  ({corteEntries.reduce((sum, e) => sum + (e.type === 'group' ? e.items.length : 1), 0)} registros)
                                </span>
                              </span>
                            </td>
                          </tr>
                        </DroppableCorteHeader>
                      );

                      if (isCorteCollapsed) return nodes;

                      corteEntries.forEach(entry => {
                        const dragId = getDragId(entry);

                        if (entry.type === 'group') {
                          const groupTotal = entry.items.reduce((sum, p) => sum + (Number(p.valor_a_pagar) || 0), 0);
                          const isCollapsed = collapsedGroups.has(entry.groupId);

                          nodes.push(
                            <SortableTableBody id={dragId} key={dragId}>
                              {({ attributes, listeners }) => (
                                <>
                                  <tr className="bg-gray-100 dark:bg-gray-800 border-t-4 border-gray-400 dark:border-gray-500">
                                    <td className={`px-1 py-2 w-8 movil-md:sticky movil-md:left-0 movil-md:z-[11] movil-md:bg-gray-100 dark:movil-md:bg-gray-800 ${LINEA_GRUPO_MOVIL} pointer-coarse:py-0`}>
                                      <div
                                        {...attributes}
                                        {...listeners}
                                        className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 pointer-coarse:touch-none pointer-coarse:p-3.5"
                                      >
                                        <GripVertical className="h-4 w-4 text-gray-400" />
                                      </div>
                                    </td>
                                    <td colSpan={columnsCount - 1} className="px-3 py-2 text-xs font-semibold text-gray-900 dark:text-gray-100">
                                      <div className="flex items-center justify-between gap-3 movil-md:sticky movil-md:left-16 movil-md:w-[calc(100vw-6.5rem)]">
                                        <button
                                          type="button"
                                          onClick={() => toggleGroupCollapse(entry.groupId)}
                                          className="inline-flex items-center gap-2 hover:opacity-80 cursor-pointer area-tactil"
                                        >
                                          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                          <span>AGRUPADO</span>
                                        </button>
                                        <span className="text-gray-700 dark:text-gray-200">Total: {formatCurrency(groupTotal)}</span>
                                      </div>
                                    </td>
                                  </tr>
                                  {!isCollapsed && entry.items.map((p, j) => renderPaymentRow(p, `g-${entry.groupId}-${j}-${p.alegra_bill_id}`))}
                                  <tr className="bg-gray-50 dark:bg-gray-800 border-t border-gray-300 dark:border-gray-600">
                                    <td colSpan={columnsCount} className="px-3 py-2">
                                      <div className="flex items-center justify-end gap-3 text-sm font-bold movil-md:sticky movil-md:left-3 movil-md:w-[calc(100vw-4.5rem)]">
                                        <span className="text-gray-800 dark:text-gray-100">TOTAL AGRUPADO</span>
                                        <span className="text-blue-700 dark:text-blue-300">{formatCurrency(groupTotal)}</span>
                                      </div>
                                    </td>
                                  </tr>
                                  <tr className="bg-white dark:bg-gray-900">
                                    <td colSpan={columnsCount} className="px-0 py-3">
                                      <div className="h-3 bg-gray-600 dark:bg-gray-600" />
                                    </td>
                                  </tr>
                                </>
                              )}
                            </SortableTableBody>
                          );
                        } else {
                          nodes.push(
                            <SortableTableBody id={dragId} key={dragId}>
                              {({ attributes, listeners }) => (
                                renderPaymentRow(entry.item, `s-${entry.item.alegra_bill_id}`, { attributes, listeners })
                              )}
                            </SortableTableBody>
                          );
                        }
                      });

                      return nodes;
                    });
                  })()}
                </SortableContext>

                <tfoot className="bg-gray-50 dark:bg-gray-800 font-bold">
                  {Object.entries(totalPorBanco).map(([banco, total], idx) => (
                    <tr key={idx} className="border-t-2 dark:border-gray-600">
                      <td colSpan={13 + extraCols} className="px-3 py-2 text-right dark:text-gray-300">
                        TOTAL PAGOS POR {banco.toUpperCase()}
                      </td>
                      <td className="px-3 py-2 text-right text-blue-700 dark:text-blue-400">
                        {formatCurrency(total)}
                      </td>
                      <td colSpan={13}></td>
                    </tr>
                  ))}
                </tfoot>
              </table>
            </div>
            </DndContext>
            <div aria-hidden="true" className="hidden movil-md:block movil-md:border-t movil-md:border-gray-200 dark:movil-md:border-gray-700 movil-md:px-3 movil-md:py-2 movil-md:text-xs movil-md:text-gray-500 dark:movil-md:text-gray-400">← desliza para ver más columnas →</div>
          </div>
      )}

      {
        total > 0 && (
          <div className="flex items-center justify-between bg-white dark:bg-gray-900 rounded-lg shadow px-4 py-3 text-sm movil:flex-wrap movil:gap-2">
            <div className="text-gray-600 dark:text-gray-400">
              <span className="text-xs text-gray-400 dark:text-gray-500">(total {total} pagos)</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => shiftMonth(-1)}
                className="px-3 py-1 border rounded text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 pointer-coarse:min-h-11"
              >
                Mes anterior
              </button>
              <button
                onClick={() => shiftMonth(1)}
                className="px-3 py-1 border rounded text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 pointer-coarse:min-h-11"
              >
                Mes siguiente
              </button>
            </div>
          </div>
        )
      }

      {
        filteredData.length === 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow p-12 text-center">
            <p className="text-gray-500 dark:text-gray-400 text-lg">No hay datos para el período seleccionado</p>
          </div>
        )
      }

      {
        bankModal.open && (
          <div className="fixed inset-0 z-[12000] grid place-items-center bg-black/40 p-4 hoja:p-0">
            <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg shadow-lg pointer-events-auto hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
              <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">Gestionar bancos</h3>
                <button
                  onClick={() => setBankModal({ open: false, billId: null, name: "", mode: 'add' })}
                  aria-label="Cerrar"
                  className="p-1 hover:bg-gray-100 rounded area-tactil"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="px-5 py-4 space-y-4 text-sm hoja:flex-1 hoja:overflow-y-auto">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs pointer-coarse:min-h-11">
                    <input
                      type="radio"
                      checked={bankModal.mode === 'add'}
                      onChange={() => setBankModal({ ...bankModal, mode: 'add' })}
                    /> Agregar banco
                  </label>
                  <label className="flex items-center gap-2 text-xs pointer-coarse:min-h-11">
                    <input
                      type="radio"
                      checked={bankModal.mode === 'manage'}
                      onChange={() => setBankModal({ ...bankModal, mode: 'manage' })}
                    /> Eliminar banco
                  </label>
                </div>
                {bankModal.mode === 'add' ? (
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Nombre del banco</label>
                    <input
                      type="text"
                      value={bankModal.name}
                      onChange={(e) => setBankModal({ ...bankModal, name: e.target.value.toUpperCase() })}
                      placeholder="Ej. AV VILLAS"
                      className="w-full px-2 py-2 border border-gray-300 rounded bg-white text-gray-900 uppercase pointer-coarse:h-11"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs text-gray-600 mb-2">Bancos existentes</label>
                    <div className="max-h-60 overflow-auto space-y-1 hoja:max-h-none">
                      {banks.map((b) => (
                        <div key={b.id} className="flex items-center justify-between px-2 py-1 rounded border border-gray-200">
                          <span className="text-xs">{b.name}</span>
                          <button
                            onClick={() => {
                              setConfirmState({
                                open: true,
                                title: "Eliminar banco",
                                message: (
                                  <div>
                                    Se eliminará el banco: <span className="font-medium">{b.name}</span>. Esta acción es permanente.
                                  </div>
                                ),
                                onConfirm: async () => {
                                  const res = await fetch(`/api/banks/${b.id}`, { method: 'DELETE' });
                                  if (res.ok) {
                                    setBanks((prev) => prev.filter(x => x.id !== b.id));
                                  }
                                  setConfirmState({ open: false });
                                }
                              });
                            }}
                            className="px-2 py-1 text-xs text-red-600 border border-red-200 rounded hover:bg-red-50 pointer-coarse:min-h-11"
                          >
                            Eliminar
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
                <button
                  onClick={() => setBankModal({ open: false, billId: null, name: "", mode: 'add' })}
                  className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 pointer-coarse:min-h-11"
                >
                  Cerrar
                </button>
                {bankModal.mode === 'add' && (
                  <button
                    onClick={async () => {
                      const name = bankModal.name.trim().toUpperCase();
                      if (!name || !bankModal.billId) return;
                      const res = await fetch(`/api/banks`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name })
                      });
                      if (res.ok) {
                        const created = await res.json();
                        setBanks((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
                        setEditValue(created.name);
                        setBankModal({ open: false, billId: null, name: "", mode: 'add' });
                      }
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 pointer-coarse:min-h-11"
                  >
                    Crear y asignar
                  </button>
                )}
              </div>
            </div>
          </div>
        )
      }


      {
        confirmState.open && (
          <div className="fixed inset-0 z-[12100] grid place-items-center bg-black/40 p-4 hoja:p-0">
            <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg shadow-lg pointer-events-auto hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
              <div className="px-5 py-4 border-b border-gray-200">
                <h3 className="text-sm font-semibold text-gray-900">{confirmState.title}</h3>
              </div>
              <div className="px-5 py-4 text-sm text-gray-700 hoja:flex-1 hoja:overflow-y-auto">
                {confirmState.message}
              </div>
              <div className="px-5 py-4 border-t border-gray-200 flex justify-end gap-2">
                <button
                  onClick={() => setConfirmState({ open: false })}
                  className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 cursor-pointer pointer-coarse:min-h-11"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => confirmState.onConfirm?.()}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer pointer-coarse:min-h-11"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        )
      }
      {bulkModal && (() => {
        const activeFields = (Object.keys(bulkFields) as BulkField[]).filter(f => bulkFields[f].enabled);
        const setField = (f: BulkField, patch: Partial<BulkFieldState>) =>
          setBulkFields(prev => ({ ...prev, [f]: { ...prev[f], ...patch } }));

        const fieldRow = (f: BulkField, control: React.ReactNode) => (
          <div key={f} className="flex items-center gap-3 py-2.5 border-b border-gray-100 dark:border-gray-800 last:border-0">
            <input
              type="checkbox"
              checked={bulkFields[f].enabled}
              onChange={(e) => setField(f, { enabled: e.target.checked })}
              className="h-4 w-4 cursor-pointer shrink-0 pointer-coarse:size-5"
              id={`bulk-${f}`}
            />
            <label htmlFor={`bulk-${f}`} className="text-sm font-medium text-gray-700 dark:text-gray-300 w-28 shrink-0 cursor-pointer pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center pointer-coarse:self-stretch">
              {BULK_FIELD_LABELS[f]}
            </label>
            <div className={`flex-1 ${bulkFields[f].enabled ? '' : 'opacity-40 pointer-events-none'}`}>
              {control}
            </div>
          </div>
        );

        const inputCls = "border border-gray-300 dark:border-gray-600 rounded px-2 py-1.5 text-sm w-full bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11";

        return (
          <div className="fixed inset-0 z-[12000] grid place-items-center bg-black/40 p-4 hoja:p-0">
            <div className="w-full max-w-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg max-h-[90vh] flex flex-col hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0">
              <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <PencilLine className="w-5 h-5 text-amber-500" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Edición masiva</h3>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    ({selectedForBulk.size} registro{selectedForBulk.size === 1 ? '' : 's'})
                  </span>
                </div>
                <button onClick={() => setBulkModal(false)} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer area-tactil">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-5 py-3 flex-1 overflow-auto">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                  Marca los campos que quieres sobrescribir. Los que dejes sin marcar no se tocan.
                </p>

                {fieldRow('banco_destino', (
                  <select
                    value={bulkFields.banco_destino.value}
                    onChange={(e) => setField('banco_destino', { value: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">(vacío)</option>
                    {banks.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
                  </select>
                ))}

                {fieldRow('inscrito_como', (
                  <select
                    value={bulkFields.inscrito_como.value}
                    onChange={(e) => setField('inscrito_como', { value: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">(vacío)</option>
                    <option value="PROVEEDOR">PROVEEDOR</option>
                    <option value="NOMINA">NOMINA</option>
                  </select>
                ))}

                {fieldRow('estado', (
                  <select
                    value={bulkFields.estado.value}
                    onChange={(e) => setField('estado', { value: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">(sin estado)</option>
                    <option value="montado">Montado</option>
                    <option value="confirmado">Confirmado</option>
                    <option value="novedad">Novedad</option>
                  </select>
                ))}

                {fieldRow('pasa_por_banco', (
                  <select
                    value={bulkFields.pasa_por_banco.value ? 'true' : 'false'}
                    onChange={(e) => setField('pasa_por_banco', { value: e.target.value === 'true' })}
                    className={inputCls}
                  >
                    <option value="true">SÍ</option>
                    <option value="false">NO</option>
                  </select>
                ))}

                {fieldRow('fecha_envio', (
                  <input
                    type="date"
                    value={bulkFields.fecha_envio.value}
                    onChange={(e) => setField('fecha_envio', { value: e.target.value })}
                    className={inputCls}
                  />
                ))}

                {fieldRow('unidad', (
                  <input
                    type="text"
                    value={bulkFields.unidad.value}
                    onChange={(e) => setField('unidad', { value: e.target.value })}
                    placeholder="Unidad..."
                    className={inputCls}
                  />
                ))}
              </div>

              <div className="px-5 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3 movil:flex-wrap">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {activeFields.length === 0
                    ? 'Ningún campo seleccionado'
                    : `Se sobrescribirá ${activeFields.map(f => BULK_FIELD_LABELS[f]).join(', ')} en ${selectedForBulk.size} registro${selectedForBulk.size === 1 ? '' : 's'}`}
                </span>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => setBulkModal(false)}
                    disabled={bulkSaving}
                    className="px-4 py-2 rounded text-sm border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer pointer-coarse:min-h-11"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={applyBulkEdit}
                    disabled={activeFields.length === 0 || bulkSaving}
                    className={`px-4 py-2 rounded text-sm text-white flex items-center gap-2 ${activeFields.length === 0 || bulkSaving ? 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed' : 'bg-amber-600 hover:bg-amber-700 cursor-pointer'} pointer-coarse:min-h-11`}
                  >
                    {bulkSaving && <RefreshCw className="w-4 h-4 animate-spin" />}
                    {bulkSaving ? 'Aplicando...' : 'Aplicar'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {trashModal && (
        <div className="fixed inset-0 z-[12000] grid place-items-center bg-black/40 p-4 hoja:p-0">
          <div className="w-full max-w-5xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg pointer-events-auto max-h-[90vh] flex flex-col hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Trash2 className="w-5 h-5 text-red-500" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Papelera</h3>
                <span className="text-xs text-gray-500 dark:text-gray-400">({trashTotal} registros eliminados)</span>
              </div>
              <button onClick={() => setTrashModal(false)} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer area-tactil">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-gray-200 dark:border-gray-700">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar en papelera..."
                  value={trashSearch}
                  onChange={(e) => {
                    setTrashSearch(e.target.value);
                    fetchTrash(1, e.target.value);
                  }}
                  className="border border-gray-300 dark:border-gray-600 rounded pl-10 pr-4 py-2 w-full bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11"
                />
              </div>
            </div>

            <div className="flex-1 overflow-auto">
              {trashLoading ? (
                <div className="flex items-center justify-center h-40">
                  <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
                </div>
              ) : trashData.length === 0 ? (
                <div className="flex items-center justify-center h-40 text-gray-400 dark:text-gray-500">
                  La papelera está vacía
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Prestador</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Doc. Soporte</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Unidad</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 dark:text-gray-400">Valor</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Banco</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Eliminado</th>
                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600 dark:text-gray-400">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trashData.map((item) => (
                      <tr key={item.control_id} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="px-3 py-2 text-gray-900 dark:text-gray-200">{item.prestador_servicio}</td>
                        <td className="px-3 py-2 text-gray-600 dark:text-gray-400">{item.documento_soporte}</td>
                        <td className="px-3 py-2 text-gray-600 dark:text-gray-400 max-w-[200px] truncate">{item.unidad}</td>
                        <td className="px-3 py-2 text-right text-gray-900 dark:text-gray-200">{formatCurrency(item.valor_cdc)}</td>
                        <td className="px-3 py-2 text-gray-600 dark:text-gray-400">{item.banco_destino}</td>
                        <td className="px-3 py-2 text-gray-500 dark:text-gray-400 text-xs">
                          {item.deleted_at ? new Date(item.deleted_at).toLocaleString('es-CO') : ''}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleTrashAction('restore', [item.control_id])}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700 cursor-pointer pointer-coarse:min-h-11"
                              title="Restaurar"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Restaurar
                            </button>
                            <button
                              onClick={() => {
                                setConfirmState({
                                  open: true,
                                  title: "Eliminar permanentemente",
                                  message: (
                                    <div>
                                      Se eliminará permanentemente el registro de <span className="font-medium">{item.prestador_servicio}</span>. Esta acción no se puede deshacer.
                                    </div>
                                  ),
                                  onConfirm: async () => {
                                    await handleTrashAction('permanent-delete', [item.control_id]);
                                    setConfirmState({ open: false });
                                  }
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700 cursor-pointer pointer-coarse:min-h-11"
                              title="Eliminar permanentemente"
                            >
                              <X className="w-3 h-3" />
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {trashTotalPages > 1 && (
              <div className="px-5 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  Página {trashPage} de {trashTotalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={trashPage <= 1}
                    onClick={() => fetchTrash(trashPage - 1, trashSearch)}
                    className={`px-3 py-1 text-xs border rounded ${trashPage <= 1 ? 'text-gray-300 border-gray-200 dark:text-gray-600 dark:border-gray-700' : 'text-gray-700 border-gray-300 hover:bg-gray-50 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-800 cursor-pointer'} pointer-coarse:min-h-11`}
                  >
                    Anterior
                  </button>
                  <button
                    disabled={trashPage >= trashTotalPages}
                    onClick={() => fetchTrash(trashPage + 1, trashSearch)}
                    className={`px-3 py-1 text-xs border rounded ${trashPage >= trashTotalPages ? 'text-gray-300 border-gray-200 dark:text-gray-600 dark:border-gray-700' : 'text-gray-700 border-gray-300 hover:bg-gray-50 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-800 cursor-pointer'} pointer-coarse:min-h-11`}
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <CorteModal
        open={corteModal.open}
        mode={corteModal.mode}
        cortes={cortes}
        selectedCorteId={selectedCorteId}
        setSelectedCorteId={setSelectedCorteId}
        newCorteName={newCorteName}
        setNewCorteName={setNewCorteName}
        onAssign={async (corteId) => {
          await assignCorteToSelected(corteId);
          setCorteModal({ open: false, mode: 'assign' });
          setSelectedCorteId("");
        }}
        onRemoveCorte={async () => {
          await assignCorteToSelected(null);
          setCorteModal({ open: false, mode: 'assign' });
        }}
        onCreateAndAssign={async (name) => {
          const created = await createCorte(name);
          if (created) {
            await assignCorteToSelected(created.id);
            setCorteModal({ open: false, mode: 'assign' });
            setNewCorteName("");
          }
        }}
        onCreate={async (name) => {
          await createCorte(name);
          setNewCorteName("");
        }}
        onDelete={(corteId) => handleDeleteCorte(corteId)}
        onClose={() => { setCorteModal({ open: false, mode: 'assign' }); setNewCorteName(""); setSelectedCorteId(""); }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div >
  );
}
