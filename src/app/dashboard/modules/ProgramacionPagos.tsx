"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  RefreshCw, Search, X, Plus, ChevronDown, ChevronUp, ChevronRight,
  GripVertical, Filter, Trash2, Pencil, RotateCcw, AlertTriangle, CheckCircle2, Info, Repeat,
} from "lucide-react";
import ProveedorAutocompletar, {
  type ProveedorSugerido,
  buscarProveedor,
  camposAutocompletados,
} from "@/components/programacion-pagos/ProveedorAutocompletar";
import PagosRecurrentesModal, { type BorradorRecurrente } from "@/components/programacion-pagos/PagosRecurrentesModal";
import { usePermissions } from "@/contexts/PermissionsContext";
import { usePresence } from "@/hooks/usePresence";
import { useProgPagosSync } from "@/hooks/useProgPagosSync";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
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

interface Payment {
  id: number;
  sectionId: number;
  sectionLabel: string;
  banco: string;
  identificacion: string;
  entidad_bancaria: string;
  tipo_cuenta: string;
  numero_cuenta: string;
  fechaPago: string;
  proveedor: string;
  observaciones: string;
  bancoDestino: string;
  valorFactura: number;
  subirDrive: string;
  docContable: string;
  retencion: number;
  valorFinal: number;
  aprobado: string;
  estado: string;
  groupId: number | null;
  groupName: string | null;
  groupColor: string | null;
  sortOrder: number;
  recurrenceId?: number | null;
}

const LINEA_FILA_MOVIL = "movil-md:bg-[linear-gradient(to_top,var(--border)_1px,transparent_1px)] dark:movil-md:bg-[linear-gradient(to_top,var(--color-gray-700)_1px,transparent_1px)]";
const LINEA_GRUPO_MOVIL = "movil-md:bg-[linear-gradient(to_bottom,var(--color-gray-400)_4px,transparent_4px)] dark:movil-md:bg-[linear-gradient(to_bottom,var(--color-gray-500)_4px,transparent_4px)]";
const SOMBRA_FIJA_MOVIL = "movil-md:shadow-[6px_0_6px_-6px_rgb(0_0_0/0.25)] dark:movil-md:shadow-[6px_0_6px_-6px_rgb(0_0_0/0.7)]";
const CABECERA_FIJA_MOVIL = `movil-md:z-[12] movil-md:bg-gray-100 dark:movil-md:bg-gray-800 ${LINEA_FILA_MOVIL}`;
const ETIQUETA_SOLO_TACTIL = "hidden pointer-coarse:absolute pointer-coarse:inset-0 pointer-coarse:block";

function fondoFijoMovil(estado: string | null | undefined, nueva: boolean): string {
  if (nueva) return "movil-md:bg-yellow-50 dark:movil-md:bg-[color-mix(in_srgb,var(--color-yellow-900)_30%,var(--color-gray-900))]";
  if (estado === "novedad") return "movil-md:bg-orange-100 dark:movil-md:bg-[color-mix(in_srgb,var(--color-orange-900)_40%,var(--color-gray-900))]";
  if (estado === "confirmado") return "movil-md:bg-green-100 dark:movil-md:bg-[color-mix(in_srgb,var(--color-green-800)_40%,var(--color-gray-900))]";
  if (estado === "montado") return "movil-md:bg-blue-50 dark:movil-md:bg-[color-mix(in_srgb,var(--color-blue-900)_30%,var(--color-gray-900))]";
  return "movil-md:bg-white dark:movil-md:bg-gray-900";
}

interface Section {
  id: number;
  dateLabel: string;
  sortOrder?: number;
}

function DroppableSectionHeader({
  id,
  sortableId,
  children,
}: {
  id: string;
  sortableId?: string;
  children: (handle: { attributes: Record<string, any>; listeners: Record<string, any> | undefined }) => React.ReactNode;
}) {
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id });
  const sortable = useSortable({ id: sortableId ?? `__noop-${id}`, disabled: !sortableId });
  const setRef = (el: HTMLElement | null) => {
    setDropRef(el);
    sortable.setNodeRef(el);
  };
  const style: React.CSSProperties = {
    outline: isOver ? "3px solid #6366f1" : undefined,
    background: isOver ? "rgba(99, 102, 241, 0.15)" : undefined,
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
    opacity: sortable.isDragging ? 0.5 : 1,
  };
  return (
    <tbody ref={setRef} style={style} className="movil-md:relative movil-md:has-aria-pressed:z-20">
      {children({ attributes: sortable.attributes, listeners: sortable.listeners })}
    </tbody>
  );
}

const sectionAwareCollision: CollisionDetection = (args) => {
  const activeId = String(args.active?.id ?? "");
  if (activeId.startsWith("section-sort-")) {
    const pointer = pointerWithin(args);
    const sectionHit = pointer.find((c) => String(c.id).startsWith("section-sort-") && String(c.id) !== activeId);
    if (sectionHit) return [sectionHit];
    const closest = closestCenter(args).find((c) => String(c.id).startsWith("section-sort-") && String(c.id) !== activeId);
    return closest ? [closest] : [];
  }
  const pointer = pointerWithin(args);
  const sectionHit = pointer.find((c) => String(c.id).startsWith("section-drop-"));
  if (sectionHit) return [sectionHit];
  return closestCenter(args);
};

