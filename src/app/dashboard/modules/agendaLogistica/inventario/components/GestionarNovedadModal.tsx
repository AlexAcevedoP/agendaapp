"use client";

import React, { useEffect, useState } from "react";
import { X, Loader2, ClipboardCheck } from "lucide-react";
import type { EstadoNovedad, NovedadEquipo } from "../types/novedades";
import { ESTADO_NOVEDAD_LABELS } from "../types/novedades";
import { labelClass, inputClass, textareaClass } from "./formStyles";

interface GestionarNovedadModalProps {
  novedad: NovedadEquipo | null;
  equipo?: string;
  onClose: () => void;
  onGuardar: (cambio: {
    estado: EstadoNovedad;
    tecnico: string | null;
    fechaSolucion: string | null;
    observaciones: string | null;
  }) => Promise<void>;
}

function hoyColombia(): string {
  const co = new Date(Date.now() - 5 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(co.getUTCDate())}-${p(co.getUTCMonth() + 1)}-${co.getUTCFullYear()}`;
}

export default function GestionarNovedadModal({ novedad, equipo, onClose, onGuardar }: GestionarNovedadModalProps) {
  const [estado, setEstado] = useState<EstadoNovedad>("por_resolver");
  const [tecnico, setTecnico] = useState("");
  const [fechaSolucion, setFechaSolucion] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!novedad) return;
    setEstado(novedad.estado ?? "por_resolver");
    setTecnico(novedad.tecnico ?? "");
    setFechaSolucion(novedad.fechaSolucion ?? "");
    setObservaciones(novedad.observaciones ?? "");
    setSaving(false);
    setFormError(null);
  }, [novedad]);

  if (!novedad) return null;

  const elegirEstado = (e: EstadoNovedad) => {
    setEstado(e);
    if (e === "resuelto" && !fechaSolucion) setFechaSolucion(hoyColombia());
  };

  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await onGuardar({
        estado,
        tecnico: tecnico.trim() || null,
        fechaSolucion: fechaSolucion.trim() || null,
        observaciones: observaciones.trim() || null,
      });
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo guardar la novedad.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-md m-4 max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-200 hoja:m-0 hoja:flex hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:flex-col hoja:rounded-none hoja:border-0">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border hoja:sticky hoja:top-0 hoja:z-10 hoja:bg-card">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-full bg-primary/10 shrink-0">
              <ClipboardCheck className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">Gestionar novedad</h2>
              <p className="text-xs text-muted-foreground truncate">
                {novedad.radicado ? `${novedad.radicado} · ` : ""}
                {equipo ?? novedad.referencia ?? ""}
              </p>
            </div>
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

        <form onSubmit={guardar} className="hoja:flex hoja:flex-1 hoja:flex-col">
          <div className="px-5 py-4 space-y-4 hoja:flex-1">
            {novedad.descripcion && (
              <p className="text-sm text-foreground whitespace-pre-line rounded-lg bg-muted/50 p-3">{novedad.descripcion}</p>
            )}
            <div>
              <span className={labelClass}>Estado</span>
              <div className="inline-flex w-full rounded-lg border border-border bg-muted p-1 gap-1">
                {(["por_resolver", "resuelto"] as EstadoNovedad[]).map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => elegirEstado(e)}
                    aria-pressed={estado === e}
                    className={`flex-1 px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer transition-colors pointer-coarse:min-h-11 ${
                      estado === e ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {ESTADO_NOVEDAD_LABELS[e]}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Técnico</label>
                <input className={inputClass} value={tecnico} onChange={(e) => setTecnico(e.target.value)} maxLength={120} />
              </div>
              <div>
                <label className={labelClass}>Fecha de solución</label>
                <input
                  className={inputClass}
                  value={fechaSolucion}
                  onChange={(e) => setFechaSolucion(e.target.value)}
                  placeholder="DD-MM-AAAA"
                  maxLength={40}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Observaciones</label>
              <textarea
                className={textareaClass}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Qué se hizo, repuestos, si el equipo queda disponible…"
                maxLength={2000}
              />
            </div>
            {formError && (
              <div className="p-2.5 bg-destructive/10 border border-destructive/20 rounded-lg">
                <p className="text-sm text-destructive">{formError}</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-border hoja:sticky hoja:bottom-0 hoja:bg-card">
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
