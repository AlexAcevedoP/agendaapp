"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Loader2,
  ArrowDownToLine,
  ArrowUpFromLine,
  RotateCcw,
  Trash2,
  SlidersHorizontal,
  ArrowLeftRight,
} from "lucide-react";
import type { Equipo, MovimientoInput, MovimientoTipo, OrigenBaja } from "../types";
import { MOVIMIENTO_DESCRIPCIONES, MOVIMIENTO_LABELS } from "../types";
import { labelClass, inputClass, selectClass, textareaClass } from "./formStyles";

interface MovimientoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: MovimientoInput) => Promise<void>;
  equipos: Equipo[];
  equipoPreseleccionado?: Equipo | null;
}

const TIPOS: { tipo: MovimientoTipo; icon: React.ElementType; activeClass: string }[] = [
  { tipo: "entrada", icon: ArrowDownToLine, activeClass: "bg-green-600 text-white border-green-600" },
  { tipo: "salida", icon: ArrowUpFromLine, activeClass: "bg-amber-600 text-white border-amber-600" },
  { tipo: "devolucion", icon: RotateCcw, activeClass: "bg-blue-600 text-white border-blue-600" },
  { tipo: "baja", icon: Trash2, activeClass: "bg-red-600 text-white border-red-600" },
  { tipo: "ajuste", icon: SlidersHorizontal, activeClass: "bg-purple-600 text-white border-purple-600" },
];

