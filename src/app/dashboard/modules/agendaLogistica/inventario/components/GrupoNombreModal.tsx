"use client";

import React, { useEffect, useState } from "react";
import { X, Loader2, Layers } from "lucide-react";
import { MAX_LARGO_NOMBRE_GRUPO, normalizarNombreGrupo } from "../types/grupos";
import { labelClass, inputClass } from "./formStyles";

interface GrupoNombreModalProps {
  isOpen: boolean;
  titulo: string;
  valorInicial?: string;
  ayuda?: string;
  onClose: () => void;
  onConfirm: (nombre: string) => Promise<void>;
}

export default function GrupoNombreModal({ isOpen, titulo, valorInicial = "", ayuda, onClose, onConfirm }: GrupoNombreModalProps) {
  const [nombre, setNombre] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNombre(valorInicial);
    setSaving(false);
    setFormError(null);
  }, [isOpen, valorInicial]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const limpio = normalizarNombreGrupo(nombre);
    if (!limpio) {
      setFormError("El nombre del grupo es obligatorio.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onConfirm(limpio);
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo guardar el grupo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-sm m-4 animate-in zoom-in-95 duration-200 hoja:m-0 hoja:flex hoja:h-dvh hoja:max-w-none hoja:flex-col hoja:rounded-none hoja:border-0">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10">
              <Layers className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-base font-semibold text-foreground">{titulo}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar"
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="hoja:flex hoja:min-h-0 hoja:flex-1 hoja:flex-col">
          <div className="px-5 py-4 space-y-2 hoja:flex-1 hoja:overflow-y-auto">
            <label className={labelClass}>Nombre del grupo *</label>
            <input
              className={inputClass}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: 46 Grupo"
              maxLength={MAX_LARGO_NOMBRE_GRUPO}
              autoFocus
            />
            {ayuda && <p className="text-[11px] text-muted-foreground">{ayuda}</p>}
            {formError && (
              <div className="p-2.5 bg-destructive/10 border border-destructive/20 rounded-lg">
                <p className="text-sm text-destructive">{formError}</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
