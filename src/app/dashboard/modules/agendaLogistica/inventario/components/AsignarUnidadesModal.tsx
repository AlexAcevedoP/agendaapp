"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { X, Barcode, Loader2, PackageCheck, AlertTriangle, Truck, Wrench } from "lucide-react";
import type { ReservaEquipo } from "../types/reservas";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import type { TipoActivo } from "../types/unidades";
import { etiquetaCategoria, type NovedadEquipo } from "../types/novedades";
import { formatearRangoDiaKeys } from "../utils/fechasReserva";
import { MuestraColor } from "../../rutas/components/ColorCanasta";


interface UnidadLibre {
  id: string;
  nombre: string;
  numero: number | null;
  rfid: string | null;
  grupo: string | null;
}

interface AsignarUnidadesModalProps {
  isOpen: boolean;
  onClose: () => void;
  reserva: ReservaEquipo | null;
  onConfirm: (unidadIds: string[]) => Promise<void>;
  novedadesPorUnidad?: Map<string, NovedadEquipo[]>;
  errorNovedades?: string | null;
}

const SIN_NOVEDADES: NovedadEquipo[] = [];

function resumenNovedad(n: NovedadEquipo): string {
  return [etiquetaCategoria(n.categoria), n.descripcion].filter(Boolean).join(" · ");
}