export default function MovimientoModal({
  isOpen,
  onClose,
  onSave,
  equipos,
  equipoPreseleccionado,
}: MovimientoModalProps) {
  const [equipoId, setEquipoId] = useState("");
  const [tipo, setTipo] = useState<MovimientoTipo>("salida");
  const [cantidad, setCantidad] = useState("1");
  const [motivo, setMotivo] = useState("");
  const [responsable, setResponsable] = useState("");
  const [cotizacion, setCotizacion] = useState("");
  const [origenBaja, setOrigenBaja] = useState<OrigenBaja>("bodega");
  const [nuevoTotal, setNuevoTotal] = useState("");
  const [nuevoDisponible, setNuevoDisponible] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const equiposActivos = useMemo(
    () => equipos.filter((e) => e.estado === "activo"),
    [equipos]
  );

  const equipo = useMemo(
    () => equipos.find((e) => e.id === equipoId) || null,
    [equipos, equipoId]
  );
  const enUso = equipo ? equipo.cantidadTotal - equipo.cantidadDisponible : 0;

  useEffect(() => {
    if (!isOpen) return;
    setEquipoId(equipoPreseleccionado?.id || "");
    setTipo("salida");
    setCantidad("1");
    setMotivo("");
    setResponsable("");
    setCotizacion("");
    setOrigenBaja("bodega");
    setNuevoTotal("");
    setNuevoDisponible("");
    setSaving(false);
    setFormError(null);
  }, [isOpen, equipoPreseleccionado]);

  useEffect(() => {
    if (tipo === "ajuste" && equipo) {
      setNuevoTotal(String(equipo.cantidadTotal));
      setNuevoDisponible(String(equipo.cantidadDisponible));
    }
  }, [tipo, equipo?.id]);

  if (!isOpen) return null;

  const maxPermitido =
    !equipo ? null :
    tipo === "salida" ? equipo.cantidadDisponible :
    tipo === "devolucion" ? enUso :
    tipo === "baja" ? (origenBaja === "en-uso" ? enUso : equipo.cantidadDisponible) :
    null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!equipoId) {
      setFormError("Selecciona un equipo.");
      return;
    }
    if (tipo === "ajuste") {
      const t = Number(nuevoTotal);
      const d = Number(nuevoDisponible);
      if (!Number.isFinite(t) || !Number.isFinite(d) || nuevoTotal === "" || nuevoDisponible === "") {
        setFormError("Ingresa el nuevo total y el nuevo disponible.");
        return;
      }
      if (t < 0 || d < 0) {
        setFormError("Las cantidades no pueden ser negativas.");
        return;
      }
      if (d > t) {
        setFormError("Las unidades disponibles no pueden superar el total.");
        return;
      }
    } else {
      const c = Number(cantidad);
      if (!Number.isFinite(c) || c < 1) {
        setFormError("La cantidad debe ser un número mayor a cero.");
        return;
      }
    }

    setFormError(null);
    setSaving(true);
    try {
      await onSave({
        equipoId,
        tipo,
        cantidad: tipo === "ajuste" ? 0 : Math.floor(Number(cantidad)),
        motivo: motivo.trim() || undefined,
        responsable: responsable.trim() || undefined,
        cotizacion: cotizacion.trim() || undefined,
        origenBaja: tipo === "baja" ? origenBaja : undefined,
        nuevoTotal: tipo === "ajuste" ? Math.floor(Number(nuevoTotal)) : undefined,
        nuevoDisponible: tipo === "ajuste" ? Math.floor(Number(nuevoDisponible)) : undefined,
      });
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo registrar el movimiento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg m-4 max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-card rounded-t-xl z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10">
              <ArrowLeftRight className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">Registrar movimiento</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-4">
            <div>
              <label className={labelClass}>Tipo de movimiento</label>
              <div className="grid grid-cols-5 gap-1.5">
                {TIPOS.map(({ tipo: t, icon: Icon, activeClass }) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTipo(t)}
                    className={`flex flex-col items-center gap-1 px-1 py-2 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                      tipo === t
                        ? activeClass
                        : "border-border bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {MOVIMIENTO_LABELS[t]}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                {MOVIMIENTO_DESCRIPCIONES[tipo]}
              </p>
            </div>

            <div>
              <label className={labelClass}>Equipo *</label>
              <select
                className={selectClass}
                value={equipoId}
                onChange={(e) => setEquipoId(e.target.value)}
              >
                <option value="">Seleccionar equipo…</option>
                {equiposActivos.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}{e.codigo ? ` (${e.codigo})` : ""} — {e.categoria}
                  </option>
                ))}
              </select>
            </div>

            {equipo && (
              <div className="grid grid-cols-3 gap-2 text-center bg-muted/50 border border-border rounded-lg p-3">
                <div>
                  <p className="text-lg font-bold text-foreground">{equipo.cantidadTotal}</p>
                  <p className="text-[11px] text-muted-foreground">Total</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-green-600 dark:text-green-400">{equipo.cantidadDisponible}</p>
                  <p className="text-[11px] text-muted-foreground">Disponible</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{enUso}</p>
                  <p className="text-[11px] text-muted-foreground">En uso</p>
                </div>
              </div>
            )}

            {tipo === "baja" && (
              <div>
                <label className={labelClass}>¿De dónde se dan de baja las unidades?</label>
                <select
                  className={selectClass}
                  value={origenBaja}
                  onChange={(e) => setOrigenBaja(e.target.value as OrigenBaja)}
                >
                  <option value="bodega">De la bodega (estaban disponibles)</option>
                  <option value="en-uso">En uso (se dañaron o perdieron fuera)</option>
                </select>
              </div>
            )}

            {tipo === "ajuste" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Nuevo total *</label>
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={nuevoTotal}
                    onChange={(e) => setNuevoTotal(e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nuevo disponible *</label>
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={nuevoDisponible}
                    onChange={(e) => setNuevoDisponible(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className={labelClass}>Cantidad *</label>
                <input
                  type="number"
                  min={1}
                  max={maxPermitido ?? undefined}
                  className={inputClass}
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                />
                {equipo && maxPermitido !== null && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Máximo permitido: {maxPermitido} unidad(es)
                  </p>
                )}
              </div>
            )}

            <div>
              <label className={labelClass}>
                {tipo === "salida" ? "Destino / Evento" : "Motivo"}
              </label>
              <textarea
                className={textareaClass}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={
                  tipo === "salida"
                    ? "Ej: Asamblea Conjunto Los Pinos — 15 de julio"
                    : tipo === "baja"
                    ? "Ej: Cable dañado, sin reparación"
                    : "Descripción del movimiento…"
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Responsable</label>
                <input
                  className={inputClass}
                  value={responsable}
                  onChange={(e) => setResponsable(e.target.value)}
                  placeholder="Quién recibe / transporta"
                />
              </div>
              <div>
                <label className={labelClass}>Cotización (opcional)</label>
                <input
                  className={inputClass}
                  value={cotizacion}
                  onChange={(e) => setCotizacion(e.target.value)}
                  placeholder="Ej: COT-2026-041"
                />
              </div>
            </div>

            {formError && (
              <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                {formError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/30 rounded-b-xl">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !equipoId}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? "Registrando…" : "Registrar movimiento"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
