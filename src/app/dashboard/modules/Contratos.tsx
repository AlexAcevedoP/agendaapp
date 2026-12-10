"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, FileText, Landmark, CalendarCheck, Banknote, Mail, UserCircle2, CalendarClock, Folder, Cake, FileSignature, Trash2, Phone, MapPin, Shirt, AlertCircle, CreditCard, DollarSign, GripVertical } from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { useRegistroAbiertoEnUrl } from "@/hooks/useRegistroUrl";

interface EmpleadoContrato {
  id: number;
  orden?: number | null;
  empleado: string;
  cedula: string;
  fechaCumple: string;
  correo: string;
  cargo: string;
  celular?: string | null;
  direccion?: string | null;
  tallaCamisa?: string | null;
  tallaPantalon?: string | null;
  tallaZapatos?: string | null;
  contactoEmergenciaNombre?: string | null;
  contactoEmergenciaTelefono?: string | null;
  metodoPago?: string | null;
  numeroCuenta?: string | null;
  prestamos?: string | null;
  tipoContrato: string;
  iniciaContrato: string;
  fechaActual: string;
  finalizaContrato: string | null;
  salarioBase: number;
  aumento: number | null;
  auxTransporte: number | null;
  motivoRenuncia: string | null;
  diasLaborados: number | null;
  vacacionesAcum: number | null;
  driveFolderUrl?: string | null;
  historialAumentos?: string | null;
  historialVacaciones?: string | null;
  historialSalarios?: string | null;
  observaciones?: string | null;
  segundoContratoInicio?: string | null;
  segundoContratoFin?: string | null;
  segundoContratoMotivo?: string | null;
  tercerContratoInicio?: string | null;
  tercerContratoFin?: string | null;
  tercerContratoMotivo?: string | null;
}

interface ObservacionParsed {
  id: number;
  fecha: string;
  texto: string;
  original: string;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(value);
}

function formatCurrencyInput(value: string): string {
  const numericValue = value.replace(/\D/g, "");
  if (!numericValue) return "";

  const number = parseInt(numericValue, 10);
  return new Intl.NumberFormat("es-CO").format(number);
}

function parseCurrencyInput(value: string): string {
  return value.replace(/\D/g, "");
}

function formatDateOnly(value: string | null | undefined) {
  if (!value) return "";
  const parts = value.split("T");
  return parts[0] || value;
}

interface SortableRowProps {
  contrato: EmpleadoContrato;
  selectedIds: number[];
  setSelectedIds: React.Dispatch<React.SetStateAction<number[]>>;
  setSelected: React.Dispatch<React.SetStateAction<EmpleadoContrato | null>>;
}

