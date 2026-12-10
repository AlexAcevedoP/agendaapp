"use client";

import React, { useEffect, useState } from "react";
import { X, PackageX, Loader2 } from "lucide-react";
import type { UnidadEquipo } from "../types/unidades";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import { labelClass, textareaClass } from "./formStyles";

interface BajaUnidadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (motivo: string) => Promise<void>;
  unidad: UnidadEquipo | null;
}

export default function BajaUnidadModal({ isOpen, onClose, onConfirm, unidad }: BajaUnidadModalProps) {
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMotivo("");
    setSaving(false);
    setFormError(null);
  }, [isOpen]);

  if (!isOpen || !unidad) return null;

  const handleConfirm = async () => {
    if (saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await onConfirm(motivo);
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo dar de baja la unidad.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-md m-4 animate-in zoom-in-95 duration-200 hoja:m-0 hoja:flex hoja:h-dvh hoja:max-w-none hoja:flex-col hoja:rounded-none hoja:border-0">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border movil:px-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-red-100 dark:bg-red-900/30">
              <PackageX className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">Dar de baja</h2>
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

        <div className="px-6 py-5 space-y-4 hoja:min-h-0 hoja:flex-1 hoja:overflow-y-auto movil:px-4">
          <p className="text-sm text-foreground">
            Vas a dar de baja <span className="font-semibold">&quot;{unidad.nombre}&quot;</span>{" "}
            ({TIPO_ACTIVO_LABELS[unidad.tipoActivo]}).
          </p>
          <p className="text-xs text-muted-foreground">
            La baja es lógica: la unidad no se elimina, queda marcada como &quot;Dado de baja&quot; y
            deja de contar como disponible. Puedes reactivarla más adelante si reaparece.
          </p>
          <div>
            <label className={labelClass}>Motivo de la baja</label>
            <textarea
              className={textareaClass}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: Dañado en asamblea, pérdida, venta…"
              autoFocus
            />
          </div>
          {formError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive">{formError}</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border movil:px-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Dar de baja
          </button>
        </div>
      </div>
    </div>
  );
}