function SortableTableBody({
  id,
  children,
}: {
  id: string;
  children: (dragHandleProps: {
    attributes: Record<string, any>;
    listeners: Record<string, any> | undefined;
  }) => React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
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

interface Toast {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}

let toastIdCounter = 0;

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

export default function ProgramacionPagos() {
  const { userEmail } = usePermissions();
  const { setActiveCell, getCellEditor, otherUsers } = usePresence('programacion-pagos', userEmail);

  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismissToast = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  const showToast = useCallback((type: Toast["type"], message: string) => {
    const id = ++toastIdCounter;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), type === "error" ? 6000 : 3000);
  }, []);

  const saveQueueRef = useRef<Map<number, Promise<void>>>(new Map());
  const enqueueSave = useCallback((rowId: number, saveFn: () => Promise<void>): Promise<void> => {
    const queue = saveQueueRef.current;
    const prev = queue.get(rowId) || Promise.resolve();
    const next = prev.then(saveFn, saveFn);
    queue.set(rowId, next);
    next.finally(() => {
      if (queue.get(rowId) === next) queue.delete(rowId);
    });
    return next;
  }, []);

  const [data, setData] = useState<Payment[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [groupingMode, setGroupingMode] = useState(false);
  const [selectedForGroup, setSelectedForGroup] = useState<Set<number>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useEstadoSesion<Set<number>>("programacion:gruposPlegados", () => new Set());
  const [collapsedSections, setCollapsedSections] = useEstadoSesion<Set<string>>("programacion:seccionesPlegadas", () => new Set());

  const [sectionFilter, setSectionFilter] = useEstadoSesion<string>("programacion:seccion", "all");
  const [searchTerm, setSearchTerm] = useEstadoSesion("programacion:busqueda", "");

  const [sortConfig, setSortConfig] = useEstadoSesion<{ key: string; direction: "asc" | "desc" } | null>("programacion:orden", null);
  const [columnFilters, setColumnFilters] = useEstadoSesion<Record<string, string[]>>("programacion:filtrosColumna", {});
  const [activeFilterColumn, setActiveFilterColumn] = useState<string | null>(null);
  const [filterSearchTerm, setFilterSearchTerm] = useState("");

  const [editingCell, setEditingCell] = useState<{ rowId: number; field: string } | null>(null);
  const [editValue, setEditValue] = useState<any>(null);

  const [banks, setBanks] = useState<Array<{ id: number; name: string }>>([]);
  const [bankModal, setBankModal] = useState<{
    open: boolean;
    paymentId: number | null;
    name: string;
    mode: "add" | "manage";
  }>({ open: false, paymentId: null, name: "", mode: "add" });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title?: string;
    message?: React.ReactNode;
    onConfirm?: () => void;
  }>({ open: false });

  const [newRowId, setNewRowId] = useState<number | null>(null);

  const [newSectionDate, setNewSectionDate] = useState("");
  const [editingSectionId, setEditingSectionId] = useState<number | null>(null);
  const [editingSectionDate, setEditingSectionDate] = useState("");

  const [showTrash, setShowTrash] = useEstadoSesion("programacion:papelera", false);
  const [trashData, setTrashData] = useState<Payment[]>([]);
  const [trashLoading, setTrashLoading] = useState(false);
  const [selectedTrash, setSelectedTrash] = useState<Set<number>>(new Set());

  const fetchTrash = useCallback(async () => {
    setTrashLoading(true);
    try {
      const res = await fetch("/api/payments/trash");
      if (!res.ok) throw new Error();
      const json = await res.json();
      setTrashData(json.data || []);
    } catch {
      showToast("error", "Error al cargar la papelera");
    }
    setTrashLoading(false);
  }, [showToast]);

  const restoreFromTrash = async (ids: number[]) => {
    try {
      const res = await fetch("/api/payments/trash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", ids }),
      });
      if (!res.ok) throw new Error();
      setTrashData((prev) => prev.filter((p) => !ids.includes(p.id)));
      setSelectedTrash(new Set());
      fetchData();
      showToast("success", `${ids.length} registro(s) restaurados`);
    } catch {
      showToast("error", "Error al restaurar registro(s)");
    }
  };

  const permanentDeleteFromTrash = async (ids: number[]) => {
    setConfirmState({
      open: true,
      title: "Eliminar permanentemente",
      message: `Se eliminarán ${ids.length} registro(s) de forma permanente. Esta acción no se puede deshacer.`,
      onConfirm: async () => {
        try {
          const res = await fetch("/api/payments/trash", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "permanentDelete", ids }),
          });
          if (!res.ok) throw new Error();
          setTrashData((prev) => prev.filter((p) => !ids.includes(p.id)));
          setSelectedTrash(new Set());
          showToast("success", `${ids.length} registro(s) eliminados permanentemente`);
        } catch {
          showToast("error", "Error al eliminar permanentemente");
        }
        setConfirmState({ open: false });
      },
    });
  };

  const formatSectionDate = (isoDate: string): string => {
    if (!isoDate) return "";
    const [y, m, d] = isoDate.split("-").map(Number);
    if (!y || !m || !d) return isoDate;
    const date = new Date(Date.UTC(y, m - 1, d));
    const dayName = date.toLocaleDateString("es-CO", { timeZone: "UTC", weekday: "long" });
    const day = date.toLocaleDateString("es-CO", { timeZone: "UTC", day: "numeric" });
    const month = date.toLocaleDateString("es-CO", { timeZone: "UTC", month: "long" });
    const year = date.toLocaleDateString("es-CO", { timeZone: "UTC", year: "numeric" });
    return `${dayName}, ${day} de ${month} del ${year}`;
  };

  const formatCurrency = (value: any): string => {
    const num = typeof value === "number" ? value : Number(String(value || "0").replace(/[^0-9.\-]/g, ""));
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
    }).format(num || 0);
  };

  const formatDate = (iso: string): string => {
    if (!iso) return "";
    if (iso.includes(" de ")) return iso;
    const [y, m, d] = iso.split("-").map(Number);
    if (!y || !m || !d) return iso;
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.toLocaleDateString("es-CO", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (sectionFilter !== "all") params.set("sectionId", sectionFilter);
      const res = await fetch(`/api/programacion-pagos?${params}`);
      if (!res.ok) throw new Error("Error al cargar datos");
      const json = await res.json();
      setData(json.data || []);
      setSections(json.sections || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [sectionFilter]);

  useEffect(() => {
    fetchData();
    fetch("/api/payments/trash").then(r => r.ok ? r.json() : null).then(j => { if (j?.data) setTrashData(j.data); }).catch(() => {});
  }, [fetchData]);

  const silentFetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (sectionFilter !== "all") params.set("sectionId", sectionFilter);
      const res = await fetch(`/api/programacion-pagos?${params}`);
      if (!res.ok) return;
      const json = await res.json();
      setData(json.data || []);
      setSections(json.sections || []);
    } catch {}
  }, [sectionFilter]);

  useProgPagosSync(silentFetchData);

  // Proveedores usados antes, para autocompletar con los datos de su último pago.
  const [proveedores, setProveedores] = useState<ProveedorSugerido[]>([]);
  const proveedoresCargadosEn = useRef(0);
  const fetchProveedores = useCallback(async (forzar = false) => {
    if (!forzar && Date.now() - proveedoresCargadosEn.current < 30_000) return;
    proveedoresCargadosEn.current = Date.now();
    try {
      const res = await fetch("/api/payments/proveedores", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json.data)) setProveedores(json.data);
    } catch {}
  }, []);
  useEffect(() => {
    fetchProveedores(true);
  }, [fetchProveedores]);

  const [recurrentesModal, setRecurrentesModal] = useState<{ open: boolean; borrador: Partial<BorradorRecurrente> | null }>({
    open: false,
    borrador: null,
  });
  const cerrarRecurrentes = useCallback(() => setRecurrentesModal({ open: false, borrador: null }), []);
  const [generandoSeccion, setGenerandoSeccion] = useState<number | null>(null);

  const agregarRecurrentesASeccion = async (sectionId: number) => {
    setGenerandoSeccion(sectionId);
    try {
      const res = await fetch(`/api/payment-sections/${sectionId}/recurrentes`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Error");
      if (json.creados > 0) {
        showToast("success", `${json.creados} pago(s) recurrente(s) agregado(s)`);
        await silentFetchData();
      } else {
        showToast("info", "No hay pagos recurrentes pendientes para esta sección");
      }
    } catch (e: any) {
      showToast("error", e.message || "No se pudieron agregar los pagos recurrentes");
    } finally {
      setGenerandoSeccion(null);
    }
  };

  useEffect(() => {
    const loadBanks = async () => {
      const res = await fetch("/api/banks", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d)) setBanks(d);
      }
    };
    loadBanks();
  }, []);

  const handleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev?.key === key) {
        if (prev.direction === "asc") return { key, direction: "desc" as const };
        return null;
      }
      return { key, direction: "asc" as const };
    });
  };

  const toggleColumnFilter = (column: string, value: string) => {
    setColumnFilters((prev) => {
      const current = prev[column] || [];
      const newValues = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [column]: newValues };
    });
  };

  useEffect(() => {
    if (!activeFilterColumn) return;
    const handler = () => setActiveFilterColumn(null);
    const timer = setTimeout(() => document.addEventListener("click", handler), 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", handler);
    };
  }, [activeFilterColumn]);

  const getInfoBancariaValue = (item: Payment): string => {
    const parts = [
      item.identificacion ? `Cc: ${item.identificacion}` : "",
      item.entidad_bancaria || "",
      item.tipo_cuenta && item.numero_cuenta ? `${item.tipo_cuenta} - ${item.numero_cuenta}` : "",
    ].filter(Boolean);
    return parts.join(" | ") || "";
  };

  const matchesSearch = (item: Payment, term: string): boolean => {
    const t = term.toLowerCase();
    return (
      (item.banco || "").toLowerCase().includes(t) ||
      (item.identificacion || "").toLowerCase().includes(t) ||
      (item.entidad_bancaria || "").toLowerCase().includes(t) ||
      (item.numero_cuenta || "").toLowerCase().includes(t) ||
      (item.fechaPago || "").toLowerCase().includes(t) ||
      (item.proveedor || "").toLowerCase().includes(t) ||
      (item.observaciones || "").toLowerCase().includes(t) ||
      (item.bancoDestino || "").toLowerCase().includes(t) ||
      (item.docContable || "").toLowerCase().includes(t) ||
      (item.subirDrive || "").toLowerCase().includes(t) ||
      (item.sectionLabel || "").toLowerCase().includes(t) ||
      String(item.valorFactura || "").includes(t) ||
      String(item.valorFinal || "").includes(t)
    );
  };

  const filteredData = searchTerm ? data.filter((item) => matchesSearch(item, searchTerm)) : data;

  const getDisplayValue = (item: Payment, column: string): string => {
    if (column === "bancoDestino") return getInfoBancariaValue(item);
    if (column === "subirDrive") return item.subirDrive ? "SÍ" : "NO";
    if (column === "aprobado") return item.aprobado === "OK" ? "SÍ" : "NO";
    if (column === "estado") return item.estado ? item.estado.charAt(0).toUpperCase() + item.estado.slice(1) : "(Sin estado)";
    if (column === "valorFactura") return String(item.valorFactura ?? "");
    if (column === "retencion") return String(item.retencion ?? "");
    if (column === "valorFinal") return String(item.valorFinal ?? "");
    return String((item as any)[column] ?? "");
  };

  const columnFilteredData = filteredData.filter((item) => {
    return Object.entries(columnFilters).every(([column, values]) => {
      if (values.length === 0) return true;
      return values.includes(getDisplayValue(item, column));
    });
  });

  // Con búsqueda o filtros de columna activos, las secciones sin coincidencias se ocultan.
  const hasActiveFilters =
    searchTerm.trim() !== "" || Object.values(columnFilters).some((v) => v.length > 0);

  const processedData = sortConfig
    ? [...columnFilteredData].sort((a, b) => {
        const { key, direction } = sortConfig;
        let aVal: any = (a as any)[key];
        let bVal: any = (b as any)[key];
        if (key === "subirDrive") {
          aVal = aVal ? 1 : 0;
          bVal = bVal ? 1 : 0;
        }
        if (key === "aprobado") {
          aVal = aVal === "OK" ? 1 : 0;
          bVal = bVal === "OK" ? 1 : 0;
        }
        if (typeof aVal === "number" && typeof bVal === "number") {
          return direction === "asc" ? aVal - bVal : bVal - aVal;
        }
        const aStr = String(aVal ?? "");
        const bStr = String(bVal ?? "");
        return direction === "asc" ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
      })
    : columnFilteredData;

  const getUniqueValues = (column: string): string[] => {
    const values = new Set<string>(filteredData.map((item) => getDisplayValue(item, column)));
    return [...values].sort();
  };

  const getFilterDisplayLabel = (column: string, value: string): string => {
    if (!value) return "(vacío)";
    return value;
  };

  const startEdit = (rowId: number, field: string, currentValue: any) => {
    setEditingCell({ rowId, field });
    setEditValue(currentValue);
    setActiveCell(String(rowId), field);
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue(null);
    setActiveCell(null, null);
  };

  const isEditingCellFn = (rowId: number, field: string) => {
    return editingCell?.rowId === rowId && editingCell?.field === field;
  };

  const saveInlineEdit = async (row: Payment, field: string, value: any) => {
    const updates: Record<string, any> = { [field]: value };

    if (field === "valorFactura") {
      updates.valorFinal = (Number(value) || 0) - (Number(row.retencion) || 0);
    } else if (field === "retencion") {
      updates.valorFinal = (Number(row.valorFactura) || 0) - (Number(value) || 0);
    }

    saveRowUpdates(row, updates, `"${field}" guardado`, `Error al guardar "${field}" — se revirtió el cambio`);
  };

  /** Guarda el proveedor y, si es uno conocido, llena los datos de su último pago. */
  const guardarProveedor = (row: Payment, texto: string, elegido?: ProveedorSugerido) => {
    const sugerencia = elegido ?? buscarProveedor(proveedores, texto || "");
    const proveedor = elegido ? elegido.proveedor : texto ?? "";
    if (!sugerencia) {
      saveInlineEdit(row, "proveedor", proveedor);
      return;
    }
    const extra = camposAutocompletados(row, sugerencia);
    const llenados = Object.keys(extra).length;
    saveRowUpdates(
      row,
      { proveedor, ...extra },
      llenados ? `Datos de "${sugerencia.proveedor}" autocompletados con su último pago` : `"proveedor" guardado`,
      "Error al guardar el proveedor — se revirtió el cambio"
    );
  };

  const saveRowUpdates = (row: Payment, updates: Record<string, any>, okMsg: string, errorMsg: string) => {
    const snapshot: Record<string, any> = {};
    for (const key of Object.keys(updates)) snapshot[key] = (row as any)[key];

    setData((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...updates } : item)));
    if (row.id === newRowId) setNewRowId(null);
    setEditingCell(null);
    setEditValue(null);
    setActiveCell(null, null);

    enqueueSave(row.id, async () => {
      const res = await fetch(`/api/payments/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        setData((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...snapshot } : item)));
        showToast("error", errorMsg);
        return;
      }
      showToast("success", okMsg);
      if ("proveedor" in updates) fetchProveedores(true);
    });
  };

  const toggleSelectForGroup = (id: number) => {
    setSelectedForGroup((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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

    const snapshots = new Map(data.filter((d) => ids.includes(d.id)).map((d) => [d.id, { groupId: d.groupId, groupName: d.groupName, groupColor: d.groupColor }]));

    if (groupId === null) {
      setData((prev) =>
        prev.map((item) =>
          selectedForGroup.has(item.id)
            ? { ...item, groupId: null, groupName: null, groupColor: null }
            : item
        )
      );
      setSelectedForGroup(new Set());

      const results = await Promise.allSettled(
        ids.map((id) =>
          fetch(`/api/payments/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ groupId: null }),
          }).then((r) => { if (!r.ok) throw new Error(); })
        )
      );

      const failedIds = ids.filter((_, i) => results[i].status === "rejected");
      if (failedIds.length > 0) {
        setData((prev) =>
          prev.map((item) => {
            const snap = snapshots.get(item.id);
            return snap && failedIds.includes(item.id) ? { ...item, ...snap } : item;
          })
        );
        showToast("error", `Error al desagrupar ${failedIds.length} registro(s) — se revirtieron`);
      } else {
        showToast("success", `${ids.length} registro(s) desagrupados`);
      }
      return;
    }

    const selectedPayments = data.filter((d) => ids.includes(d.id));
    const sectionId = selectedPayments[0]?.sectionId;

    if (!sectionId || selectedPayments.some((p) => p.sectionId !== sectionId)) {
      showToast("error", "Todos los registros deben pertenecer a la misma sección para agrupar");
      return;
    }

    setData((prev) =>
      prev.map((item) =>
        selectedForGroup.has(item.id)
          ? { ...item, groupId: -1, groupName: "Grupo", groupColor: null }
          : item
      )
    );
    setSelectedForGroup(new Set());

    try {
      const res = await fetch("/api/payment-groups/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentIds: ids,
          sectionId,
          name: `Grupo ${new Date().toLocaleString("es-CO", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`,
        }),
      });
      if (!res.ok) throw new Error();
      const result = await res.json();
      setData((prev) =>
        prev.map((item) =>
          ids.includes(item.id)
            ? { ...item, groupId: result.groupId, groupName: "Grupo", groupColor: null }
            : item
        )
      );
      showToast("success", `${ids.length} registro(s) agrupados`);
    } catch {
      setData((prev) =>
        prev.map((item) => {
          const snap = snapshots.get(item.id);
          return snap && ids.includes(item.id) ? { ...item, ...snap } : item;
        })
      );
      showToast("error", `Error al agrupar ${ids.length} registro(s) — se revirtieron`);
    }
  };

  const moveSelectedToSection = async (targetSectionId: number) => {
    const ids = Array.from(selectedForGroup);
    if (ids.length === 0) return;
    const sectionLabel = sections.find((s) => s.id === targetSectionId)?.dateLabel || "";

    const snapshots = new Map(data.filter((d) => ids.includes(d.id)).map((d) => [d.id, { sectionId: d.sectionId, sectionLabel: d.sectionLabel }]));

    setData((prev) =>
      prev.map((item) =>
        selectedForGroup.has(item.id)
          ? { ...item, sectionId: targetSectionId, sectionLabel }
          : item
      )
    );
    setSelectedForGroup(new Set());

    const results = await Promise.allSettled(
      ids.map((id) =>
        fetch(`/api/payments/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sectionId: targetSectionId }),
        }).then((r) => { if (!r.ok) throw new Error(); })
      )
    );

    const failedIds = ids.filter((_, i) => results[i].status === "rejected");
    if (failedIds.length > 0) {
      setData((prev) =>
        prev.map((item) => {
          const snap = snapshots.get(item.id);
          return snap && failedIds.includes(item.id) ? { ...item, ...snap } : item;
        })
      );
      showToast("error", `Error al mover ${failedIds.length} registro(s) — se revirtieron`);
    } else {
      showToast("success", `${ids.length} registro(s) movidos a "${sectionLabel}"`);
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  type DragEntry =
    | { type: "group"; groupId: number; items: Payment[] }
    | { type: "single"; item: Payment };

  const buildDragEntries = (items: Payment[]): DragEntry[] => {
    const entries: DragEntry[] = [];
    const groupsById = new Map<number, Payment[]>();
    const seenGroup = new Set<number>();

    items.forEach((p) => {
      const gid = p.groupId;
      if (gid) {
        if (!groupsById.has(gid)) groupsById.set(gid, []);
        groupsById.get(gid)!.push(p);
        if (!seenGroup.has(gid)) {
          seenGroup.add(gid);
          entries.push({ type: "group", groupId: gid, items: groupsById.get(gid)! });
        }
      } else {
        entries.push({ type: "single", item: p });
      }
    });
    return entries;
  };

  const getDragId = (entry: DragEntry): string => {
    return entry.type === "group" ? `group-${entry.groupId}` : `single-${entry.item.id}`;
  };

  const handleDragEnd = async (items: Payment[], event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeIdStr = String(active.id);
    const overId = String(over.id);

    if (activeIdStr.startsWith("section-sort-") && overId.startsWith("section-sort-")) {
      const activeSectionId = Number(activeIdStr.replace("section-sort-", ""));
      const overSectionId = Number(overId.replace("section-sort-", ""));
      const oldIndex = sections.findIndex((s) => s.id === activeSectionId);
      const newIndex = sections.findIndex((s) => s.id === overSectionId);
      if (oldIndex === -1 || newIndex === -1) return;
      const snapshot = sections;
      const reordered = arrayMove(sections, oldIndex, newIndex);
      setSections(reordered);
      try {
        const res = await fetch("/api/payment-sections/reorder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderedIds: reordered.map((s) => s.id) }),
        });
        if (!res.ok) throw new Error();
      } catch {
        setSections(snapshot);
        showToast("error", "Error al reordenar secciones — se revirtió");
      }
      return;
    }

    if (overId.startsWith("section-drop-")) {
      const newSectionId = Number(overId.replace("section-drop-", ""));
      const newSectionLabel = sections.find((s) => s.id === newSectionId)?.dateLabel || "";

      const activeId = String(active.id);
      const entries = buildDragEntries(items);
      const draggedEntry = entries.find((e) => getDragId(e) === activeId);
      if (!draggedEntry) return;

      const draggedItems = draggedEntry.type === "group" ? draggedEntry.items : [draggedEntry.item];
      const draggedIds = new Set(draggedItems.map((i) => i.id));

      const snapshots = new Map(draggedItems.map((i) => [i.id, { sectionId: i.sectionId, sectionLabel: i.sectionLabel }]));

      setData((prev) =>
        prev.map((item) =>
          draggedIds.has(item.id) ? { ...item, sectionId: newSectionId, sectionLabel: newSectionLabel } : item
        )
      );

      const results = await Promise.allSettled(
        draggedItems.map((item) =>
          fetch(`/api/payments/${item.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sectionId: newSectionId }),
          }).then((r) => { if (!r.ok) throw new Error(); })
        )
      );

      const failed = draggedItems.filter((_, i) => results[i].status === "rejected");
      if (failed.length > 0) {
        const failedIds = new Set(failed.map((f) => f.id));
        setData((prev) =>
          prev.map((item) => {
            const snap = snapshots.get(item.id);
            return snap && failedIds.has(item.id) ? { ...item, ...snap } : item;
          })
        );
        showToast("error", `Error al mover ${failed.length} registro(s) a sección — se revirtieron`);
      }
      return;
    }

    const activeId = String(active.id);
    const activeEntry = buildDragEntries(items).find((e) => getDragId(e) === activeId);
    const overEntry = buildDragEntries(items).find((e) => getDragId(e) === overId);
    if (activeEntry && overEntry) {
      const activeSectionId = activeEntry.type === "group" ? activeEntry.items[0]?.sectionId : activeEntry.item.sectionId;
      const overSectionId = overEntry.type === "group" ? overEntry.items[0]?.sectionId : overEntry.item.sectionId;
      if (activeSectionId !== overSectionId) {
        const newSectionLabel = sections.find((s) => s.id === overSectionId)?.dateLabel || "";
        const draggedItems = activeEntry.type === "group" ? activeEntry.items : [activeEntry.item];
        const draggedIds = new Set(draggedItems.map((i) => i.id));

        const snapshots = new Map(draggedItems.map((i) => [i.id, { sectionId: i.sectionId, sectionLabel: i.sectionLabel }]));

        setData((prev) =>
          prev.map((item) =>
            draggedIds.has(item.id) ? { ...item, sectionId: overSectionId, sectionLabel: newSectionLabel } : item
          )
        );

        const results = await Promise.allSettled(
          draggedItems.map((item) =>
            fetch(`/api/payments/${item.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sectionId: overSectionId }),
            }).then((r) => { if (!r.ok) throw new Error(); })
          )
        );

        const failed = draggedItems.filter((_, i) => results[i].status === "rejected");
        if (failed.length > 0) {
          const failedIds = new Set(failed.map((f) => f.id));
          setData((prev) =>
            prev.map((item) => {
              const snap = snapshots.get(item.id);
              return snap && failedIds.has(item.id) ? { ...item, ...snap } : item;
            })
          );
          showToast("error", `Error al mover ${failed.length} registro(s) — se revirtieron`);
        }
        return;
      }
    }

    const entries = buildDragEntries(items);
    const dragIds = entries.map(getDragId);
    const oldIndex = dragIds.indexOf(String(active.id));
    const newIndex = dragIds.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(entries, oldIndex, newIndex);
    const reorderUpdates: { id: number; sort_order: number }[] = [];
    const newItems: Payment[] = [];
    let sortIdx = 1;

    reordered.forEach((entry) => {
      if (entry.type === "group") {
        entry.items.forEach((item) => {
          newItems.push({ ...item, sortOrder: sortIdx });
          reorderUpdates.push({ id: item.id, sort_order: sortIdx });
          sortIdx++;
        });
      } else {
        newItems.push({ ...entry.item, sortOrder: sortIdx });
        reorderUpdates.push({ id: entry.item.id, sort_order: sortIdx });
        sortIdx++;
      }
    });

    const orderSnapshot = new Map(data.map((item) => [item.id, item.sortOrder]));

    const newItemsMap = new Map(newItems.map((item) => [item.id, item]));
    setData((prev) => {
      const updated = prev.map((item) => {
        const u = newItemsMap.get(item.id);
        return u ? { ...item, sortOrder: u.sortOrder } : item;
      });
      return updated.sort((a, b) => {
        const sa = a.sortOrder ?? 0;
        const sb = b.sortOrder ?? 0;
        if (sa !== sb) return sa - sb;
        return 0;
      });
    });

    if (reorderUpdates.length > 0) {
      try {
        const res = await fetch("/api/payments/reorder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ updates: reorderUpdates }),
        });
        if (!res.ok) throw new Error();
      } catch {
        setData((prev) => {
          const restored = prev.map((item) => ({
            ...item,
            sortOrder: orderSnapshot.get(item.id) ?? item.sortOrder,
          }));
          return restored.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        });
        showToast("error", "Error al reordenar — se revirtió el orden");
      }
    }
  };

  const createSection = async () => {
    if (!newSectionDate) return;
    const label = formatSectionDate(newSectionDate);
    try {
      const res = await fetch("/api/payment-sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateLabel: label }),
      });
      if (!res.ok) throw new Error("Error del servidor");
      const created = await res.json();
      setSections((prev) => [{ id: created.id, dateLabel: created.dateLabel }, ...prev]);
      setNewSectionDate("");
      if (created.recurrentesCreados > 0) {
        showToast("success", `Sección "${label}" creada con ${created.recurrentesCreados} pago(s) recurrente(s)`);
        await silentFetchData();
      } else {
        showToast("success", `Sección "${label}" creada`);
      }
      if (created.errorRecurrentes) showToast("error", "No se pudieron agregar los pagos recurrentes a la sección");
    } catch {
      showToast("error", "Error al crear la sección");
    }
  };

  const deleteSection = async (sectionId: number) => {
    const section = sections.find((s) => s.id === sectionId);
    const paymentsInSection = data.filter((p) => p.sectionId === sectionId);

    setConfirmState({
      open: true,
      title: "Eliminar sección",
      message: (
        <div className="space-y-2">
          <div>
            Se eliminará: <span className="font-medium">{section?.dateLabel || "(sin nombre)"}</span>
          </div>
          {paymentsInSection.length > 0 && (
            <div className="text-xs text-gray-500">
              {paymentsInSection.length} registro(s) quedarán en <span className="font-medium">Sin sección</span> hasta que los asignes.
            </div>
          )}
        </div>
      ),
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/payment-sections/${sectionId}`, { method: "DELETE" });
          if (!res.ok) throw new Error();
          setSections((prev) => prev.filter((s) => s.id !== sectionId));
          setData((prev) =>
            prev.map((p) =>
              p.sectionId === sectionId
                ? { ...p, sectionId: 0, sectionLabel: "" }
                : p
            )
          );
          showToast("success", `Sección "${section?.dateLabel}" eliminada`);
        } catch {
          showToast("error", "Error al eliminar la sección");
        }
        setConfirmState({ open: false });
      },
    });
  };

  const renameSection = async (sectionId: number, newDateValue: string) => {
    if (!newDateValue) return;
    const name = formatSectionDate(newDateValue);
    const oldName = sections.find((s) => s.id === sectionId)?.dateLabel || "";

    setSections((prev) => prev.map((s) => (s.id === sectionId ? { ...s, dateLabel: name } : s)));
    setData((prev) => prev.map((p) => (p.sectionId === sectionId ? { ...p, sectionLabel: name } : p)));
    setEditingSectionId(null);
    setEditingSectionDate("");

    try {
      const res = await fetch(`/api/payment-sections/${sectionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateLabel: name }),
      });
      if (!res.ok) throw new Error();
      showToast("success", `Sección renombrada a "${name}"`);
    } catch {
      setSections((prev) => prev.map((s) => (s.id === sectionId ? { ...s, dateLabel: oldName } : s)));
      setData((prev) => prev.map((p) => (p.sectionId === sectionId ? { ...p, sectionLabel: oldName } : p)));
      showToast("error", "Error al renombrar la sección — se revirtió");
    }
  };

  const createPaymentInSection = async (sectionId: number) => {
    const sectionLabel = sections.find((s) => s.id === sectionId)?.dateLabel || "";
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId,
          banco: "",
          fechaPago: new Date().toISOString().split("T")[0],
          proveedor: "",
          observaciones: "",
          bancoDestino: "",
          valorFactura: 0,
          docContable: "",
          retencion: 0,
          valorFinal: 0,
        }),
      });
      if (!res.ok) throw new Error("Error al crear registro");
      const created = await res.json();
      const newPayment: Payment = {
        id: created.id,
        sectionId,
        sectionLabel,
        banco: "",
        identificacion: "",
        entidad_bancaria: "",
        tipo_cuenta: "",
        numero_cuenta: "",
        fechaPago: new Date().toISOString().split("T")[0],
        proveedor: "",
        observaciones: "",
        bancoDestino: "",
        valorFactura: 0,
        subirDrive: "",
        docContable: "",
        retencion: 0,
        valorFinal: 0,
        aprobado: "",
        estado: "",
        groupId: null,
        groupName: null,
        groupColor: null,
        sortOrder: 0,
      };
      setData((prev) => [newPayment, ...prev]);
      setNewRowId(created.id);
      setTimeout(() => {
        setEditingCell({ rowId: created.id, field: "proveedor" });
        setEditValue("");
      }, 100);
    } catch {
      showToast("error", "Error al crear registro en la sección");
    }
  };

  const createPaymentInline = async () => {
    const sectionId = sectionFilter !== "all" ? Number(sectionFilter) : null;
    const sectionLabel = sectionId ? (sections.find((s) => s.id === sectionId)?.dateLabel || "") : "";
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId: sectionId || undefined,
          banco: "",
          fechaPago: new Date().toISOString().split("T")[0],
          proveedor: "",
          observaciones: "",
          bancoDestino: "",
          valorFactura: 0,
          docContable: "",
          retencion: 0,
          valorFinal: 0,
        }),
      });
      if (!res.ok) throw new Error("Error al crear registro");
      const created = await res.json();
      const newPayment: Payment = {
        id: created.id,
        sectionId: sectionId || 0,
        sectionLabel,
        banco: "",
        identificacion: "",
        entidad_bancaria: "",
        tipo_cuenta: "",
        numero_cuenta: "",
        fechaPago: new Date().toISOString().split("T")[0],
        proveedor: "",
        observaciones: "",
        bancoDestino: "",
        valorFactura: 0,
        subirDrive: "",
        docContable: "",
        retencion: 0,
        valorFinal: 0,
        aprobado: "",
        estado: "",
        groupId: null,
        groupName: null,
        groupColor: null,
        sortOrder: 0,
      };
      setData((prev) => [newPayment, ...prev]);
      setNewRowId(created.id);
      if (!sectionId && sectionFilter !== "all") {
        setSectionFilter("all");
      }
      setTimeout(() => {
        setEditingCell({ rowId: created.id, field: "proveedor" });
        setEditValue("");
      }, 100);
    } catch {
      showToast("error", "Error al crear registro");
    }
  };

  const deletePayment = (row: Payment) => {
    setConfirmState({
      open: true,
      title: "Mover a papelera",
      message: (
        <div className="space-y-1">
          <div>¿Mover a la papelera el registro de <span className="font-medium">{row.proveedor || "(sin proveedor)"}</span>?</div>
          <div className="text-xs text-gray-400">Podrás restaurarlo desde la papelera.</div>
        </div>
      ),
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/payments/${row.id}`, { method: "DELETE" });
          if (!res.ok) throw new Error();
          const { deletedAt } = await res.json();
          setData((prev) => prev.filter((x) => x.id !== row.id));
          setTrashData((prev) => [{ ...row, deletedAt } as any, ...prev]);
          showToast("success", `Registro de "${row.proveedor || "sin proveedor"}" movido a papelera`);
        } catch {
          showToast("error", "Error al eliminar el registro");
        }
        setConfirmState({ open: false });
      },
    });
  };

  const totalsByBankBySection = useMemo(() => {
    const result: Record<number, Record<string, number>> = {};
    processedData.forEach((item) => {
      const banco = item.banco || "SIN BANCO";
      if (!result[item.sectionId]) result[item.sectionId] = {};
      result[item.sectionId][banco] = (result[item.sectionId][banco] || 0) + (Number(item.valorFinal) || 0);
    });
    return result;
  }, [processedData]);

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

  const renderSortFilterHeader = (
    column: string,
    label: string,
    options?: { filterable?: boolean; align?: "left" | "right" | "center" }
  ) => {
    const { filterable = false, align = "left" } = options || {};
    const isSorted = sortConfig?.key === column;
    const filterValues = columnFilters[column] || [];
    const isFiltered = filterValues.length > 0;
    const alignClass = align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
    const justifyClass = align === "right" ? "justify-end" : align === "center" ? "justify-center" : "";
    const fijaMovil = column === "proveedor" ? `movil-md:sticky movil-md:left-18 ${CABECERA_FIJA_MOVIL} ${SOMBRA_FIJA_MOVIL}` : "";

    return (
      <th key={column} className={`px-3 py-3 font-semibold text-gray-700 dark:text-gray-300 ${alignClass} pointer-coarse:py-3.5 ${fijaMovil}`}>
        <div className={`flex items-center gap-1 ${justifyClass} pointer-coarse:gap-4`}>
          <button
            onClick={() => handleSort(column)}
            className="flex items-center gap-1 hover:text-blue-600 cursor-pointer select-none area-tactil"
          >
            <span className="text-xs">{label}</span>
            {isSorted ? (
              sortConfig!.direction === "asc" ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )
            ) : (
              <ChevronDown className="w-3 h-3 opacity-20" />
            )}
          </button>
          {filterable && (
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => {
                  setActiveFilterColumn((prev) => (prev === column ? null : column));
                  setFilterSearchTerm("");
                }}
                aria-label={`Filtrar ${label}`}
                className={`p-0.5 rounded hover:bg-gray-200 dark:hover:bg-gray-600 cursor-pointer ${isFiltered ? "text-blue-600" : "text-gray-400"} area-tactil`}
              >
                <Filter className="w-3 h-3" />
              </button>
              {activeFilterColumn === column &&
                (() => {
                  const allValues = getUniqueValues(column);
                  const visibleValues = filterSearchTerm
                    ? allValues.filter((v) =>
                        getFilterDisplayLabel(column, v).toLowerCase().includes(filterSearchTerm.toLowerCase())
                      )
                    : allValues;
                  return (
                    <div className="absolute top-full left-0 z-[100] mt-1 bg-white dark:bg-gray-800 border dark:border-gray-600 rounded-lg shadow-lg p-2 min-w-[200px] movil-md:fixed movil-md:inset-x-2 movil-md:top-20 movil-md:mx-auto movil-md:mt-0 movil-md:max-w-sm movil-md:max-h-[calc(100dvh-6rem)] movil-md:overflow-y-auto">
                      <div className="flex justify-between items-center mb-2 pb-1 border-b dark:border-gray-600">
                        <span className="text-xs font-medium text-gray-600 dark:text-gray-300">Filtrar</span>
                        {isFiltered && (
                          <button
                            onClick={() => setColumnFilters((prev) => ({ ...prev, [column]: [] }))}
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
                        {visibleValues.map((val) => (
                          <div
                            key={val}
                            onClick={() => toggleColumnFilter(column, val)}
                            className="flex items-center gap-2 px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 text-xs cursor-pointer rounded select-none pointer-coarse:min-h-11"
                          >
                            <input
                              type="checkbox"
                              checked={filterValues.includes(val)}
                              readOnly
                              className="h-3 w-3 pointer-events-none"
                            />
                            <span className="truncate">{getFilterDisplayLabel(column, val)}</span>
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

  const extraCols = groupingMode ? 1 : 0;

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
          <div className="flex gap-3 items-center">
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="border border-gray-300 dark:border-gray-600 rounded px-3 py-2 bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11"
            >
              <option value="all">Todas las secciones</option>
              {sections.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.dateLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 items-center flex-wrap">
            <div className="relative movil-md:w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="border border-gray-300 dark:border-gray-600 rounded pl-10 pr-8 py-2 w-64 bg-white dark:bg-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-blue-300 focus:border-blue-400 movil-md:w-full pointer-coarse:h-11 pointer-coarse:pr-11"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer area-tactil"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              onClick={() => fetchData()}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 cursor-pointer pointer-coarse:min-h-11"
            >
              <RefreshCw className="w-4 h-4" />
              Actualizar
            </button>

            <button
              onClick={() => {
                setGroupingMode((v) => !v);
                setSelectedForGroup(new Set());
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${groupingMode ? "bg-blue-700 text-white hover:bg-blue-800" : "bg-gray-800 text-white hover:bg-gray-700"} pointer-coarse:min-h-11`}
            >
              {groupingMode ? "Salir de agrupar" : "Agrupar"}
            </button>

            {groupingMode && (
              <>
                <button
                  disabled={selectedForGroup.size === 0}
                  onClick={() => applyGroupIdToSelected(-1)}
                  className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${selectedForGroup.size === 0 ? "bg-gray-200 text-gray-400" : "bg-green-600 text-white hover:bg-green-700"} pointer-coarse:min-h-11`}
                >
                  Crear grupo
                </button>
                <button
                  disabled={selectedForGroup.size === 0}
                  onClick={() => applyGroupIdToSelected(null)}
                  className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${selectedForGroup.size === 0 ? "bg-gray-200 text-gray-400" : "bg-red-600 text-white hover:bg-red-700"} pointer-coarse:min-h-11`}
                >
                  Desagrupar
                </button>
                <select
                  disabled={selectedForGroup.size === 0}
                  value=""
                  onChange={(e) => {
                    if (e.target.value) moveSelectedToSection(Number(e.target.value));
                  }}
                  className={`px-4 py-2 rounded cursor-pointer ${selectedForGroup.size === 0 ? "bg-gray-200 text-gray-400" : "bg-indigo-600 text-white hover:bg-indigo-700"} pointer-coarse:h-11`}
                >
                  <option value="">Mover a sección...</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>{s.dateLabel}</option>
                  ))}
                </select>
              </>
            )}

            <button
              onClick={createPaymentInline}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 cursor-pointer pointer-coarse:min-h-11"
            >
              <Plus className="w-4 h-4" />
              Agregar registro
            </button>

            <button
              onClick={() => {
                fetchProveedores();
                setRecurrentesModal({ open: true, borrador: null });
              }}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 cursor-pointer pointer-coarse:min-h-11"
            >
              <Repeat className="w-4 h-4" />
              Recurrentes
            </button>

            <button
              onClick={() => {
                setShowTrash((v) => !v);
                if (!showTrash) fetchTrash();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded cursor-pointer ${showTrash ? "bg-red-600 text-white hover:bg-red-700" : "bg-gray-800 text-white hover:bg-gray-700"} pointer-coarse:min-h-11`}
            >
              <Trash2 className="w-4 h-4" />
              Papelera
              {trashData.length > 0 && !showTrash && (
                <span className="bg-red-500 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none">
                  {trashData.length}
                </span>
              )}
            </button>

            <div className="flex gap-1 items-center movil:flex-wrap">
              <input
                type="date"
                value={newSectionDate}
                onChange={(e) => setNewSectionDate(e.target.value)}
                className="border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 dark:text-gray-200 pointer-coarse:h-11"
                onKeyDown={(e) => e.key === "Enter" && createSection()}
              />
              {newSectionDate && (
                <span className="text-xs text-gray-500 dark:text-gray-400 italic">
                  {formatSectionDate(newSectionDate)}
                </span>
              )}
              <button
                onClick={createSection}
                aria-label="Crear sección"
                disabled={!newSectionDate}
                className={`flex items-center gap-1 px-3 py-2 rounded text-sm cursor-pointer ${newSectionDate ? "bg-green-600 text-white hover:bg-green-700" : "bg-gray-200 text-gray-400"} pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:justify-center`}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>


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

      {(Object.entries(columnFilters).some(([, v]) => v.length > 0) || sortConfig) && (
        <div className="bg-blue-50 dark:bg-blue-900/30 rounded-lg px-4 py-2 flex flex-wrap gap-2 items-center pointer-coarse:gap-y-6">
          <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">Filtros activos:</span>
          {sortConfig && (
            <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded text-xs movil-md:max-w-full movil-md:wrap-anywhere">
              Orden: {sortConfig.key} {sortConfig.direction === "asc" ? "↑" : "↓"}
              <button onClick={() => setSortConfig(null)} className="hover:text-blue-900 cursor-pointer area-tactil">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {Object.entries(columnFilters)
            .filter(([, v]) => v.length > 0)
            .map(([col, values]) => (
              <span
                key={col}
                className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded text-xs movil-md:max-w-full movil-md:wrap-anywhere"
              >
                {col}: {values.map((v) => getFilterDisplayLabel(col, v)).join(", ")}
                <button
                  onClick={() => setColumnFilters((prev) => ({ ...prev, [col]: [] }))}
                  className="hover:text-blue-900 cursor-pointer area-tactil"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          <button
            onClick={() => {
              setSortConfig(null);
              setColumnFilters({});
            }}
            className="text-xs text-red-500 hover:text-red-700 ml-2 cursor-pointer area-tactil"
          >
            Limpiar todo
          </button>
        </div>
      )}

      {showTrash && (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow overflow-hidden border-2 border-red-200 dark:border-red-800">
          <div className="px-4 py-3 bg-red-50 dark:bg-red-900/30 border-b border-red-200 dark:border-red-800 flex items-center justify-between movil-md:flex-wrap movil-md:gap-2">
            <div className="flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" />
              <span className="text-sm font-bold text-red-800 dark:text-red-300">
                Papelera ({trashData.length} registros)
              </span>
            </div>
            <div className="flex items-center gap-2 movil-md:flex-wrap">
              {selectedTrash.size > 0 && (
                <>
                  <button
                    onClick={() => restoreFromTrash(Array.from(selectedTrash))}
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded text-xs hover:bg-green-700 cursor-pointer pointer-coarse:min-h-11"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restaurar ({selectedTrash.size})
                  </button>
                  <button
                    onClick={() => permanentDeleteFromTrash(Array.from(selectedTrash))}
                    className="flex items-center gap-1 px-3 py-1.5 bg-red-700 text-white rounded text-xs hover:bg-red-800 cursor-pointer pointer-coarse:min-h-11"
                  >
                    <X className="w-3 h-3" />
                    Eliminar permanente ({selectedTrash.size})
                  </button>
                </>
              )}
              {trashData.length > 0 && (
                <button
                  onClick={() =>
                    setSelectedTrash((prev) =>
                      prev.size === trashData.length
                        ? new Set()
                        : new Set(trashData.map((p) => p.id))
                    )
                  }
                  className="px-3 py-1.5 border border-gray-300 dark:border-gray-600 rounded text-xs hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer pointer-coarse:min-h-11"
                >
                  {selectedTrash.size === trashData.length ? "Deseleccionar todo" : "Seleccionar todo"}
                </button>
              )}
              <button
                onClick={() => setShowTrash(false)}
                aria-label="Cerrar papelera"
                className="p-1 hover:bg-red-100 dark:hover:bg-red-900/40 rounded cursor-pointer area-tactil"
              >
                <X className="w-4 h-4 text-red-600" />
              </button>
            </div>
          </div>
          {trashLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="w-5 h-5 animate-spin text-red-400" />
            </div>
          ) : trashData.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">La papelera está vacía</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-red-50 dark:bg-red-900/20 border-b dark:border-gray-700">
                  <tr>
                    <th className="px-3 py-2 w-8"></th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Proveedor</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Banco</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Observaciones</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 dark:text-gray-400">Valor Final</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Sección</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 dark:text-gray-400">Eliminado</th>
                    <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600 dark:text-gray-400">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {trashData.map((row) => (
                    <tr
                      key={row.id}
                      className={`border-b dark:border-gray-700 hover:bg-red-50/50 dark:hover:bg-red-900/10 transition-colors ${selectedTrash.has(row.id) ? "bg-red-50 dark:bg-red-900/20" : ""}`}
                    >
                      <td className="px-3 py-2 pointer-coarse:relative">
                        <input
                          id={"pp-papelera-" + row.id}
                          type="checkbox"
                          checked={selectedTrash.has(row.id)}
                          onChange={() =>
                            setSelectedTrash((prev) => {
                              const next = new Set(prev);
                              if (next.has(row.id)) next.delete(row.id);
                              else next.add(row.id);
                              return next;
                            })
                          }
                          className="h-4 w-4 pointer-coarse:size-5"
                        />
                        <label htmlFor={"pp-papelera-" + row.id} aria-hidden="true" className={ETIQUETA_SOLO_TACTIL} />
                      </td>
                      <td className="px-3 py-2 font-medium dark:text-gray-200">{row.proveedor || "—"}</td>
                      <td className="px-3 py-2 dark:text-gray-300">{row.banco || "—"}</td>
                      <td className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400 max-w-[200px] truncate">{row.observaciones || "—"}</td>
                      <td className="px-3 py-2 text-right font-semibold text-blue-700 dark:text-blue-300">{formatCurrency((row as any).valorFinal)}</td>
                      <td className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">{(row as any).sectionLabel || "Sin sección"}</td>
                      <td className="px-3 py-2 text-xs text-gray-400">
                        {(row as any).deletedAt
                          ? new Date((row as any).deletedAt).toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Bogota" })
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => restoreFromTrash([row.id])}
                            className="px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:inline-flex pointer-coarse:items-center pointer-coarse:justify-center movil-md:inline-flex movil-md:items-center movil-md:gap-1"
                            title="Restaurar"
                            aria-label="Restaurar"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span className="hidden movil-md:inline">Restaurar</span>
                          </button>
                          <button
                            onClick={() => permanentDeleteFromTrash([row.id])}
                            className="px-2 py-1 bg-red-700 text-white rounded text-xs hover:bg-red-800 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:inline-flex pointer-coarse:items-center pointer-coarse:justify-center movil-md:inline-flex movil-md:items-center movil-md:gap-1"
                            title="Eliminar permanente"
                            aria-label="Eliminar permanente"
                          >
                            <X className="w-3 h-3" />
                            <span className="hidden movil-md:inline">Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {(processedData.length > 0 || (sections.length > 0 && !hasActiveFilters)) && (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow overflow-hidden">
          <DndContext
            sensors={sensors}
            collisionDetection={sectionAwareCollision}
            onDragEnd={(event) => handleDragEnd(processedData, event)}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-100 dark:bg-gray-800 border-b dark:border-gray-700">
                  <tr>
                    <th className={`px-1 py-3 w-8 movil-md:sticky movil-md:left-0 movil-md:w-18 ${CABECERA_FIJA_MOVIL}`}></th>
                    {groupingMode && (
                      <th className="px-3 py-3 text-center font-semibold text-gray-700 dark:text-gray-300 text-xs">
                        Sel
                      </th>
                    )}
                    {renderSortFilterHeader("banco", "Banco", { filterable: true })}
                    {renderSortFilterHeader("fechaPago", "Fecha", { filterable: true })}
                    {renderSortFilterHeader("proveedor", "Proveedor", { filterable: true })}
                    {renderSortFilterHeader("observaciones", "Observaciones", { filterable: true })}
                    {renderSortFilterHeader("bancoDestino", "Banco Destino", { filterable: true })}
                    {renderSortFilterHeader("valorFactura", "Valor Factura", {
                      filterable: true,
                      align: "right",
                    })}
                    {renderSortFilterHeader("subirDrive", "Subido Drive", {
                      filterable: true,
                      align: "center",
                    })}
                    {renderSortFilterHeader("docContable", "Doc. Contable", { filterable: true })}
                    {renderSortFilterHeader("retencion", "Retención", {
                      filterable: true,
                      align: "right",
                    })}
                    {renderSortFilterHeader("valorFinal", "Valor Final", {
                      filterable: true,
                      align: "right",
                    })}
                    {renderSortFilterHeader("aprobado", "Aprobado AP", {
                      filterable: true,
                      align: "center",
                    })}
                    {renderSortFilterHeader("estado", "Estado", {
                      filterable: true,
                      align: "center",
                    })}
                    <th className="px-3 py-3 text-center font-semibold text-gray-700 dark:text-gray-300 text-xs">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <SortableContext
                  items={[
                    ...sections.map((s) => `section-sort-${s.id}`),
                    ...buildDragEntries(processedData).map(getDragId),
                  ]}
                  strategy={verticalListSortingStrategy}
                >
                  {(() => {
                    const columnsCount = 14 + extraCols;
                    const entries = buildDragEntries(processedData);

                    const renderPaymentRow = (
                      row: Payment,
                      key: string,
                      dragHandleProps?: {
                        attributes: Record<string, any>;
                        listeners: Record<string, any> | undefined;
                      }
                    ) => {
                      const isNewRow = row.id === newRowId;
                      const celdaFijaMovil = `movil-md:z-[11] ${fondoFijoMovil(row.estado, isNewRow)} ${LINEA_FILA_MOVIL}`;
                      let rowClass =
                        "border-b dark:border-gray-700 dark:text-gray-200 transition-colors";
                      if (isNewRow) {
                        rowClass +=
                          " bg-yellow-50 hover:bg-yellow-100 dark:bg-yellow-900/30 dark:hover:bg-yellow-900/40 ring-2 ring-yellow-400";
                      } else if (row.estado === "novedad") {
                        rowClass += " bg-orange-100 hover:bg-orange-200 dark:bg-orange-900/40 dark:hover:bg-orange-900/50";
                      } else if (row.estado === "confirmado") {
                        rowClass += " bg-green-100 hover:bg-green-200 dark:bg-green-800/40 dark:hover:bg-green-800/50";
                      } else if (row.estado === "montado") {
                        rowClass += " bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/40";
                      } else {
                        rowClass += " hover:bg-gray-50 dark:hover:bg-gray-800";
                      }

                      return (
                        <tr key={key} className={rowClass}>
                          <td className={`px-1 py-2 w-8 movil-md:sticky movil-md:left-0 ${celdaFijaMovil} pointer-coarse:py-0`}>
                            <div className="flex flex-col items-center gap-0.5">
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
                              {!row.sectionId && sections.length > 0 && (
                                <select
                                  value=""
                                  onChange={async (e) => {
                                    const newSecId = Number(e.target.value);
                                    if (!newSecId) return;
                                    const newSecLabel = sections.find((s) => s.id === newSecId)?.dateLabel || "";
                                    const oldSecId = row.sectionId;
                                    const oldSecLabel = row.sectionLabel;
                                    setData((prev) =>
                                      prev.map((item) =>
                                        item.id === row.id
                                          ? { ...item, sectionId: newSecId, sectionLabel: newSecLabel }
                                          : item
                                      )
                                    );
                                    try {
                                      const res = await fetch(`/api/payments/${row.id}`, {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ sectionId: newSecId }),
                                      });
                                      if (!res.ok) throw new Error();
                                      showToast("success", `Asignado a "${newSecLabel}"`);
                                    } catch {
                                      setData((prev) =>
                                        prev.map((item) =>
                                          item.id === row.id
                                            ? { ...item, sectionId: oldSecId, sectionLabel: oldSecLabel }
                                            : item
                                        )
                                      );
                                      showToast("error", "Error al asignar sección — se revirtió");
                                    }
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="w-16 text-[9px] border border-amber-300 rounded px-0.5 py-0 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 cursor-pointer pointer-coarse:h-11"
                                  title="Asignar a sección"
                                  aria-label="Asignar a sección"
                                >
                                  <option value="">Asignar...</option>
                                  {sections.map((s) => (
                                    <option key={s.id} value={s.id}>{s.dateLabel}</option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </td>

                          {groupingMode && (
                            <td className="px-3 py-2 text-center pointer-coarse:relative">
                              <input
                                id={"pp-grupo-" + key}
                                type="checkbox"
                                checked={selectedForGroup.has(row.id)}
                                onChange={() => toggleSelectForGroup(row.id)}
                                className="h-4 w-4 pointer-coarse:size-5"
                              />
                              <label htmlFor={"pp-grupo-" + key} aria-hidden="true" className={ETIQUETA_SOLO_TACTIL} />
                            </td>
                          )}

                          <td className="px-3 py-2" style={cellPresenceStyle(String(row.id), "banco")}>
                            <PresenceBadge rowId={String(row.id)} field="banco" />
                            {isEditingCellFn(row.id, "banco") ? (
                              <div className="flex gap-1">
                                <select
                                  value={editValue || ""}
                                  onChange={(e) => {
                                    if (e.target.value === "__manage__") {
                                      setBankModal({
                                        open: true,
                                        paymentId: row.id,
                                        name: "",
                                        mode: "add",
                                      });
                                    } else {
                                      setEditValue(e.target.value);
                                    }
                                  }}
                                  onBlur={() => saveInlineEdit(row, "banco", editValue)}
                                  autoFocus
                                  className="border rounded px-2 py-1 text-sm bg-white dark:bg-gray-800 pointer-coarse:h-11"
                                >
                                  <option value="">Selecciona banco</option>
                                  {banks.map((b) => (
                                    <option key={b.id} value={b.name}>
                                      {b.name}
                                    </option>
                                  ))}
                                  <option value="__manage__">+ Gestionar bancos…</option>
                                </select>
                                <button
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() => startEdit(row.id, "banco", row.banco)}
                                className="font-medium cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded area-tactil"
                              >
                                {row.banco || "—"}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-xs" style={cellPresenceStyle(String(row.id), "fechaPago")}>
                            <PresenceBadge rowId={String(row.id)} field="fechaPago" />
                            {isEditingCellFn(row.id, "fechaPago") ? (
                              <div className="flex gap-1">
                                <input
                                  type="date"
                                  value={editValue || ""}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={() => saveInlineEdit(row, "fechaPago", editValue)}
                                  onKeyDown={(e) =>
                                    e.key === "Enter" && saveInlineEdit(row, "fechaPago", editValue)
                                  }
                                  autoFocus
                                  className="border rounded px-2 py-1 text-xs w-36 pointer-coarse:h-11"
                                />
                                <button
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() => startEdit(row.id, "fechaPago", row.fechaPago)}
                                className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                              >
                                {formatDate(row.fechaPago) || "—"}
                              </span>
                            )}
                          </td>

                          <td className={`px-3 py-2 movil-md:sticky! movil-md:left-18 ${celdaFijaMovil} ${SOMBRA_FIJA_MOVIL}`} style={cellPresenceStyle(String(row.id), "proveedor")}>
                            <PresenceBadge rowId={String(row.id)} field="proveedor" />
                            {isEditingCellFn(row.id, "proveedor") ? (
                              <div className="flex gap-1">
                                <ProveedorAutocompletar
                                  value={editValue || ""}
                                  onChange={setEditValue}
                                  onSelect={(s) => guardarProveedor(row, s.proveedor, s)}
                                  onCommit={() => guardarProveedor(row, editValue || "")}
                                  onCancel={cancelEdit}
                                  proveedores={proveedores}
                                  formatCurrency={formatCurrency}
                                  autoFocus
                                  className="border rounded px-2 py-1 text-sm w-full min-w-[150px] pointer-coarse:h-11"
                                />
                                <button
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() => {
                                  fetchProveedores();
                                  startEdit(row.id, "proveedor", row.proveedor);
                                }}
                                className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded inline-flex items-center gap-1 area-tactil"
                              >
                                {row.recurrenceId ? (
                                  <span title="Generado por un pago recurrente" role="img" aria-label="Generado por un pago recurrente" className="text-indigo-500 movil-md:inline-flex movil-md:items-center movil-md:gap-0.5">
                                    <Repeat className="w-3 h-3" />
                                    <span className="hidden movil-md:inline movil-md:text-[10px]">Recurrente</span>
                                  </span>
                                ) : null}
                                {row.proveedor || "—"}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2" style={cellPresenceStyle(String(row.id), "observaciones")}>
                            <PresenceBadge rowId={String(row.id)} field="observaciones" />
                            {isEditingCellFn(row.id, "observaciones") ? (
                              <div className="flex gap-1">
                                <input
                                  type="text"
                                  value={editValue || ""}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={() =>
                                    saveInlineEdit(row, "observaciones", editValue)
                                  }
                                  onKeyDown={(e) =>
                                    e.key === "Enter" &&
                                    saveInlineEdit(row, "observaciones", editValue)
                                  }
                                  autoFocus
                                  placeholder="Observaciones..."
                                  className="border rounded px-2 py-1 text-xs w-full min-w-[150px] pointer-coarse:h-11"
                                />
                                <button
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() =>
                                  startEdit(row.id, "observaciones", row.observaciones)
                                }
                                className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded block min-h-[20px] min-w-[100px] area-tactil"
                              >
                                {row.observaciones || (
                                  <span className="text-gray-300 italic text-xs">
                                    Sin observaciones
                                  </span>
                                )}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-xs text-gray-600" style={cellPresenceStyle(String(row.id), "bancoDestino")}>
                            <PresenceBadge rowId={String(row.id)} field="bancoDestino" />
                            {isEditingCellFn(row.id, "bancoDestino") ? (
                              <div className="flex flex-col gap-1 min-w-[180px]">
                                <input
                                  type="text"
                                  value={editValue?.identificacion ?? ""}
                                  onChange={(e) => setEditValue((prev: any) => ({ ...prev, identificacion: e.target.value }))}
                                  placeholder="Identificación"
                                  className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                                  autoFocus
                                />
                                <input
                                  type="text"
                                  value={editValue?.entidad_bancaria ?? ""}
                                  onChange={(e) => setEditValue((prev: any) => ({ ...prev, entidad_bancaria: e.target.value }))}
                                  placeholder="Entidad bancaria"
                                  className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                                />
                                <select
                                  value={editValue?.tipo_cuenta ?? ""}
                                  onChange={(e) => setEditValue((prev: any) => ({ ...prev, tipo_cuenta: e.target.value }))}
                                  className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                                >
                                  <option value="">Tipo cuenta...</option>
                                  <option value="Ahorros">Ahorros</option>
                                  <option value="Corriente">Corriente</option>
                                </select>
                                <input
                                  type="text"
                                  value={editValue?.numero_cuenta ?? ""}
                                  onChange={(e) => setEditValue((prev: any) => ({ ...prev, numero_cuenta: e.target.value }))}
                                  placeholder="Número de cuenta"
                                  className="border rounded px-2 py-1 text-xs w-full pointer-coarse:h-11"
                                />
                                <div className="flex gap-1 justify-end pointer-coarse:gap-2">
                                  <button
                                    onClick={() => {
                                      const vals = editValue || {};
                                      const updates: Record<string, any> = {
                                        identificacion: vals.identificacion ?? "",
                                        entidad_bancaria: vals.entidad_bancaria ?? "",
                                        tipo_cuenta: vals.tipo_cuenta ?? "",
                                        numero_cuenta: vals.numero_cuenta ?? "",
                                      };
                                      const parts = [
                                        updates.identificacion ? `Cc: ${updates.identificacion}` : "",
                                        updates.entidad_bancaria || "",
                                        updates.tipo_cuenta && updates.numero_cuenta ? `${updates.tipo_cuenta} - ${updates.numero_cuenta}` : "",
                                      ].filter(Boolean);
                                      updates.bancoDestino = parts.join(" | ");

                                      const snapshot: Record<string, any> = {};
                                      for (const key of Object.keys(updates)) snapshot[key] = (row as any)[key];

                                      setData((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...updates } : item)));
                                      setEditingCell(null);
                                      setEditValue(null);
                                      setActiveCell(null, null);

                                      enqueueSave(row.id, async () => {
                                        const res = await fetch(`/api/payments/${row.id}`, {
                                          method: "PATCH",
                                          headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify(updates),
                                        });
                                        if (!res.ok) {
                                          setData((prev) => prev.map((item) => (item.id === row.id ? { ...item, ...snapshot } : item)));
                                          showToast("error", "Error al guardar info bancaria — se revirtió el cambio");
                                          return;
                                        }
                                        showToast("success", "Info bancaria guardada");
                                      });
                                    }}
                                    className="px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
                                  >
                                    Guardar
                                  </button>
                                  <button onClick={cancelEdit} className="px-2 py-1 border rounded text-xs hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3">
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div
                                onClick={() => startEdit(row.id, "bancoDestino", {
                                  identificacion: row.identificacion || "",
                                  entidad_bancaria: row.entidad_bancaria || "",
                                  tipo_cuenta: row.tipo_cuenta || "",
                                  numero_cuenta: row.numero_cuenta || "",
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

                          <td className="px-3 py-2 text-right font-semibold" style={cellPresenceStyle(String(row.id), "valorFactura")}>
                            <PresenceBadge rowId={String(row.id)} field="valorFactura" />
                            {isEditingCellFn(row.id, "valorFactura") ? (
                              <div className="flex gap-1 justify-end">
                                <input
                                  type="text"
                                  value={formatCurrency(editValue ?? 0)}
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/[^0-9]/g, "");
                                    setEditValue(Number(raw) || 0);
                                  }}
                                  onBlur={() =>
                                    saveInlineEdit(row, "valorFactura", editValue)
                                  }
                                  onKeyDown={(e) =>
                                    e.key === "Enter" &&
                                    saveInlineEdit(row, "valorFactura", editValue)
                                  }
                                  autoFocus
                                  className="border rounded px-2 py-1 w-32 text-right text-sm pointer-coarse:h-11"
                                />
                                <button
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() =>
                                  startEdit(row.id, "valorFactura", row.valorFactura)
                                }
                                className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded border border-transparent hover:border-gray-200 inline-block min-w-[100px] area-tactil"
                              >
                                {formatCurrency(row.valorFactura)}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-center" style={cellPresenceStyle(String(row.id), "subirDrive")}>
                            <span
                              onClick={() =>
                                saveInlineEdit(row, "subirDrive", row.subirDrive ? "" : "SÍ")
                              }
                              className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                                row.subirDrive
                                  ? "bg-green-100 text-green-800 hover:bg-green-200"
                                  : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                              } area-tactil`}
                            >
                              {row.subirDrive ? "SÍ" : "NO"}
                            </span>
                          </td>

                          <td className="px-3 py-2 text-xs font-mono" style={cellPresenceStyle(String(row.id), "docContable")}>
                            <PresenceBadge rowId={String(row.id)} field="docContable" />
                            {isEditingCellFn(row.id, "docContable") ? (
                              <div className="flex gap-1">
                                <input
                                  type="text"
                                  value={editValue || ""}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={() =>
                                    saveInlineEdit(row, "docContable", editValue)
                                  }
                                  onKeyDown={(e) =>
                                    e.key === "Enter" &&
                                    saveInlineEdit(row, "docContable", editValue)
                                  }
                                  autoFocus
                                  className="border rounded px-2 py-1 w-28 text-xs pointer-coarse:h-11"
                                  placeholder="DP####"
                                />
                                <button
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() =>
                                  startEdit(row.id, "docContable", row.docContable)
                                }
                                className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                              >
                                {row.docContable || "—"}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-right" style={cellPresenceStyle(String(row.id), "retencion")}>
                            <PresenceBadge rowId={String(row.id)} field="retencion" />
                            {isEditingCellFn(row.id, "retencion") ? (
                              <div className="flex gap-1 justify-end">
                                <input
                                  type="text"
                                  value={formatCurrency(editValue ?? 0)}
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/[^0-9]/g, "");
                                    setEditValue(Number(raw) || 0);
                                  }}
                                  onBlur={() =>
                                    saveInlineEdit(row, "retencion", editValue)
                                  }
                                  onKeyDown={(e) =>
                                    e.key === "Enter" &&
                                    saveInlineEdit(row, "retencion", editValue)
                                  }
                                  autoFocus
                                  className="border rounded px-2 py-1 w-32 text-right text-sm pointer-coarse:h-11"
                                />
                                <button
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() =>
                                  startEdit(row.id, "retencion", row.retencion)
                                }
                                className="text-red-600 cursor-pointer hover:bg-red-50 dark:hover:bg-red-900/20 px-2 py-1 rounded border border-transparent hover:border-gray-200 area-tactil"
                              >
                                {formatCurrency(row.retencion)}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-right font-bold text-blue-700 dark:text-blue-300" style={cellPresenceStyle(String(row.id), "valorFinal")}>
                            <PresenceBadge rowId={String(row.id)} field="valorFinal" />
                            {isEditingCellFn(row.id, "valorFinal") ? (
                              <div className="flex gap-1 justify-end">
                                <input
                                  type="text"
                                  value={formatCurrency(editValue ?? 0)}
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/[^0-9]/g, "");
                                    setEditValue(Number(raw) || 0);
                                  }}
                                  onBlur={() =>
                                    saveInlineEdit(row, "valorFinal", editValue)
                                  }
                                  onKeyDown={(e) =>
                                    e.key === "Enter" &&
                                    saveInlineEdit(row, "valorFinal", editValue)
                                  }
                                  autoFocus
                                  className="border rounded px-2 py-1 w-32 text-right text-sm pointer-coarse:h-11"
                                />
                                <button
                                  onClick={cancelEdit}
                                  aria-label="Cancelar edición"
                                  className="text-gray-400 hover:text-gray-600 area-tactil pointer-coarse:px-3.5"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span
                                onClick={() =>
                                  startEdit(row.id, "valorFinal", row.valorFinal)
                                }
                                className="cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded border border-transparent hover:border-gray-200 inline-block min-w-[100px] area-tactil"
                              >
                                {formatCurrency(row.valorFinal)}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-center" style={cellPresenceStyle(String(row.id), "aprobado")}>
                            <span
                              onClick={() =>
                                saveInlineEdit(
                                  row,
                                  "aprobado",
                                  row.aprobado === "OK" ? "PENDIENTE" : "OK"
                                )
                              }
                              className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                                row.aprobado === "OK"
                                  ? "bg-green-100 text-green-800 hover:bg-green-200"
                                  : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                              } area-tactil`}
                            >
                              {row.aprobado === "OK" ? "SÍ" : "NO"}
                            </span>
                          </td>

                          <td className="px-3 py-2 text-center" style={cellPresenceStyle(String(row.id), "estado")}>
                            <PresenceBadge rowId={String(row.id)} field="estado" />
                            {isEditingCellFn(row.id, "estado") ? (
                              <div className="flex gap-1 justify-center">
                                <select
                                  value={editValue || ""}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  onBlur={() => saveInlineEdit(row, "estado", editValue)}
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
                                onClick={() => startEdit(row.id, "estado", row.estado)}
                                className={`cursor-pointer px-2 py-1 rounded text-xs font-bold border border-transparent hover:brightness-95 ${
                                  row.estado === "confirmado"
                                    ? "bg-green-100 text-green-800"
                                    : row.estado === "novedad"
                                      ? "bg-orange-100 text-orange-800"
                                      : "bg-blue-100 text-blue-800"
                                } area-tactil`}
                              >
                                {row.estado.toUpperCase()}
                              </span>
                            ) : (
                              <span
                                onClick={() => startEdit(row.id, "estado", "")}
                                className="cursor-pointer text-gray-400 text-xs hover:text-gray-600 area-tactil"
                              >
                                —
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() =>
                                  setRecurrentesModal({
                                    open: true,
                                    borrador: {
                                      proveedor: row.proveedor || "",
                                      banco: row.banco || "",
                                      identificacion: row.identificacion || "",
                                      entidad_bancaria: row.entidad_bancaria || "",
                                      tipo_cuenta: row.tipo_cuenta || "",
                                      numero_cuenta: row.numero_cuenta || "",
                                      bancoDestino: row.bancoDestino || "",
                                      observaciones: row.observaciones || "",
                                      valorFactura: Number(row.valorFactura) || 0,
                                      retencion: Number(row.retencion) || 0,
                                    },
                                  })
                                }
                                className="p-1 text-indigo-600 rounded hover:bg-indigo-50 dark:hover:bg-indigo-900/30 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:flex pointer-coarse:flex-col pointer-coarse:items-center pointer-coarse:justify-center movil-md:flex movil-md:flex-col movil-md:items-center movil-md:gap-0.5"
                                title="Hacer recurrente"
                                aria-label="Hacer recurrente"
                              >
                                <Repeat className="w-4 h-4" />
                                <span className="hidden movil-md:block movil-md:text-[10px] movil-md:leading-none">Hacer recurrente</span>
                              </button>
                              <button
                                onClick={() => deletePayment(row)}
                                className="px-2 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700 cursor-pointer area-tactil"
                              >
                                Eliminar
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    };

                    const sectionGroupsMap = new Map<number, typeof entries>();
                    entries.forEach((entry) => {
                      const secId =
                        entry.type === "group"
                          ? entry.items[0]?.sectionId || 0
                          : entry.item.sectionId || 0;
                      if (!sectionGroupsMap.has(secId)) sectionGroupsMap.set(secId, []);
                      sectionGroupsMap.get(secId)!.push(entry);
                    });

                    if (!hasActiveFilters) {
                      sections.forEach((s) => {
                        if (!sectionGroupsMap.has(s.id)) sectionGroupsMap.set(s.id, []);
                      });
                    }

                    const orderedSectionIds: number[] = [];
                    if (sectionGroupsMap.has(0)) orderedSectionIds.push(0);
                    sections.forEach((s) => {
                      if (sectionGroupsMap.has(s.id)) orderedSectionIds.push(s.id);
                    });
                    sectionGroupsMap.forEach((_, secId) => {
                      if (!orderedSectionIds.includes(secId)) orderedSectionIds.push(secId);
                    });

                    return orderedSectionIds.flatMap(
                      (sectionId) => {
                        const sectionEntries = sectionGroupsMap.get(sectionId) || [];
                        const sectionObj = sections.find((s) => s.id === sectionId);
                        const sectionLabel = sectionObj?.dateLabel || "";
                        const nodes: React.ReactNode[] = [];

                        const droppableSectionId = sectionObj
                          ? `section-drop-${sectionObj.id}`
                          : "section-drop-none";
                        const sectionKey = sectionObj ? String(sectionObj.id) : "__sin_seccion__";
                        const isSectionCollapsed = collapsedSections.has(sectionKey);

                        const isUnassigned = !sectionObj;
                        const headerBgClass = isUnassigned
                          ? "bg-amber-100 dark:bg-amber-900/40 border-t-4 border-amber-400 dark:border-amber-600 cursor-pointer hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors"
                          : "bg-indigo-100 dark:bg-indigo-900/40 border-t-4 border-indigo-400 dark:border-indigo-600 cursor-pointer hover:bg-indigo-200 dark:hover:bg-indigo-900/60 transition-colors";
                        const headerTextClass = isUnassigned
                          ? "text-amber-800 dark:text-amber-300"
                          : "text-indigo-800 dark:text-indigo-300";
                        const headerCountClass = isUnassigned
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-indigo-600 dark:text-indigo-400";
                        const entryCount = sectionEntries.reduce(
                          (sum, e) => sum + (e.type === "group" ? e.items.length : 1),
                          0
                        );

                        nodes.push(
                          <DroppableSectionHeader
                            id={droppableSectionId}
                            sortableId={sectionObj ? `section-sort-${sectionObj.id}` : undefined}
                            key={`sec-hdr-${sectionObj?.id || "sin-seccion"}`}
                          >
                            {({ attributes, listeners }) => (
                            <tr
                              className={headerBgClass}
                              onClick={() =>
                                setCollapsedSections((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(sectionKey)) next.delete(sectionKey);
                                  else next.add(sectionKey);
                                  return next;
                                })
                              }
                            >
                              <td colSpan={columnsCount} className="px-4 py-3 pointer-coarse:py-1">
                                <div className="flex items-center justify-between movil-md:sticky movil-md:left-4 movil-md:w-[calc(100vw-4.5rem)] movil-md:flex-wrap movil-md:gap-y-1">
                                  <div className="flex items-center gap-2 movil-md:min-w-0 movil-md:flex-wrap">
                                    {sectionObj && (
                                      <div
                                        {...attributes}
                                        {...listeners}
                                        onClick={(e) => e.stopPropagation()}
                                        className={`cursor-grab active:cursor-grabbing p-1 rounded hover:bg-white/40 dark:hover:bg-black/20 ${headerTextClass} pointer-coarse:touch-none pointer-coarse:p-3.5`}
                                        title="Arrastrar para reordenar sección"
                                        aria-label="Arrastrar para reordenar sección"
                                      >
                                        <GripVertical className="w-4 h-4" />
                                      </div>
                                    )}
                                    {isSectionCollapsed ? (
                                      <ChevronRight className={`w-4 h-4 ${headerTextClass}`} />
                                    ) : (
                                      <ChevronDown className={`w-4 h-4 ${headerTextClass}`} />
                                    )}
                                    {sectionObj && editingSectionId === sectionObj.id ? (
                                      <div className="flex gap-1 items-center" onClick={(e) => e.stopPropagation()}>
                                        <input
                                          type="date"
                                          value={editingSectionDate}
                                          onChange={(e) => {
                                            setEditingSectionDate(e.target.value);
                                            if (e.target.value) renameSection(sectionObj.id, e.target.value);
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === "Escape") setEditingSectionId(null);
                                          }}
                                          autoFocus
                                          className="border border-indigo-400 rounded px-2 py-1 text-sm bg-white dark:bg-gray-800 dark:text-gray-200 focus:ring-2 focus:ring-indigo-300 pointer-coarse:h-11"
                                        />
                                        <button
                                          onClick={() => setEditingSectionId(null)}
                                          aria-label="Cerrar renombrar"
                                          className="text-gray-400 hover:text-gray-600 cursor-pointer area-tactil pointer-coarse:px-3.5"
                                        >
                                          <X className="w-4 h-4" />
                                        </button>
                                      </div>
                                    ) : (
                                      <span className={`text-sm font-bold uppercase ${headerTextClass}`}>
                                        {isUnassigned ? "Sin sección" : sectionLabel}
                                      </span>
                                    )}
                                    <span className={`text-xs font-normal opacity-70 ${headerCountClass}`}>
                                      ({entryCount} registros)
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    {sectionObj && (
                                      <>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            createPaymentInSection(sectionObj.id);
                                          }}
                                          className="text-green-600 hover:text-green-700 p-1 rounded hover:bg-green-100 dark:hover:bg-green-900/30 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:flex pointer-coarse:flex-col pointer-coarse:items-center pointer-coarse:justify-center movil-md:flex movil-md:flex-col movil-md:items-center movil-md:gap-0.5"
                                          title="Agregar registro a esta sección"
                                          aria-label="Agregar registro a esta sección"
                                        >
                                          <Plus className="w-4 h-4" />
                                          <span className="hidden movil-md:block movil-md:text-[10px] movil-md:leading-none">Agregar</span>
                                        </button>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            agregarRecurrentesASeccion(sectionObj.id);
                                          }}
                                          disabled={generandoSeccion === sectionObj.id}
                                          className="text-indigo-600 hover:text-indigo-700 p-1 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/30 cursor-pointer disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:flex pointer-coarse:flex-col pointer-coarse:items-center pointer-coarse:justify-center movil-md:flex movil-md:flex-col movil-md:items-center movil-md:gap-0.5"
                                          title="Agregar los pagos recurrentes que vencen en esta sección"
                                          aria-label="Agregar los pagos recurrentes que vencen en esta sección"
                                        >
                                          <Repeat className={`w-4 h-4 ${generandoSeccion === sectionObj.id ? "animate-spin" : ""}`} />
                                          <span className="hidden movil-md:block movil-md:text-[10px] movil-md:leading-none">Recurrentes</span>
                                        </button>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setEditingSectionId(sectionObj.id);
                                            setEditingSectionDate("");
                                          }}
                                          className="text-indigo-500 hover:text-indigo-700 p-1 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/30 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:flex pointer-coarse:flex-col pointer-coarse:items-center pointer-coarse:justify-center movil-md:flex movil-md:flex-col movil-md:items-center movil-md:gap-0.5"
                                          title="Renombrar sección"
                                          aria-label="Renombrar sección"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                          <span className="hidden movil-md:block movil-md:text-[10px] movil-md:leading-none">Renombrar</span>
                                        </button>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            deleteSection(sectionObj.id);
                                          }}
                                          className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:flex pointer-coarse:flex-col pointer-coarse:items-center pointer-coarse:justify-center movil-md:flex movil-md:flex-col movil-md:items-center movil-md:gap-0.5"
                                          title="Eliminar sección"
                                          aria-label="Eliminar sección"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                          <span className="hidden movil-md:block movil-md:text-[10px] movil-md:leading-none">Eliminar</span>
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                            )}
                          </DroppableSectionHeader>
                        );

                        if (isSectionCollapsed) return nodes;

                        sectionEntries.forEach((entry) => {
                          const dragId = getDragId(entry);

                          if (entry.type === "group") {
                            const groupTotal = entry.items.reduce(
                              (sum, p) => sum + (Number(p.valorFinal) || 0),
                              0
                            );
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
                                      <td
                                        colSpan={columnsCount - 1}
                                        className="px-3 py-2 text-xs font-semibold text-gray-900 dark:text-gray-100"
                                      >
                                        <div className="flex items-center justify-between gap-3 movil-md:sticky movil-md:left-21 movil-md:w-[calc(100vw-8rem)]">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              toggleGroupCollapse(entry.groupId)
                                            }
                                            className="inline-flex items-center gap-2 hover:opacity-80 cursor-pointer area-tactil"
                                          >
                                            {isCollapsed ? (
                                              <ChevronRight className="h-4 w-4" />
                                            ) : (
                                              <ChevronDown className="h-4 w-4" />
                                            )}
                                            <span>AGRUPADO</span>
                                          </button>
                                          <span className="text-gray-700 dark:text-gray-200">
                                            Total: {formatCurrency(groupTotal)}
                                          </span>
                                        </div>
                                      </td>
                                    </tr>
                                    {!isCollapsed &&
                                      entry.items.map((p, j) =>
                                        renderPaymentRow(
                                          p,
                                          `g-${entry.groupId}-${j}-${p.id}`
                                        )
                                      )}
                                    <tr className="bg-gray-50 dark:bg-gray-800 border-t border-gray-300 dark:border-gray-600">
                                      <td colSpan={columnsCount} className="px-3 py-2">
                                        <div className="flex items-center justify-end gap-3 text-sm font-bold movil-md:sticky movil-md:left-3 movil-md:w-[calc(100vw-4.5rem)]">
                                          <span className="text-gray-800 dark:text-gray-100">
                                            TOTAL AGRUPADO
                                          </span>
                                          <span className="text-blue-700 dark:text-blue-300">
                                            {formatCurrency(groupTotal)}
                                          </span>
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
                                {({ attributes, listeners }) =>
                                  renderPaymentRow(entry.item, `s-${entry.item.id}`, {
                                    attributes,
                                    listeners,
                                  })
                                }
                              </SortableTableBody>
                            );
                          }
                        });

                        if (sectionId && totalsByBankBySection[sectionId]) {
                          const sectionTotals = totalsByBankBySection[sectionId];
                          nodes.push(
                            <tbody key={`sec-totals-${sectionId}`}>
                              {Object.entries(sectionTotals).map(([banco, total], idx) => (
                                <tr key={idx} className="bg-gray-50 dark:bg-gray-800 border-t border-gray-300 dark:border-gray-600">
                                  <td
                                    colSpan={7 + extraCols}
                                    className="px-3 py-2 text-right text-xs font-bold text-gray-700 dark:text-gray-300"
                                  >
                                    TOTAL {banco.toUpperCase()}
                                  </td>
                                  <td className="px-3 py-2 text-right text-sm font-bold text-blue-700 dark:text-blue-400">
                                    {formatCurrency(total)}
                                  </td>
                                  <td colSpan={6}></td>
                                </tr>
                              ))}
                            </tbody>
                          );
                        }

                        return nodes;
                      }
                    );
                  })()}
                </SortableContext>

              </table>
            </div>
          </DndContext>
          <div aria-hidden="true" className="hidden movil-md:block movil-md:border-t movil-md:border-gray-200 dark:movil-md:border-gray-700 movil-md:px-3 movil-md:py-2 movil-md:text-xs movil-md:text-gray-500 dark:movil-md:text-gray-400">← desliza para ver más columnas →</div>
        </div>
      )}

      {processedData.length === 0 && hasActiveFilters && data.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow p-12 text-center space-y-3">
          <p className="text-gray-500 dark:text-gray-400 text-lg">
            Sin coincidencias
          </p>
          <p className="text-gray-400 dark:text-gray-500 text-sm">
            Ningún registro coincide con la búsqueda o los filtros activos
          </p>
        </div>
      )}

      {processedData.length === 0 && sections.length === 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow p-12 text-center space-y-3">
          <p className="text-gray-500 dark:text-gray-400 text-lg">
            No hay datos disponibles
          </p>
          <p className="text-gray-400 dark:text-gray-500 text-sm">
            Crea una sección o agrega un registro para comenzar
          </p>
        </div>
      )}

      {data.length > 0 && (
        <div className="flex items-center justify-between bg-white dark:bg-gray-900 rounded-lg shadow px-4 py-3 text-sm">
          <div className="text-gray-600 dark:text-gray-400">
            <span className="text-xs text-gray-400 dark:text-gray-500">
              (total {processedData.length} registros en {new Set(processedData.map((p) => p.sectionId)).size} secciones)
            </span>
          </div>
        </div>
      )}

      {bankModal.open && (
        <div className="fixed inset-0 z-[12000] grid place-items-center bg-black/40 p-4 hoja:p-0">
          <div className="w-full max-w-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg pointer-events-auto hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                Gestionar bancos
              </h3>
              <button
                onClick={() =>
                  setBankModal({ open: false, paymentId: null, name: "", mode: "add" })
                }
                aria-label="Cerrar"
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded area-tactil"
              >
                <X size={16} />
              </button>
            </div>
            <div className="px-5 py-4 space-y-4 text-sm hoja:flex-1 hoja:overflow-y-auto">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs pointer-coarse:min-h-11">
                  <input
                    type="radio"
                    checked={bankModal.mode === "add"}
                    onChange={() => setBankModal({ ...bankModal, mode: "add" })}
                  />{" "}
                  Agregar banco
                </label>
                <label className="flex items-center gap-2 text-xs pointer-coarse:min-h-11">
                  <input
                    type="radio"
                    checked={bankModal.mode === "manage"}
                    onChange={() => setBankModal({ ...bankModal, mode: "manage" })}
                  />{" "}
                  Eliminar banco
                </label>
              </div>
              {bankModal.mode === "add" ? (
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                    Nombre del banco
                  </label>
                  <input
                    type="text"
                    value={bankModal.name}
                    onChange={(e) =>
                      setBankModal({ ...bankModal, name: e.target.value.toUpperCase() })
                    }
                    placeholder="Ej. AV VILLAS"
                    className="w-full px-2 py-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-200 uppercase pointer-coarse:h-11"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-400 mb-2">
                    Bancos existentes
                  </label>
                  <div className="max-h-60 overflow-auto space-y-1 hoja:max-h-none">
                    {banks.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between px-2 py-1 rounded border border-gray-200 dark:border-gray-700"
                      >
                        <span className="text-xs">{b.name}</span>
                        <button
                          onClick={() => {
                            setConfirmState({
                              open: true,
                              title: "Eliminar banco",
                              message: (
                                <div>
                                  Se eliminará: <span className="font-medium">{b.name}</span>.
                                </div>
                              ),
                              onConfirm: async () => {
                                const res = await fetch(`/api/banks/${b.id}`, {
                                  method: "DELETE",
                                });
                                if (res.ok) {
                                  setBanks((prev) => prev.filter((x) => x.id !== b.id));
                                }
                                setConfirmState({ open: false });
                              },
                            });
                          }}
                          className="px-2 py-1 text-xs text-red-600 border border-red-200 rounded hover:bg-red-50 cursor-pointer pointer-coarse:min-h-11"
                        >
                          Eliminar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-2">
              <button
                onClick={() =>
                  setBankModal({ open: false, paymentId: null, name: "", mode: "add" })
                }
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer pointer-coarse:min-h-11"
              >
                Cerrar
              </button>
              {bankModal.mode === "add" && (
                <button
                  onClick={async () => {
                    const name = bankModal.name.trim().toUpperCase();
                    if (!name || !bankModal.paymentId) return;
                    const res = await fetch("/api/banks", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ name }),
                    });
                    if (res.ok) {
                      const created = await res.json();
                      setBanks((prev) =>
                        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
                      );
                      setEditValue(created.name);
                      setBankModal({
                        open: false,
                        paymentId: null,
                        name: "",
                        mode: "add",
                      });
                    }
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer pointer-coarse:min-h-11"
                >
                  Crear y asignar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmState.open && (
        <div className="fixed inset-0 z-[12100] grid place-items-center bg-black/40 p-4 hoja:p-0">
          <div className="w-full max-w-md bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg pointer-events-auto hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {confirmState.title}
              </h3>
            </div>
            <div className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300 hoja:flex-1 hoja:overflow-y-auto">
              {confirmState.message}
            </div>
            <div className="px-5 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-2">
              <button
                onClick={() => setConfirmState({ open: false })}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer pointer-coarse:min-h-11"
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
      )}

      <PagosRecurrentesModal
        open={recurrentesModal.open}
        borradorInicial={recurrentesModal.borrador}
        onClose={cerrarRecurrentes}
        banks={banks}
        proveedores={proveedores}
        formatCurrency={formatCurrency}
        showToast={showToast}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <style>{`
        @keyframes slide-in {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slide-in { animation: slide-in 0.25s ease-out; }
      `}</style>
    </div>
  );
}