function SortableRow({ contrato, selectedIds, setSelectedIds, setSelected }: SortableRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: contrato.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <TableRow
      ref={setNodeRef}
      style={style}
      className={`cursor-pointer hover:bg-muted/40 movil-md:relative ${isDragging ? "bg-muted/60" : ""}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).tagName === "INPUT") return;
        if ((e.target as HTMLElement).closest("[data-drag-handle]")) return;
        setSelected(contrato);
      }}
    >
      <TableCell className="movil-md:absolute movil-md:right-12 movil-md:top-1.5">
        <input
          type="checkbox"
          className="h-3 w-3 pointer-coarse:h-11 pointer-coarse:w-11"
          checked={selectedIds.includes(contrato.id)}
          onChange={(e) => {
            e.stopPropagation();
            setSelectedIds((prev) =>
              e.target.checked ? [...prev, contrato.id] : prev.filter((id) => id !== contrato.id)
            );
          }}
        />
      </TableCell>
      <TableCell className="whitespace-nowrap text-xs movil-md:absolute movil-md:right-1.5 movil-md:top-1.5">
        <div
          data-drag-handle
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-muted area-tactil pointer-coarse:touch-none"
        >
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </div>
      </TableCell>
      <TableCell className="font-medium movil-md:min-h-11 movil-md:items-center! movil-md:pr-24! movil-md:text-base">{contrato.empleado}</TableCell>
      <TableCell data-label="Cédula" className="font-mono text-xs text-muted-foreground">{contrato.cedula}</TableCell>
      <TableCell data-label="Cargo">{contrato.cargo}</TableCell>
      <TableCell data-label="Tipo contrato">{contrato.tipoContrato}</TableCell>
    </TableRow>
  );
}

export default function Contratos() {
  const [data, setData] = useState<EmpleadoContrato[]>([]);
  const [selected, setSelected] = useState<EmpleadoContrato | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useEstadoSesion<string>("contratos:busqueda", "");
  const [filterTipo, setFilterTipo] = useEstadoSesion<string>("contratos:tipo", "todos");
  const [filterCargo, setFilterCargo] = useEstadoSesion<string>("contratos:cargo", "todos");
  const [filterAux, setFilterAux] = useEstadoSesion<string>("contratos:aux", "todos");
  const [showForm, setShowForm] = useState<boolean>(false);
  const [creating, setCreating] = useState<boolean>(false);
  const [editingDrive, setEditingDrive] = useState<boolean>(false);
  const [driveDraft, setDriveDraft] = useState<string>("");
  const [savingDrive, setSavingDrive] = useState<boolean>(false);
  const [showDriveModal, setShowDriveModal] = useState<boolean>(false);
  const [editingAumento, setEditingAumento] = useState<boolean>(false);
  const [aumentoDraft, setAumentoDraft] = useState<string>("");
  const [savingAumento, setSavingAumento] = useState<boolean>(false);
  const [showHistorialAumento, setShowHistorialAumento] = useState<boolean>(false);
  const [notaAumentoDraft, setNotaAumentoDraft] = useState<string>("");
  const [notaAumentoTouched, setNotaAumentoTouched] = useState<boolean>(false);
  const [editingCargo, setEditingCargo] = useState<boolean>(false);
  const [cargoDraft, setCargoDraft] = useState<string>("");
  const [savingCargo, setSavingCargo] = useState<boolean>(false);
  const [editingSalario, setEditingSalario] = useState<boolean>(false);
  const [salarioDraft, setSalarioDraft] = useState<string>("");
  const [notaSalarioDraft, setNotaSalarioDraft] = useState<string>("");
  const [showHistorialSalario, setShowHistorialSalario] = useState<boolean>(false);
  const [savingSalario, setSavingSalario] = useState<boolean>(false);
  const [editingAux, setEditingAux] = useState<boolean>(false);
  const [auxDraft, setAuxDraft] = useState<string>("");
  const [savingAux, setSavingAux] = useState<boolean>(false);
  const [massAuxDraft, setMassAuxDraft] = useState<string>("");
  const [massAuxSaving, setMassAuxSaving] = useState<boolean>(false);
  const [editingVacaciones, setEditingVacaciones] = useState<boolean>(false);
  const [vacacionesDiasDraft, setVacacionesDiasDraft] = useState<string>("");
  const [notaVacacionesDraft, setNotaVacacionesDraft] = useState<string>("");
  const [savingVacaciones, setSavingVacaciones] = useState<boolean>(false);
  const [showHistorialVacaciones, setShowHistorialVacaciones] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showTerminar, setShowTerminar] = useState<boolean>(false);
  const [motivoTerminar, setMotivoTerminar] = useState<string>("");
  const [savingTerminar, setSavingTerminar] = useState<boolean>(false);
  const [verFinalizados, setVerFinalizados] = useEstadoSesion<boolean>("contratos:finalizados", false);
  const [observaciones, setObservaciones] = useState<ObservacionParsed[]>([]);
  const [nuevaObservacion, setNuevaObservacion] = useState<string>("");
  const [loadingObservaciones, setLoadingObservaciones] = useState<boolean>(false);
  const [savingObservacion, setSavingObservacion] = useState<boolean>(false);
  const [editingCelular, setEditingCelular] = useState<boolean>(false);
  const [celularDraft, setCelularDraft] = useState<string>("");
  const [savingCelular, setSavingCelular] = useState<boolean>(false);
  const [editingDireccion, setEditingDireccion] = useState<boolean>(false);
  const [direccionDraft, setDireccionDraft] = useState<string>("");
  const [savingDireccion, setSavingDireccion] = useState<boolean>(false);
  const [editingTallas, setEditingTallas] = useState<boolean>(false);
  const [tallaCamisaDraft, setTallaCamisaDraft] = useState<string>("");
  const [tallaPantalonDraft, setTallaPantalonDraft] = useState<string>("");
  const [tallaZapatosDraft, setTallaZapatosDraft] = useState<string>("");
  const [savingTallas, setSavingTallas] = useState<boolean>(false);
  const [editingContactoEmergencia, setEditingContactoEmergencia] = useState<boolean>(false);
  const [contactoEmergenciaNombreDraft, setContactoEmergenciaNombreDraft] = useState<string>("");
  const [contactoEmergenciaTelefonoDraft, setContactoEmergenciaTelefonoDraft] = useState<string>("");
  const [savingContactoEmergencia, setSavingContactoEmergencia] = useState<boolean>(false);
  const [editingMetodoPago, setEditingMetodoPago] = useState<boolean>(false);
  const [metodoPagoDraft, setMetodoPagoDraft] = useState<string>("");
  const [numeroCuentaDraft, setNumeroCuentaDraft] = useState<string>("");
  const [savingMetodoPago, setSavingMetodoPago] = useState<boolean>(false);
  const [editingPrestamos, setEditingPrestamos] = useState<boolean>(false);
  const [prestamosDraft, setPrestamosDraft] = useState<string>("");
  const [savingPrestamos, setSavingPrestamos] = useState<boolean>(false);
  const [form, setForm] = useState({
    empleado: "",
    cedula: "",
    fechaCumple: "",
    correo: "",
    cargo: "",
    celular: "",
    direccion: "",
    tallaCamisa: "",
    tallaPantalon: "",
    tallaZapatos: "",
    contactoEmergenciaNombre: "",
    contactoEmergenciaTelefono: "",
    metodoPago: "",
    numeroCuenta: "",
    prestamos: "",
    tipoContrato: "",
    iniciaContrato: "",
    finalizaContrato: "",
    salarioBase: "",
    aumento: "",
    auxTransporte: "",
    driveFolderUrl: "",
  });

  useEffect(() => {
    let isMounted = true;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/contratos/empleados");
        if (!res.ok) {
          throw new Error(`Error cargando contratos: ${res.status}`);
        }
        const json = await res.json();
        const rows: EmpleadoContrato[] = json?.data ?? [];
        if (isMounted) {
          setData(rows);
        }
      } catch (e: any) {
        console.error("Error fetch /api/contratos/empleados", e);
        if (isMounted) {
          setError(e?.message ?? "No se pudieron cargar los contratos");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      isMounted = false;
    };
  }, []);

  useRegistroAbiertoEnUrl(
    "contrato",
    selected ? String(selected.id) : null,
    (id) => {
      const contrato = data.find((c) => String(c.id) === id);
      if (contrato) setSelected(contrato);
      return !!contrato;
    },
    !loading
  );

  const tiposContrato = useMemo(
    () => {
      const set = new Set<string>();
      for (const c of data) {
        if (c.tipoContrato) set.add(c.tipoContrato);
      }
      return Array.from(set).sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
    },
    [data]
  );

  const cargos = useMemo(
    () => {
      const set = new Set<string>();
      for (const c of data) {
        if (c.cargo) set.add(c.cargo);
      }
      return Array.from(set).sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
    },
    [data]
  );

  const contratosOrdenados = useMemo(
    () => {
      const term = search.trim().toLowerCase();

      return [...data]
        .filter((c) => {
          const tieneContratoActivo =
            !c.finalizaContrato ||
            (c.segundoContratoInicio && !c.segundoContratoFin) ||
            (c.tercerContratoInicio && !c.tercerContratoFin);

          if (verFinalizados) {
            if (tieneContratoActivo) return false;
          } else {
            if (!tieneContratoActivo) return false;
          }

          if (filterTipo !== "todos" && c.tipoContrato !== filterTipo) return false;
          if (filterCargo !== "todos" && c.cargo !== filterCargo) return false;

          const aux = c.auxTransporte;
          if (filterAux === "con" && !(aux != null && aux > 0)) return false;
          if (filterAux === "sin" && !(aux == null || aux <= 0)) return false;

          if (!term) return true;
          const byNombre = c.empleado.toLowerCase().includes(term);
          const byCedula = c.cedula.toLowerCase().includes(term);
          return byNombre || byCedula;
        })
        .sort((a, b) => {
          const ao = a.orden ?? 0;
          const bo = b.orden ?? 0;
          if (ao !== bo) return ao - bo;
          return a.empleado.localeCompare(b.empleado, "es", { sensitivity: "base" });
        });
    },
    [data, search, filterTipo, filterCargo, filterAux, verFinalizados]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const oldIndex = contratosOrdenados.findIndex((c) => c.id === active.id);
    const newIndex = contratosOrdenados.findIndex((c) => c.id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(contratosOrdenados, oldIndex, newIndex);

    const updates: { id: number; orden: number }[] = reordered.map((c, idx) => ({
      id: c.id,
      orden: idx + 1,
    }));

    setData((prev) =>
      prev.map((c) => {
        const update = updates.find((u) => u.id === c.id);
        return update ? { ...c, orden: update.orden } : c;
      })
    );

    try {
      await Promise.all(
        updates.map((u) =>
          fetch(`/api/contratos/empleados?id=${u.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orden: u.orden }),
          })
        )
      );
    } catch (err) {
      console.error("Error actualizando orden", err);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      setCreating(true);
      setError(null);

      const payload = {
        empleado: form.empleado.trim(),
        cedula: form.cedula.trim(),
        fechaCumple: form.fechaCumple.trim(),
        correo: form.correo.trim(),
        cargo: form.cargo.trim(),
        tipoContrato: form.tipoContrato.trim(),
        iniciaContrato: form.iniciaContrato.trim(),
        finalizaContrato: form.finalizaContrato.trim() || null,
        salarioBase: form.salarioBase ? Number(form.salarioBase) : 0,
        aumento: form.aumento ? Number(form.aumento) : null,
        auxTransporte: form.auxTransporte ? Number(form.auxTransporte) : null,
        driveFolderUrl: form.driveFolderUrl.trim() || null,
      };

      const res = await fetch("/api/contratos/empleados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.message || `Error creando contrato: ${res.status}`);
      }

      const json = await res.json();
      const created: EmpleadoContrato | null = json?.data ?? null;
      if (created) {
        setData((prev) => [...prev, created]);
        setForm({
          empleado: "",
          cedula: "",
          fechaCumple: "",
          correo: "",
          cargo: "",
          celular: "",
          direccion: "",
          tallaCamisa: "",
          tallaPantalon: "",
          tallaZapatos: "",
          contactoEmergenciaNombre: "",
          contactoEmergenciaTelefono: "",
          metodoPago: "",
          numeroCuenta: "",
          prestamos: "",
          tipoContrato: "",
          iniciaContrato: "",
          finalizaContrato: "",
          salarioBase: "",
          aumento: "",
          auxTransporte: "",
          driveFolderUrl: "",
        });
      }
    } catch (e: any) {
      console.error("Error creando contrato", e);
      setError(e?.message ?? "Error creando contrato");
    } finally {
      setCreating(false);
    }
  }

  if (selected) {
    let driveEmbedUrl: string | null = null;
    if (selected.driveFolderUrl) {
      const match = selected.driveFolderUrl.match(/folders\/([a-zA-Z0-9_-]+)/);
      const folderId = match?.[1];
      if (folderId) {
        driveEmbedUrl = `https://drive.google.com/embeddedfolderview?id=${folderId}#grid`;
      }
    }

    const historialLines = (selected.historialAumentos || "")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((line) => {
        const [fecha, descripcion] = line.split(" - ", 2);
        return { fecha: fecha || "", descripcion: descripcion || line, original: line };
      });

    const historialVacacionesLines = (selected.historialVacaciones || "")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((line) => {
        const [fecha, descripcion] = line.split(" - ", 2);
        return { fecha: fecha || "", descripcion: descripcion || line, original: line };
      });

    const historialSalariosLines = (selected.historialSalarios || "")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((line) => {
        const [fecha, descripcion] = line.split(" - ", 2);
        return { fecha: fecha || "", descripcion: descripcion || line, original: line };
      });

    return (
      <div className="space-y-4">
        <div className="bg-card p-4 sm:p-5 rounded-lg border border-border">
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelected(null)}
              className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 cursor-pointer" />
              Volver a la lista
            </Button>
            <h1 className="text-xl font-semibold">
              Detalles del Contrato de {selected.empleado}
            </h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <section className="md:col-span-2 space-y-4 rounded-lg border border-border bg-muted/20 p-5 movil:p-3">
              <div className="flex items-center gap-3 mb-3 movil:flex-wrap">
                <UserCircle2 className="h-5 w-5 text-primary" />
                <div>
                  <div className="text-sm text-muted-foreground">Empleado</div>
                  <div className="font-medium">{selected.empleado}</div>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  {(() => {
                    const tieneContratoActivo =
                      !selected.finalizaContrato ||
                      (selected.segundoContratoInicio && !selected.segundoContratoFin) ||
                      (selected.tercerContratoInicio && !selected.tercerContratoFin);

                    if (!tieneContratoActivo) {
                      return (
                        <span className="text-xs rounded-full bg-red-100 text-red-700 px-2 py-0.5 border border-red-200">
                          Todos los contratos finalizados
                        </span>
                      );
                    }

                    return (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs border-red-400 text-red-700 hover:bg-red-50 cursor-pointer"
                        onClick={async () => {
                          if (!selected) return;
                          const motivo = window.prompt("Motivo de terminación del contrato", "");
                          if (!motivo || !motivo.trim()) {
                            return;
                          }
                          try {
                            setSavingTerminar(true);
                            const res = await fetch(`/api/contratos/empleados/terminar?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ motivo: motivo.trim() }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error terminando contrato: ${res.status}`);
                            }
                            const json = await res.json().catch(() => ({}));

                            setSelected((prev) =>
                              prev
                                ? {
                                  ...prev,
                                  finalizaContrato: json?.finalizaContrato || prev.finalizaContrato,
                                  motivoRenuncia: json?.motivoRenuncia || prev.motivoRenuncia,
                                  segundoContratoFin: json?.segundoContratoFin || prev.segundoContratoFin,
                                  segundoContratoMotivo: json?.segundoContratoMotivo || prev.segundoContratoMotivo,
                                  tercerContratoFin: json?.tercerContratoFin || prev.tercerContratoFin,
                                  tercerContratoMotivo: json?.tercerContratoMotivo || prev.tercerContratoMotivo,
                                }
                                : prev
                            );
                            setData((prev) =>
                              prev.map((c) =>
                                c.id === selected.id
                                  ? {
                                    ...c,
                                    finalizaContrato: json?.finalizaContrato || c.finalizaContrato,
                                    motivoRenuncia: json?.motivoRenuncia || c.motivoRenuncia,
                                    segundoContratoFin: json?.segundoContratoFin || c.segundoContratoFin,
                                    segundoContratoMotivo: json?.segundoContratoMotivo || c.segundoContratoMotivo,
                                    tercerContratoFin: json?.tercerContratoFin || c.tercerContratoFin,
                                    tercerContratoMotivo: json?.tercerContratoMotivo || c.tercerContratoMotivo,
                                  }
                                  : c
                              )
                            );

                            alert(json?.message || "Contrato terminado exitosamente");
                          } catch (e: any) {
                            console.error("Error terminando contrato", e);
                            setError(e?.message ?? "Error terminando contrato");
                          } finally {
                            setSavingTerminar(false);
                          }
                        }}
                        disabled={savingTerminar}
                      >
                        {savingTerminar ? "Terminando..." : "Terminar contrato"}
                      </Button>
                    );
                  })()}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2 text-sm movil:flex-wrap movil:gap-2">
                <div className="flex flex-col">
                  <span className="text-muted-foreground">Cargo</span>
                  {!editingCargo ? (
                    <span className="font-medium">{selected.cargo}</span>
                  ) : (
                    <input
                      className="mt-1 w-full max-w-xs rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                      value={cargoDraft}
                      onChange={(e) => setCargoDraft(e.target.value)}
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!editingCargo ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setCargoDraft(selected.cargo || "");
                        setEditingCargo(true);
                      }}
                    >
                      Editar cargo
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingCargo}
                        onClick={async () => {
                          if (!selected) return;
                          const nuevoCargo = cargoDraft.trim();
                          if (!nuevoCargo) {
                            setError("El cargo no puede estar vacío");
                            return;
                          }
                          try {
                            setSavingCargo(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ cargo: nuevoCargo }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error actualizando cargo: ${res.status}`);
                            }
                            setSelected((prev) => (prev ? { ...prev, cargo: nuevoCargo } : prev));
                            setData((prev) => prev.map((c) => (c.id === selected.id ? { ...c, cargo: nuevoCargo } : c)));
                            setEditingCargo(false);
                          } catch (e: any) {
                            console.error("Error actualizando cargo", e);
                            setError(e?.message ?? "Error actualizando cargo");
                          } finally {
                            setSavingCargo(false);
                          }
                        }}
                      >
                        {savingCargo ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingCargo}
                        onClick={() => {
                          setEditingCargo(false);
                          setCargoDraft("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-muted-foreground">Cédula</div>
                  <div className="font-medium">{selected.cedula}</div>
                </div>
                <div>
                  <div className="text-muted-foreground flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    <span>Correo</span>
                  </div>
                  <div className="font-medium break-all">{selected.correo}</div>
                </div>
                <div>
                  <div className="text-muted-foreground flex items-center gap-2">
                    <Cake className="h-4 w-4" />
                    <span>Fecha de cumpleaños</span>
                  </div>
                  <div className="font-medium">{formatDateOnly(selected.fechaCumple)}</div>
                </div>
              </div>

              <div className="flex items-center justify-between mb-2 text-sm border-t pt-4 movil:flex-wrap movil:gap-2">
                <div className="flex flex-col flex-1">
                  <div className="text-muted-foreground flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    <span>Celular</span>
                  </div>
                  {!editingCelular ? (
                    <span className="font-medium">{selected.celular || "No registrado"}</span>
                  ) : (
                    <input
                      className="mt-1 w-full max-w-xs rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                      value={celularDraft}
                      onChange={(e) => setCelularDraft(e.target.value)}
                      placeholder="Ej: 3001234567"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!editingCelular ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setCelularDraft(selected.celular || "");
                        setEditingCelular(true);
                      }}
                    >
                      Editar
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingCelular}
                        onClick={async () => {
                          if (!selected) return;
                          try {
                            setSavingCelular(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ celular: celularDraft.trim() || null }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error actualizando celular: ${res.status}`);
                            }
                            const nuevoCelular = celularDraft.trim() || null;
                            setSelected((prev) => (prev ? { ...prev, celular: nuevoCelular } : prev));
                            setData((prev) => prev.map((c) => (c.id === selected.id ? { ...c, celular: nuevoCelular } : c)));
                            setEditingCelular(false);
                          } catch (e: any) {
                            console.error("Error actualizando celular", e);
                            setError(e?.message ?? "Error actualizando celular");
                          } finally {
                            setSavingCelular(false);
                          }
                        }}
                      >
                        {savingCelular ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingCelular}
                        onClick={() => {
                          setEditingCelular(false);
                          setCelularDraft("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2 text-sm border-t pt-4 movil:flex-wrap movil:gap-2">
                <div className="flex flex-col flex-1">
                  <div className="text-muted-foreground flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span>Dirección</span>
                  </div>
                  {!editingDireccion ? (
                    <span className="font-medium">{selected.direccion || "No registrada"}</span>
                  ) : (
                    <input
                      className="mt-1 w-full max-w-md rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                      value={direccionDraft}
                      onChange={(e) => setDireccionDraft(e.target.value)}
                      placeholder="Ej: Calle 123 # 45-67"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!editingDireccion ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setDireccionDraft(selected.direccion || "");
                        setEditingDireccion(true);
                      }}
                    >
                      Editar
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingDireccion}
                        onClick={async () => {
                          if (!selected) return;
                          try {
                            setSavingDireccion(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ direccion: direccionDraft.trim() || null }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error actualizando dirección: ${res.status}`);
                            }
                            const nuevaDireccion = direccionDraft.trim() || null;
                            setSelected((prev) => (prev ? { ...prev, direccion: nuevaDireccion } : prev));
                            setData((prev) => prev.map((c) => (c.id === selected.id ? { ...c, direccion: nuevaDireccion } : c)));
                            setEditingDireccion(false);
                          } catch (e: any) {
                            console.error("Error actualizando dirección", e);
                            setError(e?.message ?? "Error actualizando dirección");
                          } finally {
                            setSavingDireccion(false);
                          }
                        }}
                      >
                        {savingDireccion ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingDireccion}
                        onClick={() => {
                          setEditingDireccion(false);
                          setDireccionDraft("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2 text-sm border-t pt-4 movil:flex-wrap movil:gap-2">
                <div className="flex flex-col flex-1">
                  <div className="text-muted-foreground flex items-center gap-2 mb-2">
                    <Shirt className="h-4 w-4" />
                    <span>Tallas</span>
                  </div>
                  {!editingTallas ? (
                    <div className="grid grid-cols-3 gap-2 text-xs movil:grid-cols-1">
                      <div>
                        <span className="text-muted-foreground">Camisa:</span>
                        <span className="font-medium ml-1">{selected.tallaCamisa || "N/A"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Pantalón:</span>
                        <span className="font-medium ml-1">{selected.tallaPantalon || "N/A"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Zapatos:</span>
                        <span className="font-medium ml-1">{selected.tallaZapatos || "N/A"}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 movil:grid-cols-1">
                      <div>
                        <label className="text-xs text-muted-foreground">Camisa</label>
                        <input
                          className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                          value={tallaCamisaDraft}
                          onChange={(e) => setTallaCamisaDraft(e.target.value)}
                          placeholder="S, M, L..."
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Pantalón</label>
                        <input
                          className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                          value={tallaPantalonDraft}
                          onChange={(e) => setTallaPantalonDraft(e.target.value)}
                          placeholder="28, 30..."
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Zapatos</label>
                        <input
                          className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                          value={tallaZapatosDraft}
                          onChange={(e) => setTallaZapatosDraft(e.target.value)}
                          placeholder="38, 40..."
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!editingTallas ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setTallaCamisaDraft(selected.tallaCamisa || "");
                        setTallaPantalonDraft(selected.tallaPantalon || "");
                        setTallaZapatosDraft(selected.tallaZapatos || "");
                        setEditingTallas(true);
                      }}
                    >
                      Editar
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingTallas}
                        onClick={async () => {
                          if (!selected) return;
                          try {
                            setSavingTallas(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                tallaCamisa: tallaCamisaDraft.trim() || null,
                                tallaPantalon: tallaPantalonDraft.trim() || null,
                                tallaZapatos: tallaZapatosDraft.trim() || null,
                              }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error actualizando tallas: ${res.status}`);
                            }
                            const nuevaTallaCamisa = tallaCamisaDraft.trim() || null;
                            const nuevaTallaPantalon = tallaPantalonDraft.trim() || null;
                            const nuevaTallaZapatos = tallaZapatosDraft.trim() || null;
                            setSelected((prev) => (prev ? {
                              ...prev,
                              tallaCamisa: nuevaTallaCamisa,
                              tallaPantalon: nuevaTallaPantalon,
                              tallaZapatos: nuevaTallaZapatos
                            } : prev));
                            setData((prev) => prev.map((c) => (c.id === selected.id ? {
                              ...c,
                              tallaCamisa: nuevaTallaCamisa,
                              tallaPantalon: nuevaTallaPantalon,
                              tallaZapatos: nuevaTallaZapatos
                            } : c)));
                            setEditingTallas(false);
                          } catch (e: any) {
                            console.error("Error actualizando tallas", e);
                            setError(e?.message ?? "Error actualizando tallas");
                          } finally {
                            setSavingTallas(false);
                          }
                        }}
                      >
                        {savingTallas ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingTallas}
                        onClick={() => {
                          setEditingTallas(false);
                          setTallaCamisaDraft("");
                          setTallaPantalonDraft("");
                          setTallaZapatosDraft("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2 text-sm border-t pt-4 movil:flex-wrap movil:gap-2">
                <div className="flex flex-col flex-1">
                  <div className="text-muted-foreground flex items-center gap-2 mb-2">
                    <AlertCircle className="h-4 w-4" />
                    <span>Contacto de Emergencia</span>
                  </div>
                  {!editingContactoEmergencia ? (
                    <div className="grid grid-cols-2 gap-2 text-xs movil:grid-cols-1">
                      <div>
                        <span className="text-muted-foreground">Nombre:</span>
                        <span className="font-medium ml-1">{selected.contactoEmergenciaNombre || "N/A"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Teléfono:</span>
                        <span className="font-medium ml-1">{selected.contactoEmergenciaTelefono || "N/A"}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 movil:grid-cols-1">
                      <div>
                        <label className="text-xs text-muted-foreground">Nombre</label>
                        <input
                          className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                          value={contactoEmergenciaNombreDraft}
                          onChange={(e) => setContactoEmergenciaNombreDraft(e.target.value)}
                          placeholder="Nombre completo"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Teléfono</label>
                        <input
                          className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                          value={contactoEmergenciaTelefonoDraft}
                          onChange={(e) => setContactoEmergenciaTelefonoDraft(e.target.value)}
                          placeholder="3001234567"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!editingContactoEmergencia ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setContactoEmergenciaNombreDraft(selected.contactoEmergenciaNombre || "");
                        setContactoEmergenciaTelefonoDraft(selected.contactoEmergenciaTelefono || "");
                        setEditingContactoEmergencia(true);
                      }}
                    >
                      Editar
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingContactoEmergencia}
                        onClick={async () => {
                          if (!selected) return;
                          try {
                            setSavingContactoEmergencia(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                contactoEmergenciaNombre: contactoEmergenciaNombreDraft.trim() || null,
                                contactoEmergenciaTelefono: contactoEmergenciaTelefonoDraft.trim() || null,
                              }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error actualizando contacto de emergencia: ${res.status}`);
                            }
                            const nuevoNombre = contactoEmergenciaNombreDraft.trim() || null;
                            const nuevoTelefono = contactoEmergenciaTelefonoDraft.trim() || null;
                            setSelected((prev) => (prev ? {
                              ...prev,
                              contactoEmergenciaNombre: nuevoNombre,
                              contactoEmergenciaTelefono: nuevoTelefono
                            } : prev));
                            setData((prev) => prev.map((c) => (c.id === selected.id ? {
                              ...c,
                              contactoEmergenciaNombre: nuevoNombre,
                              contactoEmergenciaTelefono: nuevoTelefono
                            } : c)));
                            setEditingContactoEmergencia(false);
                          } catch (e: any) {
                            console.error("Error actualizando contacto de emergencia", e);
                            setError(e?.message ?? "Error actualizando contacto de emergencia");
                          } finally {
                            setSavingContactoEmergencia(false);
                          }
                        }}
                      >
                        {savingContactoEmergencia ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingContactoEmergencia}
                        onClick={() => {
                          setEditingContactoEmergencia(false);
                          setContactoEmergenciaNombreDraft("");
                          setContactoEmergenciaTelefonoDraft("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2 text-sm border-t pt-4 movil:flex-wrap movil:gap-2">
                <div className="flex flex-col flex-1">
                  <div className="text-muted-foreground flex items-center gap-2 mb-2">
                    <CreditCard className="h-4 w-4" />
                    <span>Método de Pago</span>
                  </div>
                  {!editingMetodoPago ? (
                    <div className="grid grid-cols-2 gap-2 text-xs movil:grid-cols-1">
                      <div>
                        <span className="text-muted-foreground">Método:</span>
                        <span className="font-medium ml-1">{selected.metodoPago || "N/A"}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Número de Cuenta:</span>
                        <span className="font-medium ml-1">{selected.numeroCuenta || "N/A"}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 movil:grid-cols-1">
                      <div>
                        <label className="text-xs text-muted-foreground">Método</label>
                        <input
                          className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                          value={metodoPagoDraft}
                          onChange={(e) => setMetodoPagoDraft(e.target.value)}
                          placeholder="Ej: Bancolombia, Nequi..."
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Número de Cuenta</label>
                        <input
                          className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                          value={numeroCuentaDraft}
                          onChange={(e) => setNumeroCuentaDraft(e.target.value)}
                          placeholder="Número de cuenta"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!editingMetodoPago ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setMetodoPagoDraft(selected.metodoPago || "");
                        setNumeroCuentaDraft(selected.numeroCuenta || "");
                        setEditingMetodoPago(true);
                      }}
                    >
                      Editar
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingMetodoPago}
                        onClick={async () => {
                          if (!selected) return;
                          try {
                            setSavingMetodoPago(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                metodoPago: metodoPagoDraft.trim() || null,
                                numeroCuenta: numeroCuentaDraft.trim() || null,
                              }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error actualizando método de pago: ${res.status}`);
                            }
                            const nuevoMetodo = metodoPagoDraft.trim() || null;
                            const nuevaCuenta = numeroCuentaDraft.trim() || null;
                            setSelected((prev) => (prev ? {
                              ...prev,
                              metodoPago: nuevoMetodo,
                              numeroCuenta: nuevaCuenta
                            } : prev));
                            setData((prev) => prev.map((c) => (c.id === selected.id ? {
                              ...c,
                              metodoPago: nuevoMetodo,
                              numeroCuenta: nuevaCuenta
                            } : c)));
                            setEditingMetodoPago(false);
                          } catch (e: any) {
                            console.error("Error actualizando método de pago", e);
                            setError(e?.message ?? "Error actualizando método de pago");
                          } finally {
                            setSavingMetodoPago(false);
                          }
                        }}
                      >
                        {savingMetodoPago ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingMetodoPago}
                        onClick={() => {
                          setEditingMetodoPago(false);
                          setMetodoPagoDraft("");
                          setNumeroCuentaDraft("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2 text-sm border-t pt-4 movil:flex-wrap movil:gap-2">
                <div className="flex flex-col flex-1">
                  <div className="text-muted-foreground flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    <span>Préstamos</span>
                  </div>
                  {!editingPrestamos ? (
                    <span className="font-medium">{selected.prestamos || "Sin préstamos"}</span>
                  ) : (
                    <textarea
                      className="mt-1 w-full max-w-md rounded-md border border-input bg-background px-2 py-1 text-xs pointer-coarse:min-h-11"
                      value={prestamosDraft}
                      onChange={(e) => setPrestamosDraft(e.target.value)}
                      placeholder="Detalles de préstamos..."
                      rows={3}
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!editingPrestamos ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setPrestamosDraft(selected.prestamos || "");
                        setEditingPrestamos(true);
                      }}
                    >
                      Editar
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingPrestamos}
                        onClick={async () => {
                          if (!selected) return;
                          try {
                            setSavingPrestamos(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ prestamos: prestamosDraft.trim() || null }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error actualizando préstamos: ${res.status}`);
                            }
                            const nuevosPrestamos = prestamosDraft.trim() || null;
                            setSelected((prev) => (prev ? { ...prev, prestamos: nuevosPrestamos } : prev));
                            setData((prev) => prev.map((c) => (c.id === selected.id ? { ...c, prestamos: nuevosPrestamos } : c)));
                            setEditingPrestamos(false);
                          } catch (e: any) {
                            console.error("Error actualizando préstamos", e);
                            setError(e?.message ?? "Error actualizando préstamos");
                          } finally {
                            setSavingPrestamos(false);
                          }
                        }}
                      >
                        {savingPrestamos ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingPrestamos}
                        onClick={() => {
                          setEditingPrestamos(false);
                          setPrestamosDraft("");
                        }}
                      >
                        Cancelar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t pt-4">
                <div>
                  <div className="text-muted-foreground flex items-center gap-2">
                    <FileSignature className="h-4 w-4" />
                    <span>Tipo de contrato</span>
                  </div>
                  <div className="font-medium">{selected.tipoContrato}</div>
                </div>
                <div>
                  <div className="text-muted-foreground flex items-center gap-2">
                    <CalendarCheck className="h-4 w-4" />
                    <span>Inicia contrato</span>
                  </div>
                  <div className="font-medium">{formatDateOnly(selected.iniciaContrato)}</div>
                </div>
                <div>
                  <div className="text-muted-foreground flex items-center gap-2">
                    <CalendarCheck className="h-4 w-4" />
                    <span>Finaliza contrato</span>
                  </div>
                  <div className="font-medium">
                    {selected.finalizaContrato ? formatDateOnly(selected.finalizaContrato) : "Sin definir"}
                  </div>
                  {selected.motivoRenuncia && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Motivo: {selected.motivoRenuncia}
                    </div>
                  )}
                </div>

                {selected.segundoContratoInicio && (
                  <>
                    <div>
                      <div className="text-muted-foreground flex items-center gap-2">
                        <CalendarCheck className="h-4 w-4" />
                        <span>Inicia Segundo Contrato</span>
                      </div>
                      <div className="font-medium">{formatDateOnly(selected.segundoContratoInicio)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground flex items-center gap-2">
                        <CalendarCheck className="h-4 w-4" />
                        <span>Finaliza Segundo Contrato</span>
                      </div>
                      <div className="font-medium">
                        {selected.segundoContratoFin ? formatDateOnly(selected.segundoContratoFin) : "Sin definir"}
                      </div>
                      {selected.segundoContratoMotivo && (
                        <div className="text-xs text-muted-foreground mt-1">
                          Motivo: {selected.segundoContratoMotivo}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {selected.tercerContratoInicio && (
                  <>
                    <div>
                      <div className="text-muted-foreground flex items-center gap-2">
                        <CalendarCheck className="h-4 w-4" />
                        <span>Inicia Tercer Contrato</span>
                      </div>
                      <div className="font-medium">{formatDateOnly(selected.tercerContratoInicio)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground flex items-center gap-2">
                        <CalendarCheck className="h-4 w-4" />
                        <span>Finaliza Tercer Contrato</span>
                      </div>
                      <div className="font-medium">
                        {selected.tercerContratoFin ? formatDateOnly(selected.tercerContratoFin) : "Sin definir"}
                      </div>
                      {selected.tercerContratoMotivo && (
                        <div className="text-xs text-muted-foreground mt-1">
                          Motivo: {selected.tercerContratoMotivo}
                        </div>
                      )}
                    </div>
                  </>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 movil:flex-wrap">
                    <div className="text-muted-foreground flex items-center gap-2">
                      <Banknote className="h-4 w-4" />
                      <span>Salario base</span>
                    </div>
                    {!editingSalario ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        onClick={() => {
                          setSalarioDraft(String(selected.salarioBase ?? ""));
                          setNotaSalarioDraft("");
                          setEditingSalario(true);
                        }}
                      >
                        Editar
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs cursor-pointer"
                          disabled={savingSalario}
                          onClick={async () => {
                            if (!selected) return;
                            try {
                              setSavingSalario(true);
                              const nuevoSalario = salarioDraft ? Number(salarioDraft) : 0;
                              const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  salarioBase: nuevoSalario,
                                  nota: notaSalarioDraft
                                }),
                              });
                              if (!res.ok) {
                                const j = await res.json().catch(() => null);
                                throw new Error(j?.message || `Error guardando salario: ${res.status}`);
                              }
                              const json = await res.json().catch(() => ({}));
                              const historialSalariosActualizado: string | null = json?.historialSalarios ?? null;

                              setSelected((prev) => (prev ? {
                                ...prev,
                                salarioBase: nuevoSalario,
                                historialSalarios: historialSalariosActualizado != null ? historialSalariosActualizado : prev.historialSalarios
                              } : prev));

                              setData((prev) => prev.map((c) => (c.id === selected.id ? {
                                ...c,
                                salarioBase: nuevoSalario,
                                historialSalarios: historialSalariosActualizado != null ? historialSalariosActualizado : c.historialSalarios
                              } : c)));
                              setEditingSalario(false);
                              setNotaSalarioDraft("");
                            } catch (e: any) {
                              console.error("Error guardando salario", e);
                              setError(e?.message ?? "Error guardando salario");
                            } finally {
                              setSavingSalario(false);
                            }
                          }}
                        >
                          {savingSalario ? "Guardando..." : "Guardar"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs cursor-pointer"
                          onClick={() => {
                            setEditingSalario(false);
                            setSalarioDraft("");
                            setNotaSalarioDraft("");
                          }}
                          disabled={savingSalario}
                        >
                          Cancelar
                        </Button>
                      </div>
                    )}
                  </div>
                  {!editingSalario ? (
                    <>
                      <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {formatCurrency(selected.salarioBase)}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>
                          {historialSalariosLines.length > 0
                            ? `${historialSalariosLines.length} registro${historialSalariosLines.length > 1 ? "s" : ""} de salario`
                            : "Sin historial de salarios"}
                        </span>
                        {historialSalariosLines.length > 0 && (
                          <button
                            type="button"
                            className="text-[10px] underline-offset-2 hover:underline cursor-pointer area-tactil"
                            onClick={() => setShowHistorialSalario((v) => !v)}
                          >
                            {showHistorialSalario ? "Ocultar historial" : "Ver historial"}
                          </button>
                        )}
                      </div>
                      {showHistorialSalario && historialSalariosLines.length > 0 && (
                        <div className="mt-2 rounded-md border border-dashed border-border bg-muted/40 px-2 py-1 max-h-40 overflow-auto">
                          <ul className="space-y-1 text-[11px]">
                            {historialSalariosLines.map((item, idx) => (
                              <li key={idx} className="flex gap-2 items-start group">
                                <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap mt-0.5">
                                  {item.fecha}
                                </span>
                                <span className="flex-1">{item.descripcion}</span>
                                <button
                                  type="button"
                                  className="opacity-0 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-red-500 transition-opacity pointer-coarse:opacity-100 pointer-coarse:grid pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:shrink-0 pointer-coarse:place-items-center"
                                  title="Eliminar registro"
                                  onClick={async () => {
                                    if (!confirm("¿Eliminar este registro del historial?")) return;
                                    try {
                                      const newLines = historialSalariosLines.filter((_, i) => i !== idx).map(x => x.original);
                                      const newHistorial = newLines.join("\n");

                                      const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ historialSalarios: newHistorial }),
                                      });

                                      if (!res.ok) throw new Error("Error actualizando historial");

                                      setSelected(prev => prev ? ({ ...prev, historialSalarios: newHistorial }) : prev);
                                      setData(prev => prev.map(c => c.id === selected.id ? ({ ...c, historialSalarios: newHistorial }) : c));
                                    } catch (e) {
                                      console.error(e);
                                      alert("Error al eliminar el registro");
                                    }
                                  }}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="mt-1 space-y-2">
                      <input
                        type="text"
                        className="w-full max-w-[180px] rounded-md border border-input bg-background px-2 py-1 text-xs movil:max-w-none pointer-coarse:min-h-11"
                        value={formatCurrencyInput(salarioDraft)}
                        onChange={(e) => setSalarioDraft(parseCurrencyInput(e.target.value))}
                        placeholder="Nuevo salario base"
                      />
                      <textarea
                        className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs min-h-[50px]"
                        value={notaSalarioDraft}
                        onChange={(e) => setNotaSalarioDraft(e.target.value)}
                        placeholder="Nota del cambio de salario (opcional)"
                      />
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 movil:flex-wrap">
                    <div className="text-muted-foreground flex items-center gap-2">
                      <Banknote className="h-4 w-4" />
                      <span>Aumento</span>
                    </div>
                    {!editingAumento ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        onClick={() => {
                          setAumentoDraft(selected.aumento != null ? String(selected.aumento) : "");
                          const anteriorNumero = selected.aumento ?? 0;
                          const anteriorTexto = formatCurrency(anteriorNumero);
                          setNotaAumentoDraft(`Aumento salarial a ${anteriorTexto}`);
                          setNotaAumentoTouched(false);
                          setEditingAumento(true);
                        }}
                      >
                        {selected.aumento ? "Editar" : "Agregar"}
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={savingAumento}
                          onClick={async () => {
                            if (!selected) return;
                            try {
                              setSavingAumento(true);
                              const nuevo = aumentoDraft ? Number(aumentoDraft) : 0;
                              const res = await fetch(`/api/contratos/empleados/aumento?id=${selected.id}`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  nuevoAumento: nuevo,
                                  aumentoAnterior: selected.aumento ?? 0,
                                  nota: notaAumentoDraft,
                                }),
                              });
                              if (!res.ok) {
                                const j = await res.json().catch(() => null);
                                throw new Error(j?.message || `Error guardando aumento: ${res.status}`);
                              }
                              const json = await res.json().catch(() => ({}));
                              const historialAumentosActualizado: string | null = json?.historialAumentos ?? null;

                              setSelected((prev) =>
                                prev
                                  ? {
                                    ...prev,
                                    aumento: nuevo,
                                    historialAumentos:
                                      historialAumentosActualizado != null
                                        ? historialAumentosActualizado
                                        : prev.historialAumentos,
                                  }
                                  : prev
                              );
                              setData((prev) =>
                                prev.map((c) =>
                                  c.id === selected.id
                                    ? {
                                      ...c,
                                      aumento: nuevo,
                                      historialAumentos:
                                        historialAumentosActualizado != null
                                          ? historialAumentosActualizado
                                          : c.historialAumentos,
                                    }
                                    : c
                                )
                              );
                              setEditingAumento(false);
                            } catch (e: any) {
                              console.error("Error guardando aumento", e);
                              setError(e?.message ?? "Error guardando aumento");
                            } finally {
                              setSavingAumento(false);
                            }
                          }}
                        >
                          {savingAumento ? "Guardando..." : "Guardar"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setEditingAumento(false);
                            setAumentoDraft("");
                            setNotaAumentoDraft("");
                            setNotaAumentoTouched(false);
                          }}
                          disabled={savingAumento}
                        >
                          Cancelar
                        </Button>
                      </div>
                    )}
                  </div>
                  {!editingAumento ? (
                    <div className="font-medium mt-1">
                      {selected.aumento ? formatCurrency(selected.aumento) : "Sin aumento"}
                    </div>
                  ) : (
                    <div className="mt-1 space-y-2">
                      <input
                        type="text"
                        className="w-full max-w-[180px] rounded-md border border-input bg-background px-2 py-1 text-xs movil:max-w-none pointer-coarse:min-h-11"
                        value={formatCurrencyInput(aumentoDraft)}
                        onChange={(e) => {
                          const value = parseCurrencyInput(e.target.value);
                          setAumentoDraft(value);
                          if (!notaAumentoTouched) {
                            const anteriorNumero = selected.aumento ?? 0;
                            const nuevoNumero = value ? Number(value) : 0;
                            const anteriorTexto = formatCurrency(anteriorNumero);
                            const nuevoTexto = formatCurrency(nuevoNumero);
                            setNotaAumentoDraft(`Aumento salarial de  a ${nuevoTexto}`);
                          }
                        }}
                      />
                      <textarea
                        className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs min-h-[50px]"
                        value={notaAumentoDraft}
                        onChange={(e) => {
                          setNotaAumentoDraft(e.target.value);
                          setNotaAumentoTouched(true);
                        }}
                        placeholder="Escribe una nota para este aumento"
                      />
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {historialLines.length > 0
                        ? `${historialLines.length} registro${historialLines.length > 1 ? "s" : ""} de aumento`
                        : "Sin historial de aumentos"}
                    </span>
                    {historialLines.length > 0 && (
                      <button
                        type="button"
                        className="text-[10px] underline-offset-2 hover:underline cursor-pointer area-tactil"
                        onClick={() => setShowHistorialAumento((v) => !v)}
                      >
                        {showHistorialAumento ? "Ocultar historial" : "Ver historial"}
                      </button>
                    )}
                  </div>
                  {showHistorialAumento && historialLines.length > 0 && (
                    <div className="mt-2 rounded-md border border-dashed border-border bg-muted/40 px-2 py-1 max-h-40 overflow-auto">
                      <ul className="space-y-1 text-[11px]">
                        {historialLines.map((item, idx) => (
                          <li key={idx} className="flex gap-2 items-start group">
                            <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap mt-0.5">
                              {item.fecha}
                            </span>
                            <span className="flex-1">{item.descripcion}</span>
                            <button
                              type="button"
                              className="opacity-0 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-red-500 transition-opacity pointer-coarse:opacity-100 pointer-coarse:grid pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:shrink-0 pointer-coarse:place-items-center"
                              title="Eliminar registro"
                              onClick={async () => {
                                if (!confirm("¿Eliminar este registro del historial?")) return;
                                try {
                                  const newLines = historialLines.filter((_, i) => i !== idx).map(x => x.original);
                                  const newHistorial = newLines.join("\n");

                                  const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                                    method: "PUT",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ historialAumentos: newHistorial }),
                                  });

                                  if (!res.ok) throw new Error("Error actualizando historial");

                                  setSelected(prev => prev ? ({ ...prev, historialAumentos: newHistorial }) : prev);
                                  setData(prev => prev.map(c => c.id === selected.id ? ({ ...c, historialAumentos: newHistorial }) : c));
                                } catch (e) {
                                  console.error(e);
                                  alert("Error al eliminar el registro");
                                }
                              }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 movil:flex-wrap">
                    <div className="text-muted-foreground flex items-center gap-2">
                      <Banknote className="h-4 w-4" />
                      <span>Aux. transporte</span>
                    </div>
                    {!editingAux ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        onClick={() => {
                          setAuxDraft(selected.auxTransporte != null ? String(selected.auxTransporte) : "");
                          setEditingAux(true);
                        }}
                      >
                        {selected.auxTransporte ? "Editar" : "Agregar"}
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={savingAux}
                          onClick={async () => {
                            if (!selected) return;
                            try {
                              setSavingAux(true);
                              const nuevoAux = auxDraft ? Number(auxDraft) : null;
                              const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ auxTransporte: nuevoAux }),
                              });
                              if (!res.ok) {
                                const j = await res.json().catch(() => null);
                                throw new Error(j?.message || `Error guardando auxilio: ${res.status}`);
                              }
                              setSelected((prev) => (prev ? { ...prev, auxTransporte: nuevoAux } : prev));
                              setData((prev) =>
                                prev.map((c) => (c.id === selected.id ? { ...c, auxTransporte: nuevoAux } : c))
                              );
                              setEditingAux(false);
                            } catch (e: any) {
                              console.error("Error guardando auxilio", e);
                              setError(e?.message ?? "Error guardando auxilio");
                            } finally {
                              setSavingAux(false);
                            }
                          }}
                        >
                          {savingAux ? "Guardando..." : "Guardar"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setEditingAux(false);
                            setAuxDraft("");
                          }}
                          disabled={savingAux}
                        >
                          Cancelar
                        </Button>
                      </div>
                    )}
                  </div>
                  {!editingAux ? (
                    <div className="font-medium">
                      {selected.auxTransporte != null
                        ? selected.auxTransporte > 0
                          ? formatCurrency(selected.auxTransporte)
                          : "$0 o No aplica"
                        : "$0 o No aplica"}
                    </div>
                  ) : (
                    <div className="mt-1">
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        className="w-full max-w-[180px] rounded-md border border-input bg-background px-2 py-1 text-xs movil:max-w-none pointer-coarse:min-h-11"
                        value={auxDraft}
                        onChange={(e) => setAuxDraft(e.target.value)}
                      />
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-muted-foreground flex items-center gap-2">
                    <CalendarClock className="h-4 w-4" />
                    <span>Días laborados</span>
                  </div>
                  <div className="font-medium">{selected.diasLaborados ?? 0}</div>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 movil:flex-wrap">
                    <div className="text-muted-foreground flex items-center gap-2">
                      <CalendarClock className="h-4 w-4" />
                      <span>Vacaciones acumuladas</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-[11px] cursor-pointer"
                        disabled={savingVacaciones || selected.diasLaborados == null}
                        onClick={async () => {
                          if (!selected || selected.diasLaborados == null) return;
                          try {
                            setSavingVacaciones(true);
                            const res = await fetch(
                              `/api/contratos/empleados/vacaciones/recalcular?id=${selected.id}`,
                              {
                                method: "PUT",
                              }
                            );
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error recalculando vacaciones: ${res.status}`);
                            }
                            const json = await res.json().catch(() => ({}));
                            const nuevasVacaciones: number | null = json?.vacacionesAcum ?? null;
                            const historialVacacionesActualizado: string | null = json?.historialVacaciones ?? null;

                            setSelected((prev) =>
                              prev
                                ? {
                                  ...prev,
                                  vacacionesAcum:
                                    nuevasVacaciones != null ? nuevasVacaciones : prev.vacacionesAcum,
                                  historialVacaciones:
                                    historialVacacionesActualizado != null
                                      ? historialVacacionesActualizado
                                      : prev.historialVacaciones,
                                }
                                : prev
                            );
                            setData((prev) =>
                              prev.map((c) =>
                                c.id === selected.id
                                  ? {
                                    ...c,
                                    vacacionesAcum:
                                      nuevasVacaciones != null ? nuevasVacaciones : c.vacacionesAcum,
                                    historialVacaciones:
                                      historialVacacionesActualizado != null
                                        ? historialVacacionesActualizado
                                        : c.historialVacaciones,
                                  }
                                  : c
                              )
                            );
                          } catch (e: any) {
                            console.error("Error recalculando vacaciones", e);
                            setError(e?.message ?? "Error recalculando vacaciones");
                          } finally {
                            setSavingVacaciones(false);
                          }
                        }}
                      >
                        Recalcular
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-[11px] cursor-pointer"
                        onClick={() => {
                          setVacacionesDiasDraft("");
                          setNotaVacacionesDraft("");
                          setEditingVacaciones(true);
                        }}
                        disabled={savingVacaciones}
                      >
                        Registrar mov.
                      </Button>
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium">{selected.vacacionesAcum ?? 0} días</span>
                    {editingVacaciones && (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={savingVacaciones}
                          onClick={async () => {
                            if (!selected) return;
                            const dias = vacacionesDiasDraft ? Number(vacacionesDiasDraft) : 0;
                            if (!dias || dias <= 0) {
                              setError("Debes ingresar la cantidad de días a descontar");
                              return;
                            }
                            try {
                              setSavingVacaciones(true);
                              const res = await fetch(`/api/contratos/empleados/vacaciones?id=${selected.id}`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ dias, nota: notaVacacionesDraft }),
                              });
                              if (!res.ok) {
                                const j = await res.json().catch(() => null);
                                throw new Error(j?.message || `Error registrando vacaciones: ${res.status}`);
                              }
                              const json = await res.json().catch(() => ({}));
                              const nuevasVacaciones: number | null = json?.vacacionesAcum ?? null;
                              const historialVacacionesActualizado: string | null = json?.historialVacaciones ?? null;

                              setSelected((prev) =>
                                prev
                                  ? {
                                    ...prev,
                                    vacacionesAcum:
                                      nuevasVacaciones != null ? nuevasVacaciones : prev.vacacionesAcum,
                                    historialVacaciones:
                                      historialVacacionesActualizado != null
                                        ? historialVacacionesActualizado
                                        : prev.historialVacaciones,
                                  }
                                  : prev
                              );
                              setData((prev) =>
                                prev.map((c) =>
                                  c.id === selected.id
                                    ? {
                                      ...c,
                                      vacacionesAcum:
                                        nuevasVacaciones != null ? nuevasVacaciones : c.vacacionesAcum,
                                      historialVacaciones:
                                        historialVacacionesActualizado != null
                                          ? historialVacacionesActualizado
                                          : c.historialVacaciones,
                                    }
                                    : c
                                )
                              );
                              setEditingVacaciones(false);
                              setVacacionesDiasDraft("");
                              setNotaVacacionesDraft("");
                            } catch (e: any) {
                              console.error("Error registrando vacaciones", e);
                              setError(e?.message ?? "Error registrando vacaciones");
                            } finally {
                              setSavingVacaciones(false);
                            }
                          }}
                        >
                          {savingVacaciones ? "Guardando..." : "Guardar"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setEditingVacaciones(false);
                            setVacacionesDiasDraft("");
                            setNotaVacacionesDraft("");
                          }}
                          disabled={savingVacaciones}
                        >
                          Cancelar
                        </Button>
                      </div>
                    )}
                  </div>
                  {editingVacaciones && (
                    <div className="mt-2 space-y-2 text-xs">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="w-full max-w-[180px] rounded-md border border-input bg-background px-2 py-1 text-xs movil:max-w-none pointer-coarse:min-h-11"
                        placeholder="Días a descontar"
                        value={vacacionesDiasDraft}
                        onChange={(e) => setVacacionesDiasDraft(e.target.value)}
                      />
                      <textarea
                        className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs min-h-[50px]"
                        placeholder="Nota del movimiento de vacaciones"
                        value={notaVacacionesDraft}
                        onChange={(e) => setNotaVacacionesDraft(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {historialVacacionesLines.length > 0
                        ? `${historialVacacionesLines.length} movimiento$${""} de vacaciones`.replace("$", historialVacacionesLines.length > 1 ? "s" : "")
                        : "Sin historial de vacaciones"}
                    </span>
                    {historialVacacionesLines.length > 0 && (
                      <button
                        type="button"
                        className="underline-offset-2 hover:underline text-[11px]"
                        onClick={() => setShowHistorialVacaciones((v) => !v)}
                      >
                        {showHistorialVacaciones ? "Ocultar historial" : "Ver historial"}
                      </button>
                    )}
                  </div>
                  {showHistorialVacaciones && historialVacacionesLines.length > 0 && (
                    <div className="mt-2 rounded-md border border-dashed border-border bg-muted/40 px-2 py-1 max-h-40 overflow-auto">
                      <ul className="space-y-1 text-[11px]">
                        {historialVacacionesLines.map((item, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                              {item.fecha}
                            </span>
                            <span className="flex-1">{item.descripcion}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-3 rounded-lg border border-border bg-card p-5 movil:p-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Información adicional
              </h2>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center">
                      <Folder className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex flex-col leading-tight">
                      <span className="text-xs font-medium text-foreground">Carpeta Drive asociada</span>
                      <span className="text-[11px] text-muted-foreground">Enlaza la carpeta de documentos del empleado</span>
                    </div>
                  </div>
                  {!editingDrive ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => {
                        setDriveDraft(selected.driveFolderUrl || "");
                        setEditingDrive(true);
                      }}
                    >
                      {selected.driveFolderUrl ? "Editar link" : "Agregar link"}
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        disabled={savingDrive}
                        onClick={async () => {
                          try {
                            setSavingDrive(true);
                            const res = await fetch(`/api/contratos/empleados?id=${selected.id}`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ driveFolderUrl: driveDraft.trim() || null }),
                            });
                            if (!res.ok) {
                              const j = await res.json().catch(() => null);
                              throw new Error(j?.message || `Error guardando link: ${res.status}`);
                            }
                            const updatedUrl = driveDraft.trim() || null;
                            setSelected((prev) => (prev ? { ...prev, driveFolderUrl: updatedUrl } : prev));
                            setData((prev) =>
                              prev.map((c) => (c.id === selected.id ? { ...c, driveFolderUrl: updatedUrl } : c))
                            );
                            setEditingDrive(false);
                          } catch (e: any) {
                            console.error("Error guardando link de Drive", e);
                            setError(e?.message ?? "Error guardando link de Drive");
                          } finally {
                            setSavingDrive(false);
                          }
                        }}
                      >
                        {savingDrive ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs cursor-pointer"
                        onClick={() => {
                          setEditingDrive(false);
                          setDriveDraft("");
                        }}
                        disabled={savingDrive}
                      >
                        Cancelar
                      </Button>
                    </div>
                  )}
                </div>

                {editingDrive ? (
                  <input
                    type="url"
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full rounded-md border border-dashed border-input bg-background px-2 py-1 text-xs"
                    value={driveDraft}
                    onChange={(e) => setDriveDraft(e.target.value)}
                  />
                ) : (
                  <div className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      {selected.driveFolderUrl ? (
                        <a
                          href={selected.driveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          Abrir carpeta en otra pestaña
                        </a>
                      ) : (
                        <span className="text-muted-foreground">Sin carpeta asociada aún</span>
                      )}
                    </div>
                    {driveEmbedUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-3 text-[11px] cursor-pointer"
                        onClick={() => setShowDriveModal(true)}
                      >
                        Ver archivos
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-6 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center">
                      <FileText className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex flex-col leading-tight">
                      <span className="text-xs font-medium text-foreground">Observaciones</span>
                      <span className="text-[11px] text-muted-foreground">Notas importantes sobre este contrato</span>
                    </div>
                  </div>
                </div>

                {(() => {
                  const observacionesLines = (selected.observaciones || "")
                    .split("\n---\n")
                    .map((l) => l.trim())
                    .filter((l) => l.length > 0)
                    .map((line, index) => {
                      const firstLineBreak = line.indexOf("\n");
                      const firstLine = firstLineBreak > 0 ? line.substring(0, firstLineBreak) : line;
                      const restOfLines = firstLineBreak > 0 ? line.substring(firstLineBreak + 1) : "";

                      const [fecha, ...resto] = firstLine.split(" - ");
                      const textoFirstLine = resto.join(" - ");
                      const textoCompleto = restOfLines ? `${textoFirstLine}\n${restOfLines}` : textoFirstLine;

                      return {
                        id: index,
                        fecha: fecha || "",
                        texto: textoCompleto || line,
                        original: line,
                      };
                    });

                  return (
                    <>
                      {observacionesLines.length > 0 && (
                        <div className="rounded-md border border-dashed border-border bg-muted/40 px-2 py-1 max-h-60 overflow-auto">
                          <ul className="space-y-1 text-[11px]">
                            {observacionesLines.map((obs, idx) => (
                              <li key={idx} className="flex gap-2 items-start group py-1">
                                <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap mt-0.5">
                                  {obs.fecha}
                                </span>
                                <span className="flex-1 whitespace-pre-wrap">{obs.texto}</span>
                                <button
                                  type="button"
                                  className="opacity-0 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-red-500 transition-opacity pointer-coarse:opacity-100 pointer-coarse:grid pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:shrink-0 pointer-coarse:place-items-center"
                                  title="Eliminar observación"
                                  onClick={async () => {
                                    if (!confirm("¿Eliminar esta observación?")) return;
                                    try {
                                      const newLines = observacionesLines
                                        .filter((_, i) => i !== idx)
                                        .map((x) => x.original);
                                      const newObservaciones = newLines.join("\n---\n");

                                      const res = await fetch(`/api/contratos/observaciones`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          id: selected.id,
                                          observaciones: newObservaciones,
                                        }),
                                      });

                                      if (!res.ok) throw new Error("Error actualizando observaciones");

                                      setSelected((prev) =>
                                        prev ? { ...prev, observaciones: newObservaciones } : prev
                                      );
                                      setData((prev) =>
                                        prev.map((c) =>
                                          c.id === selected.id ? { ...c, observaciones: newObservaciones } : c
                                        )
                                      );
                                    } catch (e) {
                                      console.error(e);
                                      alert("Error al eliminar la observación");
                                    }
                                  }}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <textarea
                          className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-xs min-h-[60px]"
                          placeholder="Agregar nueva observación..."
                          value={nuevaObservacion}
                          onChange={(e) => setNuevaObservacion(e.target.value)}
                        />
                        <Button
                          type="button"
                          size="sm"
                          className="h-auto px-3 text-xs cursor-pointer"
                          disabled={savingObservacion || !nuevaObservacion.trim()}
                          onClick={async () => {
                            if (!selected || !nuevaObservacion.trim()) return;
                            try {
                              setSavingObservacion(true);
                              const res = await fetch(`/api/contratos/observaciones`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  id: selected.id,
                                  observacion: nuevaObservacion.trim(),
                                }),
                              });

                              if (!res.ok) {
                                const j = await res.json().catch(() => null);
                                throw new Error(j?.message || "Error guardando observación");
                              }

                              const json = await res.json();
                              const observacionesActualizadas = json?.observaciones || null;

                              setSelected((prev) =>
                                prev
                                  ? {
                                    ...prev,
                                    observaciones: observacionesActualizadas,
                                  }
                                  : prev
                              );
                              setData((prev) =>
                                prev.map((c) =>
                                  c.id === selected.id
                                    ? { ...c, observaciones: observacionesActualizadas }
                                    : c
                                )
                              );
                              setNuevaObservacion("");
                            } catch (e: any) {
                              console.error("Error guardando observación", e);
                              setError(e?.message ?? "Error guardando observación");
                            } finally {
                              setSavingObservacion(false);
                            }
                          }}
                        >
                          {savingObservacion ? "Guardando..." : "Agregar"}
                        </Button>
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="mt-6 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center">
                    <CalendarClock className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex flex-col leading-tight">
                    <span className="text-xs font-medium text-foreground">Historial de Contratos</span>
                    <span className="text-[11px] text-muted-foreground">Contratos activos y finalizados</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="rounded-md border border-border bg-muted/20 p-3">
                    <div className="flex items-center justify-between mb-2 movil:flex-wrap movil:gap-2">
                      <span className="text-xs font-semibold text-primary">Contrato #1</span>
                      {selected.finalizaContrato ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                          Finalizado
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200">
                          Activo
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs movil:grid-cols-1">
                      <div>
                        <span className="text-muted-foreground">Inicio:</span>
                        <span className="ml-1 font-medium">{formatDateOnly(selected.iniciaContrato)}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Fin:</span>
                        <span className="ml-1 font-medium">
                          {selected.finalizaContrato ? formatDateOnly(selected.finalizaContrato) : "Activo"}
                        </span>
                      </div>
                    </div>
                    {selected.motivoRenuncia && (
                      <div className="text-xs text-muted-foreground mt-2">
                        <span className="font-medium">Motivo:</span> {selected.motivoRenuncia}
                      </div>
                    )}
                  </div>

                  {selected.segundoContratoInicio && (
                    <div className="rounded-md border border-border bg-muted/20 p-3">
                      <div className="flex items-center justify-between mb-2 movil:flex-wrap movil:gap-2">
                        <span className="text-xs font-semibold text-primary">Contrato #2</span>
                        {selected.segundoContratoFin ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                            Finalizado
                          </span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200">
                            Activo
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs movil:grid-cols-1">
                        <div>
                          <span className="text-muted-foreground">Inicio:</span>
                          <span className="ml-1 font-medium">{formatDateOnly(selected.segundoContratoInicio)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Fin:</span>
                          <span className="ml-1 font-medium">
                            {selected.segundoContratoFin ? formatDateOnly(selected.segundoContratoFin) : "Activo"}
                          </span>
                        </div>
                      </div>
                      {selected.segundoContratoMotivo && (
                        <div className="text-xs text-muted-foreground mt-2">
                          <span className="font-medium">Motivo:</span> {selected.segundoContratoMotivo}
                        </div>
                      )}
                    </div>
                  )}

                  {selected.tercerContratoInicio && (
                    <div className="rounded-md border border-border bg-muted/20 p-3">
                      <div className="flex items-center justify-between mb-2 movil:flex-wrap movil:gap-2">
                        <span className="text-xs font-semibold text-primary">Contrato #3</span>
                        {selected.tercerContratoFin ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                            Finalizado
                          </span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 border border-green-200">
                            Activo
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs movil:grid-cols-1">
                        <div>
                          <span className="text-muted-foreground">Inicio:</span>
                          <span className="ml-1 font-medium">{formatDateOnly(selected.tercerContratoInicio)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Fin:</span>
                          <span className="ml-1 font-medium">
                            {selected.tercerContratoFin ? formatDateOnly(selected.tercerContratoFin) : "Activo"}
                          </span>
                        </div>
                      </div>
                      {selected.tercerContratoMotivo && (
                        <div className="text-xs text-muted-foreground mt-2">
                          <span className="font-medium">Motivo:</span> {selected.tercerContratoMotivo}
                        </div>
                      )}
                    </div>
                  )}

                  {(() => {
                    const primerFinalizado = !!selected.finalizaContrato;
                    const segundoFinalizado = !!selected.segundoContratoFin;
                    const tieneSegundo = !!selected.segundoContratoInicio;
                    const tieneTercero = !!selected.tercerContratoInicio;

                    const puedeRecontratar =
                      (primerFinalizado && !tieneSegundo) ||
                      (primerFinalizado && segundoFinalizado && !tieneTercero);

                    const reachedLimit = primerFinalizado && tieneSegundo && segundoFinalizado && tieneTercero;

                    if (puedeRecontratar) {
                      return (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full mt-2 border-green-400 text-green-700 hover:bg-green-50 cursor-pointer"
                          onClick={async () => {
                            const fechaInicio = window.prompt(
                              "Ingrese la fecha de inicio del nuevo contrato (YYYY-MM-DD):",
                              new Date().toISOString().split("T")[0]
                            );
                            if (!fechaInicio) return;

                            try {
                              const res = await fetch(`/api/contratos/empleados/recontratar?id=${selected.id}`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ fechaInicio }),
                              });

                              if (!res.ok) {
                                const j = await res.json().catch(() => null);
                                throw new Error(j?.message || "Error re-contratando");
                              }

                              const json = await res.json();
                              alert(json.message || "Empleado re-contratado exitosamente");

                              const reloadRes = await fetch("/api/contratos/empleados");
                              const reloadJson = await reloadRes.json();
                              setData(reloadJson?.data ?? []);

                              const updated = reloadJson?.data?.find((c: any) => c.id === selected.id);
                              if (updated) setSelected(updated);
                            } catch (e: any) {
                              console.error("Error re-contratando", e);
                              alert(e?.message ?? "Error re-contratando empleado");
                            }
                          }}
                        >
                          Re-contratar
                        </Button>
                      );
                    } else if (reachedLimit) {
                      return (
                        <div className="text-xs text-muted-foreground text-center mt-2 p-2 rounded-md bg-muted/40">
                          Límite de 3 contratos alcanzado
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>
            </section>
          </div>
        </div>

        {showDriveModal && driveEmbedUrl && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 hoja:p-0">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={() => setShowDriveModal(false)}
            />
            <div className="relative z-10 w-full max-w-5xl rounded-lg border border-border bg-background shadow-xl hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
              <div className="flex items-center justify-between px-4 py-2 border-b border-border hoja:shrink-0">
                <h2 className="text-sm font-semibold">Archivos del contrato en Google Drive</h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs hoja:h-11"
                  onClick={() => setShowDriveModal(false)}
                >
                  Cerrar
                </Button>
              </div>
              <div className="p-4 hoja:min-h-0 hoja:flex-1 hoja:p-0">
                <iframe
                  src={driveEmbedUrl}
                  className="w-full h-[70vh] rounded border border-border hoja:h-full hoja:rounded-none hoja:border-0"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">

      {error && (
        <div className="text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {loading && (
        <div className="text-sm text-muted-foreground">Cargando contratos...</div>
      )}

      <div className="grid gap-4 md:grid-cols-[2fr,3fr] items-start">
        <div className="space-y-3">
          <div className="flex items-center justify-between ">
            <Button
              className="cursor-pointer"
              type="button"
              size="sm"
              variant={showForm ? "outline" : "default"}
              onClick={() => setShowForm((v) => !v)}
            >
              {showForm ? "Ocultar" : "Nuevo contrato"}
            </Button>
          </div>

          {showForm && (
            <form onSubmit={handleCreate} className="space-y-3 rounded-lg border border-border bg-card p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Empleado *</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.empleado}
                    onChange={(e) => setForm((f) => ({ ...f, empleado: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Cédula *</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.cedula}
                    onChange={(e) => setForm((f) => ({ ...f, cedula: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Fecha cumpleaños *</label>
                  <input
                    type="date"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.fechaCumple}
                    onChange={(e) => setForm((f) => ({ ...f, fechaCumple: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Correo *</label>
                  <input
                    type="email"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.correo}
                    onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Cargo *</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.cargo}
                    onChange={(e) => setForm((f) => ({ ...f, cargo: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Celular</label>
                  <input
                    type="tel"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.celular}
                    onChange={(e) => setForm((f) => ({ ...f, celular: e.target.value }))}
                    placeholder="3001234567"
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs text-muted-foreground">Dirección</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.direccion}
                    onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))}
                    placeholder="Calle 123 # 45-67"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Talla Camisa</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.tallaCamisa}
                    onChange={(e) => setForm((f) => ({ ...f, tallaCamisa: e.target.value }))}
                    placeholder="S, M, L, XL..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Talla Pantalón</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.tallaPantalon}
                    onChange={(e) => setForm((f) => ({ ...f, tallaPantalon: e.target.value }))}
                    placeholder="28, 30, 32..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Talla Zapatos</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.tallaZapatos}
                    onChange={(e) => setForm((f) => ({ ...f, tallaZapatos: e.target.value }))}
                    placeholder="38, 40, 42..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Contacto Emergencia - Nombre</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.contactoEmergenciaNombre}
                    onChange={(e) => setForm((f) => ({ ...f, contactoEmergenciaNombre: e.target.value }))}
                    placeholder="Nombre completo"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Contacto Emergencia - Teléfono</label>
                  <input
                    type="tel"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.contactoEmergenciaTelefono}
                    onChange={(e) => setForm((f) => ({ ...f, contactoEmergenciaTelefono: e.target.value }))}
                    placeholder="3001234567"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Método de Pago</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.metodoPago}
                    onChange={(e) => setForm((f) => ({ ...f, metodoPago: e.target.value }))}
                    placeholder="Bancolombia, Nequi..."
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Número de Cuenta</label>
                  <input
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.numeroCuenta}
                    onChange={(e) => setForm((f) => ({ ...f, numeroCuenta: e.target.value }))}
                    placeholder="Número de cuenta"
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs text-muted-foreground">Préstamos</label>
                  <textarea
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.prestamos}
                    onChange={(e) => setForm((f) => ({ ...f, prestamos: e.target.value }))}
                    placeholder="Detalles de préstamos..."
                    rows={2}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Tipo contrato *</label>
                  <input
                    list="tipos-contrato"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.tipoContrato}
                    onChange={(e) => setForm((f) => ({ ...f, tipoContrato: e.target.value }))}
                    required
                  />
                  <datalist id="tipos-contrato">
                    <option value="INDEFINIDO" />
                    <option value="OBRA Y LABOR" />
                    <option value="PASANTE" />
                    <option value="PRESTACION SERVICIOS" />
                  </datalist>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Inicia contrato *</label>
                  <input
                    type="date"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.iniciaContrato}
                    onChange={(e) => setForm((f) => ({ ...f, iniciaContrato: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Finaliza contrato</label>
                  <input
                    type="date"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.finalizaContrato}
                    onChange={(e) => setForm((f) => ({ ...f, finalizaContrato: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Salario base *</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.salarioBase}
                    onChange={(e) => setForm((f) => ({ ...f, salarioBase: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Aumento</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.aumento}
                    onChange={(e) => setForm((f) => ({ ...f, aumento: e.target.value }))}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Aux. transporte</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.auxTransporte}
                    onChange={(e) => setForm((f) => ({ ...f, auxTransporte: e.target.value }))}
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs text-muted-foreground">Carpeta Drive (URL pública)</label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                    value={form.driveFolderUrl}
                    onChange={(e) => setForm((f) => ({ ...f, driveFolderUrl: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={creating}>
                  {creating ? "Guardando..." : "Guardar contrato"}
                </Button>
              </div>
            </form>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px] space-y-1 text-sm">
              <label className="text-xs text-muted-foreground">Buscar por nombre o cédula</label>
              <input
                className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm pointer-coarse:min-h-11"
                placeholder="Escribe parte del nombre o cédula"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="space-y-1 text-sm movil:flex-1">
              <label className="text-xs text-muted-foreground">Tipo contrato</label>
              <select
                className="rounded-md border border-input bg-background px-2 py-1 text-sm min-w-[140px] movil:w-full pointer-coarse:min-h-11"
                value={filterTipo}
                onChange={(e) => setFilterTipo(e.target.value)}
              >
                <option value="todos">Todos</option>
                {tiposContrato.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 text-sm movil:flex-1">
              <label className="text-xs text-muted-foreground">Cargo</label>
              <select
                className="rounded-md border border-input bg-background px-2 py-1 text-sm min-w-[160px] movil:w-full pointer-coarse:min-h-11"
                value={filterCargo}
                onChange={(e) => setFilterCargo(e.target.value)}
              >
                <option value="todos">Todos</option>
                {cargos.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1 text-sm movil:flex-1">
              <label className="text-xs text-muted-foreground">Auxilio</label>
              <select
                className="rounded-md border border-input bg-background px-2 py-1 text-sm min-w-[140px] movil:w-full pointer-coarse:min-h-11"
                value={filterAux}
                onChange={(e) => {
                  setFilterAux(e.target.value);
                  setSelectedIds([]);
                }}
              >
                <option value="todos">Todos</option>
                <option value="con">Con auxilio</option>
                <option value="sin">Sin auxilio</option>
              </select>
            </div>
            <div className="space-y-1 text-sm movil:flex-1">
              <label className="text-xs text-muted-foreground">Ver</label>
              <Button
                type="button"
                size="sm"
                variant={verFinalizados ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setVerFinalizados(!verFinalizados)}
              >
                {verFinalizados ? "Ver Contratos Activos" : "Ver Contratos Finalizados"}
              </Button>
            </div>
            <div className="space-y-1 text-sm movil:flex-1">
              <label className="text-xs text-transparent">Limpiar</label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="border border-dashed border-input cursor-pointer"
                onClick={() => {
                  setSearch("");
                  setFilterTipo("todos");
                  setFilterCargo("todos");
                  setFilterAux("todos");
                  setSelectedIds([]);
                  setVerFinalizados(false);
                }}
              >
                Limpiar filtros
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 text-sm ">
            <Button
              type="button"
              className="cursor-pointer"
              size="sm"
              variant="outline"
              disabled={massAuxSaving || selectedIds.length === 0}
              onClick={async () => {
                try {
                  const valorStr = window.prompt(
                    "Ingresa el auxilio de transporte en COP",
                    massAuxDraft || ""
                  );
                  if (!valorStr) return;
                  const valor = Number(valorStr);
                  if (Number.isNaN(valor) || valor < 0) {
                    setError("El auxilio de transporte debe ser un número válido");
                    return;
                  }
                  setMassAuxDraft(valorStr);

                  setMassAuxSaving(true);
                  setError(null);
                  const ids = selectedIds;

                  await Promise.all(
                    ids.map(async (id) => {
                      const res = await fetch(`/api/contratos/empleados?id=${id}`, {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ auxTransporte: valor }),
                      });
                      if (!res.ok) {
                        const j = await res.json().catch(() => null);
                        throw new Error(j?.message || `Error actualizando auxilio para contrato ${id}`);
                      }
                    })
                  );

                  setData((prev) =>
                    prev.map((c) =>
                      ids.includes(c.id)
                        ? {
                          ...c,
                          auxTransporte: valor,
                        }
                        : c
                    )
                  );
                } catch (e: any) {
                  console.error("Error en actualización masiva de auxilio", e);
                  setError(e?.message ?? "Error actualizando auxilio de transporte");
                } finally {
                  setMassAuxSaving(false);
                }
              }}
            >
              {massAuxSaving ? "Aplicando auxilio masivo..." : "Auxilio de transporte (masivo)"}
            </Button>
          </div>

          <div className="rounded-lg border border-border bg-card overflow-hidden">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <Table className="tabla-tarjetas movil-md:p-3">
                <TableHeader className="movil-md:block!">
                  <TableRow className="movil-md:flex movil-md:border-0">
                    <TableHead className="movil-md:flex movil-md:h-auto movil-md:items-center movil-md:gap-2 movil-md:px-0 movil-md:pb-3">
                      <input
                        id="contratos-seleccionar-todos"
                        type="checkbox"
                        className="h-3 w-3 pointer-coarse:h-11 pointer-coarse:w-11"
                        checked={
                          contratosOrdenados.length > 0 &&
                          contratosOrdenados.every((c) => selectedIds.includes(c.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(contratosOrdenados.map((c) => c.id));
                          } else {
                            setSelectedIds([]);
                          }
                        }}
                      />
                      <label htmlFor="contratos-seleccionar-todos" className="hidden text-sm font-normal movil-md:inline">Seleccionar todos</label>
                    </TableHead>
                    <TableHead className="movil-md:hidden"></TableHead>
                    <TableHead className="movil-md:hidden">Empleado</TableHead>
                    <TableHead className="movil-md:hidden">Cédula</TableHead>
                    <TableHead className="movil-md:hidden">Cargo</TableHead>
                    <TableHead className="movil-md:hidden">Tipo contrato</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground movil-md:justify-center!">
                        Cargando...
                      </TableCell>
                    </TableRow>
                  ) : contratosOrdenados.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground movil-md:justify-center!">
                        {verFinalizados
                          ? "No hay empleados finalizados que coincidan con los filtros."
                          : "No hay empleados activos que coincidan con los filtros."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    <SortableContext
                      items={contratosOrdenados.map((c) => c.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {contratosOrdenados.map((c) => (
                        <SortableRow
                          key={c.id}
                          contrato={c}
                          selectedIds={selectedIds}
                          setSelectedIds={setSelectedIds}
                          setSelected={setSelected}
                        />
                      ))}
                    </SortableContext>
                  )}
                </TableBody>
              </Table>
            </DndContext>
          </div>
        </div>
      </div>
    </div>
  );
}
