"use client";

import React, { useEffect, useState } from "react";
import { X, Tag, Trash2, Loader2, Keyboard } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { normalizarRfid } from "@/lib/rfid";
import type { UnidadEquipo } from "../types/unidades";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import { inputClass, labelClass } from "./formStyles";

export type ModoTag = "editar" | "quitar";

interface TagModalProps {
  modo: ModoTag | null;
  unidad: UnidadEquipo | null;
  onClose: () => void;
  onHecho: (mensaje: string) => void;
}

export default function TagModal({ modo, unidad, onClose, onHecho }: TagModalProps) {
  const [codigo, setCodigo] = useState("");
  const [aMano, setAMano] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!modo) return;
    setCodigo("");
    setAMano(false);
    setSaving(false);
    setFormError(null);
  }, [modo, unidad?.id]);

  if (!modo || !unidad) return null;
  const quitar = modo === "quitar";

  const confirmar = async () => {
    if (saving) return;
    const rfid = normalizarRfid(codigo);
    if (!quitar && !rfid) return setFormError("Lee el tag o escribe el código.");
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetchPanel(`/api/inventario/unidades/${encodeURIComponent(unidad.id)}/rfid`, {
        method: quitar ? "DELETE" : "PATCH",
        headers: quitar ? undefined : { "Content-Type": "application/json" },
        body: quitar ? undefined : JSON.stringify({ rfid }),
      });
      await jsonOError(res, quitar ? "No se pudo quitar el tag." : "No se pudo guardar el tag.");
      onHecho(quitar ? `Se quitó el tag de "${unidad.nombre}".` : `"${unidad.nombre}" ahora tiene el tag ${rfid}.`);
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "Inténtalo de nuevo.");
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
            <div className={`p-2 rounded-full ${quitar ? "bg-red-100 dark:bg-red-900/30" : "bg-primary/10"}`}>
              {quitar ? (
                <Trash2 className="w-5 h-5 text-red-600 dark:text-red-400" />
              ) : (
                <Tag className="w-5 h-5 text-primary" />
              )}
            </div>
            <h2 className="text-lg font-semibold text-foreground">{quitar ? "Quitar tag" : "Editar tag"}</h2>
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
            <span className="font-semibold">&quot;{unidad.nombre}&quot;</span> ({TIPO_ACTIVO_LABELS[unidad.tipoActivo]})
          </p>
          <p className="text-xs text-muted-foreground">
            Tag actual:{" "}
            {unidad.rfid ? (
              <code className="bg-muted px-1.5 py-0.5 rounded text-foreground break-all">{unidad.rfid}</code>
            ) : (
              "sin tag"
            )}
          </p>

          {quitar ? (
            <p className="text-xs text-muted-foreground">
              La unidad queda sin tag: no se podrá leer en Reservas hasta etiquetarla otra vez. El cambio queda en el
              historial.
            </p>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="tag-nuevo" className={labelClass}>
                  Tag nuevo
                </label>
                {!aMano && (
                  <button
                    type="button"
                    onClick={() => setAMano(true)}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer pointer-coarse:min-h-11"
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    Escribir a mano
                  </button>
                )}
              </div>
              {/* inputMode none: el lector escribe como teclado y en el celular no debe abrir el teclado en pantalla. */}
              <input
                id="tag-nuevo"
                key={aMano ? "mano" : "lector"}
                className={inputClass + " font-mono"}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  void confirmar();
                }}
                placeholder={aMano ? "Ej: E28011700000020A1B2C3D4E" : "Acerca el lector al tag…"}
                inputMode={aMano ? "text" : "none"}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus
              />
            </div>
          )}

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
            onClick={confirmar}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11 ${
              quitar ? "bg-red-600 text-white hover:bg-red-700" : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {quitar ? "Quitar tag" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}