export default function AsignarUnidadesModal({
  isOpen,
  onClose,
  reserva,
  onConfirm,
  novedadesPorUnidad,
  errorNovedades = null,
}: AsignarUnidadesModalProps) {
  const [unidades, setUnidades] = useState<UnidadLibre[]>([]);
  const [seleccionadas, setSeleccionadas] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const dias = reserva?.diaKeys?.length
      ? reserva.diaKeys
      : reserva?.diaKeyPrincipal
        ? [reserva.diaKeyPrincipal]
        : [];
    if (!reserva || dias.length === 0) return;
    setLoading(true);
    setFormError(null);
    try {
      const params = new URLSearchParams({
        dias: dias.join(","),
        tipo: reserva.tipoActivo,
        conUnidades: "1",
        excluirReserva: reserva.id,
      });
      const response = await fetch(`/api/inventario/disponibilidad?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo consultar el inventario.");
      setUnidades(Array.isArray(data.unidadesLibres) ? data.unidadesLibres : []);
    } catch (err: any) {
      setFormError(err?.message || "No se pudo consultar el inventario.");
      setUnidades([]);
    } finally {
      setLoading(false);
    }
  }, [reserva]);

  useEffect(() => {
    if (!isOpen || !reserva) return;
    setSeleccionadas(reserva.unidadIds);
    setSaving(false);
    cargar();
  }, [isOpen, reserva, cargar]);

  const novedadesDe = useCallback(
    (unidadId: string) => novedadesPorUnidad?.get(unidadId) ?? SIN_NOVEDADES,
    [novedadesPorUnidad]
  );

  const ordenadas = useMemo(
    () =>
      [...unidades].sort(
        (a, b) => Number(novedadesDe(a.id).length > 0) - Number(novedadesDe(b.id).length > 0)
      ),
    [unidades, novedadesDe]
  );

  if (!isOpen || !reserva) return null;

  const etiquetaTipo = TIPO_ACTIVO_LABELS[reserva.tipoActivo as TipoActivo] || reserva.tipoActivo;
  const completa = seleccionadas.length >= reserva.cantidad;
  const salio = reserva.estado === "entregada";
  const elegidasConNovedad = seleccionadas.filter((id) => novedadesDe(id).length > 0);
  const nombreDe = (id: string) =>
    unidades.find((u) => u.id === id)?.nombre ||
    reserva.unidadNombres[reserva.unidadIds.indexOf(id)] ||
    "Un equipo elegido";

  const alternar = (unidadId: string) => {
    setSeleccionadas((prev) => {
      if (prev.includes(unidadId)) return prev.filter((id) => id !== unidadId);
      if (prev.length >= reserva.cantidad) return prev;
      return [...prev, unidadId];
    });
  };

  const handleConfirm = async () => {
    if (saving) return;
    setSaving(true);
    setFormError(null);
    try {
      await onConfirm(seleccionadas);
      onClose();
    } catch (err: any) {
      setFormError(err?.message || "No se pudo guardar la asignación.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={saving ? undefined : onClose}
      />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg m-4 max-h-[calc(100dvh-2rem)] flex flex-col animate-in zoom-in-95 duration-200">
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-primary/10">
              <PackageCheck className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Asignar equipos</h2>
              <p className="text-xs text-muted-foreground">
                Cotización {reserva.cotizacionId} ·{" "}
                {formatearRangoDiaKeys(reserva.diaKeys, reserva.diaKeyPrincipal)}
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

        <div className="min-h-0 overflow-y-auto px-6 py-5 space-y-4">
          {salio && (
            <div className="flex items-start gap-2 p-3 rounded-lg border border-violet-200 dark:border-violet-900 bg-violet-50 dark:bg-violet-950/30 text-sm text-violet-900 dark:text-violet-100">
              <Truck className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                Este equipo ya salió de bodega. Elige las unidades que se llevaron para que quede
                registrado qué está afuera.
              </p>
            </div>
          )}

          <p className="text-sm text-foreground">
            La cotización pide{" "}
            <span className="font-semibold">
              {reserva.cantidad} × {etiquetaTipo}
            </span>
            .{salio ? " Elige cuáles se llevaron." : " Elige cuáles salen de bodega."}
          </p>

          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              Seleccionadas {seleccionadas.length} de {reserva.cantidad}
            </span>
            {!completa && (
              <span className="text-amber-600 dark:text-amber-400">
                Faltan {reserva.cantidad - seleccionadas.length}
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 justify-center text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Buscando equipos libres para esa fecha…
            </div>
          ) : unidades.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-border rounded-lg">
              <Barcode className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground">Sin equipos libres</p>
              <p className="text-xs text-muted-foreground mt-1">
                Todas las unidades de {etiquetaTipo} están tomadas para esa fecha o no están activas.
              </p>
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto border border-border rounded-lg divide-y divide-border">
              {ordenadas.map((unidad) => {
                const marcada = seleccionadas.includes(unidad.id);
                const bloqueada = !marcada && completa;
                const pendientes = novedadesDe(unidad.id);
                const resumen = pendientes.length > 0 ? resumenNovedad(pendientes[0]) : "";
                return (
                  <label
                    key={unidad.id}
                    className={`flex items-center gap-3 px-3 py-2.5 text-sm ${
                      pendientes.length > 0 ? "bg-amber-50/60 dark:bg-amber-950/20" : ""
                    } ${bloqueada ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-muted/40"}`}
                  >
                    <input
                      type="checkbox"
                      checked={marcada}
                      disabled={bloqueada || saving}
                      onChange={() => alternar(unidad.id)}
                      className="w-4 h-4 accent-primary cursor-pointer"
                    />
                    <span className="flex-1 min-w-0">
                      <span className="text-foreground font-medium truncate block">
                        <MuestraColor nombreUnidad={unidad.nombre} className="mr-1.5" />
                        {unidad.nombre}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {unidad.rfid ? `RFID ${unidad.rfid}` : "Sin RFID"}
                        {unidad.grupo ? ` · ${unidad.grupo}` : ""}
                      </span>
                      {pendientes.length > 0 && (
                        <span
                          className="mt-1 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300"
                          title={pendientes.map(resumenNovedad).filter(Boolean).join("\n")}
                        >
                          <Wrench className="w-3.5 h-3.5 mt-px shrink-0" />
                          <span className="min-w-0 line-clamp-2 pointer-coarse:line-clamp-none">
                            <span className="font-semibold">
                              {pendientes.length === 1
                                ? "Novedad por resolver"
                                : `${pendientes.length} novedades por resolver`}
                            </span>
                            {resumen && `: ${resumen}`}
                          </span>
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          {elegidasConNovedad.length > 0 && (
            <div className="flex items-start gap-2 p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-100">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>
                {elegidasConNovedad.length === 1
                  ? `${nombreDe(elegidasConNovedad[0])} tiene novedades por resolver.`
                  : `${elegidasConNovedad.length} de los equipos elegidos tienen novedades por resolver.`}{" "}
                {salio
                  ? "Revísalo cuando vuelva a bodega."
                  : "Revísalo antes de que salga o elige otro."}
              </p>
            </div>
          )}

          {errorNovedades && (
            <p className="text-xs text-muted-foreground">
              No se pudieron consultar las novedades de los equipos: {errorNovedades}
            </p>
          )}

          {formError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive">{formError}</p>
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center justify-end gap-2 px-6 py-4 border-t border-border">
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
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Guardar asignación
          </button>
        </div>
      </div>
    </div>
  );
}
