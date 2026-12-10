"use client";

import React from "react";
import { X } from "lucide-react";
import type { Corte } from "@/hooks/useCortes";

interface CorteModalProps {
  open: boolean;
  mode: "assign" | "manage";
  cortes: Corte[];
  selectedCorteId: string;
  setSelectedCorteId: (v: string) => void;
  newCorteName: string;
  setNewCorteName: (v: string) => void;
  onAssign: (corteId: number) => Promise<void>;
  onRemoveCorte: () => Promise<void>;
  onCreateAndAssign: (name: string) => Promise<void>;
  onCreate: (name: string) => Promise<void>;
  onDelete: (corteId: number) => void;
  onClose: () => void;
}

export default function CorteModal({
  open,
  mode,
  cortes,
  selectedCorteId,
  setSelectedCorteId,
  newCorteName,
  setNewCorteName,
  onAssign,
  onRemoveCorte,
  onCreateAndAssign,
  onCreate,
  onDelete,
  onClose,
}: CorteModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[12000] grid place-items-center bg-black/40 p-4 hoja:p-0">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg shadow-lg pointer-events-auto max-h-[80vh] overflow-y-auto hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:flex hoja:flex-col">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            {mode === "assign" ? "Asignar corte" : "Gestionar cortes"}
          </h3>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1 hover:bg-gray-100 rounded cursor-pointer area-tactil"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-5 py-4 space-y-4 text-sm hoja:min-h-0 hoja:flex-1 hoja:overflow-y-auto">
          {mode === "assign" && (
            <>
              <div>
                <label className="block text-xs text-gray-600 mb-1">
                  Seleccionar corte existente
                </label>
                <select
                  value={selectedCorteId}
                  onChange={(e) => setSelectedCorteId(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 bg-white pointer-coarse:h-11"
                >
                  <option value="">Seleccionar...</option>
                  {cortes.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  disabled={!selectedCorteId}
                  onClick={() => onAssign(Number(selectedCorteId))}
                  className={`flex-1 px-4 py-2 rounded cursor-pointer pointer-coarse:min-h-11 ${
                    selectedCorteId
                      ? "bg-indigo-600 text-white hover:bg-indigo-700"
                      : "bg-gray-200 text-gray-400"
                  }`}
                >
                  Asignar
                </button>
                <button
                  onClick={onRemoveCorte}
                  className="px-4 py-2 rounded cursor-pointer bg-red-600 text-white hover:bg-red-700 pointer-coarse:min-h-11"
                >
                  Quitar corte
                </button>
              </div>
              <div className="border-t pt-3">
                <label className="block text-xs text-gray-600 mb-1">
                  O crear nuevo corte y asignar
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCorteName}
                    onChange={(e) => setNewCorteName(e.target.value)}
                    placeholder="Nombre del nuevo corte"
                    className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm movil-md:min-w-0 pointer-coarse:h-11"
                  />
                  <button
                    disabled={!newCorteName.trim()}
                    onClick={() => onCreateAndAssign(newCorteName.trim())}
                    className={`px-4 py-2 rounded cursor-pointer pointer-coarse:min-h-11 ${
                      newCorteName.trim()
                        ? "bg-green-600 text-white hover:bg-green-700"
                        : "bg-gray-200 text-gray-400"
                    }`}
                  >
                    Crear y asignar
                  </button>
                </div>
              </div>
            </>
          )}
          {mode === "manage" && (
            <>
              <div>
                <label className="block text-xs text-gray-600 mb-1">
                  Crear nuevo corte
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCorteName}
                    onChange={(e) => setNewCorteName(e.target.value)}
                    placeholder="Nombre del corte"
                    className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm movil-md:min-w-0 pointer-coarse:h-11"
                  />
                  <button
                    disabled={!newCorteName.trim()}
                    onClick={() => onCreate(newCorteName.trim())}
                    className={`px-4 py-2 rounded cursor-pointer pointer-coarse:min-h-11 ${
                      newCorteName.trim()
                        ? "bg-green-600 text-white hover:bg-green-700"
                        : "bg-gray-200 text-gray-400"
                    }`}
                  >
                    Crear
                  </button>
                </div>
              </div>
              <div className="border-t pt-3">
                <label className="block text-xs text-gray-600 mb-2">
                  Cortes existentes
                </label>
                <div className="max-h-60 overflow-auto space-y-1 hoja:max-h-none">
                  {cortes.length === 0 && (
                    <p className="text-xs text-gray-400">No hay cortes</p>
                  )}
                  {cortes.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between px-2 py-1.5 rounded border border-gray-200"
                    >
                      <span className="text-xs font-medium">{c.name}</span>
                      <button
                        onClick={() => onDelete(c.id)}
                        className="px-2 py-1 text-xs text-red-600 border border-red-200 rounded hover:bg-red-50 cursor-pointer pointer-coarse:min-h-11"
                      >
                        Eliminar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        <div className="px-5 py-4 border-t border-gray-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 cursor-pointer pointer-coarse:min-h-11"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
