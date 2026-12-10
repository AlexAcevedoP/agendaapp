"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, Loader2, Search, PackagePlus } from "lucide-react";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS, UNIDAD_ESTADO_LABELS } from "../types/unidades";
import { claveNombreGrupo } from "../types/grupos";
import { compareUnidades } from "../services/unidadesService";
import { TIPO_ACTIVO_ICONS } from "../utils/iconosTipoActivo";
import { selectClass } from "./formStyles";
import { MuestraColor } from "../../rutas/components/ColorCanasta";

interface AgregarEquiposGrupoModalProps {
  grupo: string | null;
  unidades: UnidadEquipo[];
  onClose: () => void;
  onConfirm: (unidadIds: string[]) => Promise<void>;
}

export default function AgregarEquiposGrupoModal({ grupo, unidades, onClose, onConfirm }: AgregarEquiposGrupoModalProps) {
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState<"" | TipoActivo>("");
  const [incluirOtros, setIncluirOtros] = useState(false);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!grupo) return;
    setBusqueda("");
    setTipo("");
    setIncluirOtros(false);
    setSeleccion(new Set());
    setSaving(false);
    setFormError(null);
  }, [grupo]);

  const candidatas = useMemo(() => {
    if (!grupo) return [];
    const clave = claveNombreGrupo(grupo);
    const q = busqueda.trim().toLowerCase();
    return unidades
      .filter((u) => !u.grupo || claveNombreGrupo(u.grupo) !== clave)
      .filter((u) => incluirOtros || !u.grupo)
      .filter((u) => !tipo || u.tipoActivo === tipo)
      .filter((u) => !q || [u.nombre, u.rfid, u.grupo].filter(Boolean).join(" ").toLowerCase().includes(q))
      .sort(compareUnidades);
  }, [grupo, unidades, busqueda, tipo, incluirOtros]);

  if (!grupo) return null;

  const alternar = (id: string) =>
    setSeleccion((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const mueveDeOtro = unidades.filter((u) => seleccion.has(u.id) && u.grupo).length;

  const confirmar = async () => {
    if (saving || seleccion.size === 0) return;
    setSaving(true);
    setFormError(null);
    try {
      await onConfirm(Array.from(seleccion));
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudieron agregar los equipos.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-xl m-4 max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-200 hoja:m-0 hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-full bg-primary/10 shrink-0">
              <PackagePlus className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">Agregar equipos</h2>
              <p className="text-xs text-muted-foreground truncate">a {grupo}</p>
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

        <div className="px-5 pt-4 space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30 pointer-coarse:h-11"
                placeholder="Buscar por nombre o RFID…"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                autoFocus={typeof window === "undefined" || !window.matchMedia("(pointer: coarse)").matches}
              />
            </div>
            <select
              className={selectClass + " sm:w-48"}
              value={tipo}
              onChange={(e) => setTipo(e.target.value as "" | TipoActivo)}
            >
              <option value="">Todos los tipos</option>
              {TIPOS_ACTIVO.map((t) => (
                <option key={t} value={t}>{TIPO_ACTIVO_LABELS[t]}</option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer w-fit pointer-coarse:min-h-11">
            <input
              type="checkbox"
              checked={incluirOtros}
              onChange={(e) => setIncluirOtros(e.target.checked)}
              className="accent-primary w-3.5 h-3.5"
            />
            Mostrar también los que ya están en otro grupo
          </label>
        </div>

        <div className="px-5 py-3 overflow-y-auto flex-1">
          {candidatas.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              {incluirOtros ? "No hay equipos con estos filtros." : "No hay equipos sin grupo con estos filtros."}
            </p>
          ) : (
            <ul className="divide-y divide-border border border-border rounded-lg">
              {candidatas.map((u) => {
                const Icono = TIPO_ACTIVO_ICONS[u.tipoActivo];
                return (
                  <li key={u.id}>
                    <label className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/40">
                      <input
                        type="checkbox"
                        checked={seleccion.has(u.id)}
                        onChange={() => alternar(u.id)}
                        className="accent-primary w-4 h-4 shrink-0"
                      />
                      <Icono className="w-4 h-4 text-muted-foreground shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-foreground truncate">
                          <MuestraColor nombreUnidad={u.nombre} className="mr-1.5" />
                          {u.nombre}
                        </span>
                        <span className="block text-[11px] text-muted-foreground truncate">
                          {TIPO_ACTIVO_LABELS[u.tipoActivo]}
                          {u.grupo ? ` · en ${u.grupo}` : ""}
                          {u.estado !== "activo" ? ` · ${UNIDAD_ESTADO_LABELS[u.estado]}` : ""}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-5 py-4 border-t border-border space-y-2">
          {mueveDeOtro > 0 && (
            <p className="text-[11px] text-amber-700 dark:text-amber-400">
              {mueveDeOtro === 1 ? "1 equipo saldrá" : `${mueveDeOtro} equipos saldrán`} de su grupo actual.
            </p>
          )}
          {formError && (
            <div className="p-2.5 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive">{formError}</p>
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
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
              disabled={saving || seleccion.size === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Agregar{seleccion.size ? ` (${seleccion.size})` : ""}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
