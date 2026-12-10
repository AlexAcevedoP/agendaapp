"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, Loader2, Pencil, AlertTriangle, FileText, Wrench, QrCode } from "lucide-react";
import type { UnidadEquipo, UnidadEstado } from "../types/unidades";
import { TIPO_ACTIVO_LABELS, UNIDAD_ESTADO_LABELS } from "../types/unidades";
import { etiquetaCampo, seccionesDeTipo, type FichaEquipo } from "../types/ficha";
import type { NovedadEquipo } from "../types/novedades";
import { TIPO_ACTIVO_ICONS } from "../utils/iconosTipoActivo";
import { obtenerFicha } from "../services/fichasService";
import NovedadTarjeta from "./NovedadTarjeta";
import QrEquipo from "./QrEquipo";
import { MuestraColor } from "../../rutas/components/ColorCanasta";

const ESTADO_BADGE: Record<UnidadEstado, string> = {
  activo: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  fantasma: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  dado_de_baja: "bg-muted text-muted-foreground",
};

interface UnidadDetalleModalProps {
  unidad: UnidadEquipo | null;
  novedades: NovedadEquipo[];
  onClose: () => void;
  onEditar: (unidad: UnidadEquipo) => void;
  onGestionarNovedad: (novedad: NovedadEquipo) => void;
  version?: number;
}

const fechaCorta = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" })
    : null;

