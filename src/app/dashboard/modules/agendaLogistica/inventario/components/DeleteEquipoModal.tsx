"use client";

import React from "react";
import { Trash2, X, AlertTriangle } from "lucide-react";
import type { Equipo } from "../types";

interface DeleteEquipoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  equipo: Equipo | null;
  loading?: boolean;
}

export default function DeleteEquipoModal({
  isOpen,
  onClose,
  onConfirm,
  equipo,
  loading = false,
}: DeleteEquipoModalProps) {
  if (!isOpen || !equipo) return null;

  const enUso = equipo.cantidadTotal - equipo.cantidadDisponible;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-md m-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-red-100 dark:bg-red-900/30">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">Eliminar equipo</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-3">
          <p className="text-sm text-muted-foreground">
            ¿Seguro que deseas eliminar <span className="font-semibold text-foreground">{equipo.nombre}</span> del
            catálogo? El historial de movimientos se conserva, pero el equipo dejará
            de aparecer en la bodega. Esta acción no se puede deshacer.
          </p>
          {enUso > 0 && (
            <p className="text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-md px-3 py-2">
              Atención: este equipo tiene {enUso} unidad(es) en uso fuera de la bodega.
              Considera registrar su devolución o baja antes de eliminarlo.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/30 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-red-600 text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            {loading ? "Eliminando…" : "Eliminar"}
          </button>
        </div>
      </div>
    </div>
  );
}
