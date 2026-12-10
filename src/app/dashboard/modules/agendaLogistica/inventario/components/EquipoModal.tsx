"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, Package, Save, Loader2 } from "lucide-react";
import type { Equipo, EquipoInput } from "../types";
import { CATEGORIAS_SUGERIDAS } from "../types";
import { labelClass, inputClass, selectClass, textareaClass } from "./formStyles";

const CUSTOM_OPTION = "__custom__";

interface EquipoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: EquipoInput) => Promise<void>;
  equipo?: Equipo | null;
  categoriasExistentes: string[];
}

export default function EquipoModal({
  isOpen,
  onClose,
  onSave,
  equipo,
  categoriasExistentes,
}: EquipoModalProps) {
  const isEdit = !!equipo;

  const [nombre, setNombre] = useState("");
  const [categoriaSelect, setCategoriaSelect] = useState("");
  const [categoriaCustom, setCategoriaCustom] = useState("");
  const [codigo, setCodigo] = useState("");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [cantidadInicial, setCantidadInicial] = useState("0");
  const [stockMinimo, setStockMinimo] = useState("0");
  const [estado, setEstado] = useState<"activo" | "inactivo">("activo");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const opcionesCategoria = useMemo(() => {
    const set = new Set<string>([...CATEGORIAS_SUGERIDAS, ...categoriasExistentes]);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [categoriasExistentes]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setSaving(false);
    if (equipo) {
      setNombre(equipo.nombre);
      if (opcionesCategoria.includes(equipo.categoria)) {
        setCategoriaSelect(equipo.categoria);
        setCategoriaCustom("");
      } else {
        setCategoriaSelect(CUSTOM_OPTION);
        setCategoriaCustom(equipo.categoria);
      }
      setCodigo(equipo.codigo || "");
      setMarca(equipo.marca || "");
      setModelo(equipo.modelo || "");
      setUbicacion(equipo.ubicacion || "");
      setDescripcion(equipo.descripcion || "");
      setStockMinimo(String(equipo.stockMinimo || 0));
      setEstado(equipo.estado);
      setCantidadInicial("0");
    } else {
      setNombre("");
      setCategoriaSelect("");
      setCategoriaCustom("");
      setCodigo("");
      setMarca("");
      setModelo("");
      setUbicacion("");
      setDescripcion("");
      setCantidadInicial("0");
      setStockMinimo("0");
      setEstado("activo");
    }
  }, [isOpen, equipo]);

  if (!isOpen) return null;

  const categoriaFinal =
    categoriaSelect === CUSTOM_OPTION ? categoriaCustom.trim() : categoriaSelect;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!nombre.trim()) {
      setFormError("El nombre del equipo es obligatorio.");
      return;
    }
    if (!categoriaFinal) {
      setFormError("Selecciona o escribe una categoría.");
      return;
    }
    const cantidad = Number(cantidadInicial);
    if (!isEdit && (!Number.isFinite(cantidad) || cantidad < 0)) {
      setFormError("La cantidad inicial no puede ser negativa.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await onSave({
        nombre: nombre.trim(),
        categoria: categoriaFinal,
        codigo: codigo.trim() || undefined,
        marca: marca.trim() || undefined,
        modelo: modelo.trim() || undefined,
        ubicacion: ubicacion.trim() || undefined,
        descripcion: descripcion.trim() || undefined,
        cantidadInicial: isEdit ? undefined : Math.floor(cantidad),
        stockMinimo: Math.max(0, Math.floor(Number(stockMinimo) || 0)),
        estado,
      });
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo guardar el equipo.");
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
              <Package className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">
              {isEdit ? "Editar equipo" : "Nuevo equipo"}
            </h2>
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
              <label className={labelClass}>Nombre del equipo *</label>
              <input
                className={inputClass}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Micrófono inalámbrico Shure"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Categoría / Tipo *</label>
                <select
                  className={selectClass}
                  value={categoriaSelect}
                  onChange={(e) => setCategoriaSelect(e.target.value)}
                >
                  <option value="">Seleccionar…</option>
                  {opcionesCategoria.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value={CUSTOM_OPTION}>➕ Otra categoría…</option>
                </select>
              </div>
              {categoriaSelect === CUSTOM_OPTION ? (
                <div>
                  <label className={labelClass}>Nueva categoría *</label>
                  <input
                    className={inputClass}
                    value={categoriaCustom}
                    onChange={(e) => setCategoriaCustom(e.target.value)}
                    placeholder="Nombre de la categoría"
                  />
                </div>
              ) : (
                <div>
                  <label className={labelClass}>Código interno</label>
                  <input
                    className={inputClass}
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="Ej: MIC-001"
                  />
                </div>
              )}
            </div>

            {categoriaSelect === CUSTOM_OPTION && (
              <div>
                <label className={labelClass}>Código interno</label>
                <input
                  className={inputClass}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  placeholder="Ej: MIC-001"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Marca</label>
                <input
                  className={inputClass}
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  placeholder="Ej: Shure"
                />
              </div>
              <div>
                <label className={labelClass}>Modelo</label>
                <input
                  className={inputClass}
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                  placeholder="Ej: BLX288/PG58"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Ubicación en bodega</label>
              <input
                className={inputClass}
                value={ubicacion}
                onChange={(e) => setUbicacion(e.target.value)}
                placeholder="Ej: Estante A2, caja azul"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!isEdit && (
                <div>
                  <label className={labelClass}>Cantidad inicial en bodega</label>
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={cantidadInicial}
                    onChange={(e) => setCantidadInicial(e.target.value)}
                  />
                </div>
              )}
              <div>
                <label className={labelClass}>Stock mínimo (alerta)</label>
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={stockMinimo}
                  onChange={(e) => setStockMinimo(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  0 = sin alerta de stock bajo
                </p>
              </div>
              {isEdit && (
                <div>
                  <label className={labelClass}>Estado</label>
                  <select
                    className={selectClass}
                    value={estado}
                    onChange={(e) => setEstado(e.target.value as "activo" | "inactivo")}
                  >
                    <option value="activo">Activo</option>
                    <option value="inactivo">Inactivo</option>
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className={labelClass}>Descripción / Observaciones</label>
              <textarea
                className={textareaClass}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Detalles, accesorios incluidos, estado físico…"
              />
            </div>

            {isEdit && (
              <p className="text-[11px] text-muted-foreground bg-muted/50 border border-border rounded-md px-3 py-2">
                Las cantidades (total y disponible) solo se modifican registrando
                movimientos, para que el historial siempre cuadre con el stock.
              </p>
            )}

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
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear equipo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