export default function UnidadDetalleModal({
  unidad,
  novedades,
  onClose,
  onEditar,
  onGestionarNovedad,
  version = 0,
}: UnidadDetalleModalProps) {
  const [vista, setVista] = useState<"ficha" | "novedades" | "qr">("ficha");
  const [ficha, setFicha] = useState<FichaEquipo | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocultarVacios, setOcultarVacios] = useState(false);
  const [intento, setIntento] = useState(0);

  const unidadId = unidad?.id;
  useEffect(() => {
    if (!unidadId) return;
    let vigente = true;
    setCargando(true);
    setError(null);
    obtenerFicha(unidadId)
      .then((r) => {
        if (vigente) setFicha(r.ficha);
      })
      .catch((err) => {
        if (vigente) setError(err?.message || "No se pudo cargar la ficha del equipo.");
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, [unidadId, version, intento]);

  useEffect(() => {
    setVista("ficha");
  }, [unidadId]);

  const secciones = useMemo(() => (unidad ? seccionesDeTipo(unidad.tipoActivo) : []), [unidad]);

  const otros = useMemo(() => {
    if (!ficha) return [];
    const propias = new Set(secciones.flatMap((s) => s.campos.map((c) => c.key)));
    return Object.entries(ficha.campos).filter(([k, v]) => !propias.has(k) && v);
  }, [ficha, secciones]);

  if (!unidad) return null;

  const Icono = TIPO_ACTIVO_ICONS[unidad.tipoActivo];
  const pendientes = novedades.filter((n) => n.estado === "por_resolver").length;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-3xl m-4 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200 hoja:m-0 hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:overflow-y-auto hoja:rounded-none hoja:border-0">
        <div className="px-6 pt-5 pb-4 border-b border-border movil:px-4 movil:pt-4 movil:pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2 rounded-full bg-primary/10 shrink-0">
                <Icono className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-foreground leading-tight break-words">
                  <MuestraColor nombreUnidad={unidad.nombre} className="mr-2" />
                  {unidad.nombre}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">{TIPO_ACTIVO_LABELS[unidad.tipoActivo]}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              title="Cerrar"
              aria-label="Cerrar"
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer shrink-0 area-tactil"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-medium ${ESTADO_BADGE[unidad.estado]}`}>
              {UNIDAD_ESTADO_LABELS[unidad.estado]}
            </span>
            <span className="inline-flex items-center rounded-full bg-secondary text-secondary-foreground px-2.5 py-0.5 font-medium">
              {unidad.grupo || "Sin grupo"}
            </span>
            <span className="text-muted-foreground">
              RFID{" "}
              {unidad.rfid ? (
                <code className="bg-muted px-1.5 py-0.5 rounded text-foreground">{unidad.rfid}</code>
              ) : (
                "—"
              )}
            </span>
          </div>

          {unidad.requiereRevision && (
            <div className="flex items-start gap-2 mt-3 p-2.5 rounded-lg border border-amber-300/60 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700/50">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <p className="text-xs text-amber-800 dark:text-amber-300">{unidad.notaRevision || "Requiere revisión"}</p>
            </div>
          )}
          {unidad.estado === "dado_de_baja" && unidad.bajaMotivo && (
            <p className="text-xs text-muted-foreground mt-2">Motivo de la baja: {unidad.bajaMotivo}</p>
          )}

          <div className="inline-flex items-center rounded-lg border border-border bg-muted p-1 gap-1 mt-4 movil-md:max-w-full movil-md:overflow-x-auto">
            {(
              [
                ["ficha", "Ficha técnica", FileText],
                ["novedades", `Novedades${novedades.length ? ` (${novedades.length})` : ""}`, Wrench],
                ["qr", "Código QR", QrCode],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setVista(key)}
                aria-pressed={vista === key}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer transition-colors pointer-coarse:min-h-11 movil-md:shrink-0 ${
                  vista === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                {key === "novedades" && pendientes > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center rounded-full bg-amber-500 text-white text-[10px] min-w-4 h-4 px-1">
                    {pendientes}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="px-6 py-5 overflow-y-auto flex-1 hoja:flex-auto hoja:overflow-visible movil:px-4">
          {vista !== "ficha" ? null : cargando ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              Cargando ficha…
            </div>
          ) : error ? (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center space-y-2">
              <p className="text-sm text-destructive">{error}</p>
              <button
                type="button"
                onClick={() => setIntento((n) => n + 1)}
                className="text-xs text-primary hover:underline cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3"
              >
                Reintentar
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {!ficha && (
                <p className="text-sm text-muted-foreground border border-dashed border-border rounded-lg p-4 text-center">
                  Esta unidad todavía no tiene ficha técnica. Usa &quot;Editar&quot; para llenarla.
                </p>
              )}
              {ficha && (
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer w-fit pointer-coarse:min-h-11">
                  <input
                    type="checkbox"
                    checked={ocultarVacios}
                    onChange={(e) => setOcultarVacios(e.target.checked)}
                    className="accent-primary w-3.5 h-3.5"
                  />
                  Ocultar campos vacíos
                </label>
              )}
              {ficha &&
                secciones.map((s) => {
                  const campos = ocultarVacios ? s.campos.filter((c) => ficha.campos[c.key]) : s.campos;
                  if (campos.length === 0) return null;
                  return (
                    <section key={s.id}>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground mb-2">{s.titulo}</h3>
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                        {campos.map((c) => (
                          <div key={c.key} className={c.multilinea ? "sm:col-span-2" : ""}>
                            <dt className="text-[11px] text-muted-foreground">{c.label}</dt>
                            <dd className="text-sm text-foreground whitespace-pre-line break-words">
                              {ficha.campos[c.key] || <span className="text-muted-foreground">—</span>}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  );
                })}
              {otros.length > 0 && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground mb-1">Otros datos</h3>
                  <p className="text-[11px] text-muted-foreground mb-2">
                    Venían en Joget o de un tipo anterior y no tienen campo en la ficha de este tipo.
                  </p>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                    {otros.map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-[11px] text-muted-foreground">{etiquetaCampo(k)}</dt>
                        <dd className="text-sm text-foreground whitespace-pre-line break-words">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              {ficha && (
                <p className="text-[11px] text-muted-foreground border-t border-border pt-3">
                  {ficha.origen === "joget"
                    ? `Migrada de Joget el ${fechaCorta(ficha.migradoEn)}${ficha.jogetId ? ` (registro ${ficha.jogetId})` : ""}.`
                    : `Última edición: ${fechaCorta(ficha.updatedAt) ?? "—"}${ficha.updatedBy ? ` por ${ficha.updatedBy}` : ""}.`}
                </p>
              )}
            </div>
          )}

          {vista === "novedades" && (
            <div className="space-y-3">
              {novedades.length === 0 ? (
                <p className="text-sm text-muted-foreground border border-dashed border-border rounded-lg p-4 text-center">
                  Este equipo no tiene novedades. Quien lo use puede reportar una escaneando su código QR.
                </p>
              ) : (
                novedades.map((n) => <NovedadTarjeta key={n.id} novedad={n} onGestionar={onGestionarNovedad} />)
              )}
            </div>
          )}

          {vista === "qr" && <QrEquipo unidad={unidad} />}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border hoja:sticky hoja:bottom-0 hoja:bg-card movil:px-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => onEditar(unidad)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer pointer-coarse:min-h-11"
          >
            <Pencil className="w-4 h-4" />
            Editar
          </button>
        </div>
      </div>
    </div>
  );
}
