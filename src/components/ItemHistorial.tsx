"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Clock, X, User, ArrowRight } from "lucide-react";

interface LogEntry {
  id: string;
  item_id: string;
  action: string;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  modified_by: string;
  modified_by_name: string;
  created_at: string;
}

const FIELD_LABELS: Record<string, string> = {
  c_name: "Nombre",
  c_nombre_dp: "Producto",
  c_descripcion: "Descripción",
  c_precio: "Precio",
  c_cantidad: "Cantidad",
  c_descuento: "Descuento",
  c_impuesto: "Impuesto",
  c_subtotal: "Subtotal",
  c_total: "Total",
  c_descuento_val: "Val. Descuento",
  c_val_iva: "Valor IVA",
};

function formatFieldLabel(field: string | null): string {
  if (!field) return "";
  return FIELD_LABELS[field] || field.replace("c_", "");
}

function formatActionLabel(action: string): string {
  switch (action) {
    case "create": return "Creación";
    case "update": return "Modificación";
    case "delete": return "Eliminación";
    default: return action;
  }
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

function truncateValue(val: string | null, max: number = 30): string {
  if (!val) return "-";
  return val.length > max ? val.slice(0, max) + "..." : val;
}

interface ItemHistorialProps {
  itemId: string;
  itemName: string;
}

export default function ItemHistorial({ itemId, itemName }: ItemHistorialProps) {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/agendas-asesorias/plantilla/${itemId}/log`);
      const result = await res.json();
      if (!result.error) {
        setLogs(result.data || []);
      }
    } catch (err) {
      console.error("Error al cargar historial:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    fetchLogs();
  };

  if (itemId.startsWith("temp-")) return null;

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleOpen}
        className="h-8 w-8 p-0 text-gray-500 hover:text-blue-600 hover:bg-blue-50"
        title="Ver historial de cambios"
      >
        <Clock className="w-4 h-4" />
      </Button>

      {open && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-lg bg-white rounded-xl shadow-2xl m-4 max-h-[80vh] flex flex-col hoja:m-0 hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0 hoja:overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b movil-md:gap-2">
              <h4 className="text-base font-semibold flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                Historial: {truncateValue(itemName, 40)}
              </h4>
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} className="hoja:h-11 hoja:w-11 hoja:px-0">
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="overflow-y-auto flex-1 p-4">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-2" />
                  <span className="text-sm text-gray-500">Cargando historial...</span>
                </div>
              ) : logs.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <Clock className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">No hay cambios registrados aún</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className={`border rounded-lg p-3 text-sm ${
                        log.action === "create"
                          ? "border-green-200 bg-green-50"
                          : log.action === "delete"
                          ? "border-red-200 bg-red-50"
                          : "border-gray-200 bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-medium text-xs px-2 py-0.5 rounded-full ${
                          log.action === "create"
                            ? "bg-green-100 text-green-700"
                            : log.action === "delete"
                            ? "bg-red-100 text-red-700"
                            : "bg-blue-100 text-blue-700"
                        }`}>
                          {formatActionLabel(log.action)}
                        </span>
                        <span className="text-xs text-gray-400">{formatDate(log.created_at)}</span>
                      </div>

                      <div className="flex items-center gap-1 text-xs text-gray-600 mt-1">
                        <User className="w-3 h-3" />
                        <span className="font-medium">{log.modified_by_name}</span>
                        {log.modified_by !== log.modified_by_name && (
                          <span className="text-gray-400">({log.modified_by})</span>
                        )}
                      </div>

                      {log.field_changed && (
                        <div className="mt-2 text-xs">
                          <span className="text-gray-500">Campo: </span>
                          <span className="font-medium">{formatFieldLabel(log.field_changed)}</span>
                        </div>
                      )}

                      {log.action === "update" && (
                        <div className="mt-1 flex items-center gap-1 text-xs">
                          <span className="text-red-500 line-through">{truncateValue(log.old_value)}</span>
                          <ArrowRight className="w-3 h-3 text-gray-400 flex-shrink-0" />
                          <span className="text-green-600 font-medium">{truncateValue(log.new_value)}</span>
                        </div>
                      )}

                      {log.action === "create" && log.new_value && (
                        <div className="mt-1 text-xs text-green-600">
                          Item creado: {truncateValue(log.new_value)}
                        </div>
                      )}

                      {log.action === "delete" && log.old_value && (
                        <div className="mt-1 text-xs text-red-600">
                          Item eliminado: {truncateValue(log.old_value)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
