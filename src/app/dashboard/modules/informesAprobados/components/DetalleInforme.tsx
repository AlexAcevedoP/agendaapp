"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, FileText, FolderOpen, Loader2, X } from "lucide-react";
import type { ArchivoInforme, InformeAprobado } from "@/lib/informes-aprobados/tipos";
import { botonIcono, botonSecundarioCompacto } from "../../agendaLogistica/rutas/components/ui";
import { useDetalleInformeAprobado } from "../hooks/useInformesAprobados";
import { extensionDeArchivo, fechaDeAprobacion, fechaDelServicio, tipoDeArchivo } from "../utils";
import { ChipTipoServicio, numeroDeCotizacion } from "./ListaInformes";

interface DetalleInformeProps {
  cotizacion: string;
  inicial: InformeAprobado | null;
  archivo: string | null;
  onArchivo: (nombre: string | null) => void;
  onCerrar: () => void;
}

function esEscritorio(): boolean {
  return window.matchMedia("(min-width: 768px)").matches;
}

function VistaPrevia({ archivo }: { archivo: ArchivoInforme | null }) {
  if (!archivo) {
    return (
      <div className="grid h-full place-items-center p-6 text-sm text-muted-foreground">
        Selecciona un archivo para verlo aquí.
      </div>
    );
  }
  const tipo = tipoDeArchivo(archivo);
  if (tipo === "pdf") {
    return <iframe key={archivo.url} src={archivo.url} title={archivo.nombre} className="h-full w-full border-0" />;
  }
  if (tipo === "imagen") {
    return (
      <div className="grid h-full place-items-center overflow-auto p-4">
        <img src={archivo.url} alt={archivo.nombre} className="max-h-full max-w-full rounded object-contain" />
      </div>
    );
  }
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="max-w-sm text-center">
        <FileText className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
        <p className="mb-4 text-sm text-muted-foreground">
          Este tipo de archivo no tiene vista previa. Ábrelo en una pestaña nueva para verlo o descargarlo.
        </p>
        <a href={archivo.url} target="_blank" rel="noreferrer" className={botonSecundarioCompacto}>
          <ExternalLink className="h-4 w-4" />
          Abrir
        </a>
      </div>
    </div>
  );
}

export default function DetalleInforme({ cotizacion, inicial, archivo, onArchivo, onCerrar }: DetalleInformeProps) {
  const { detalle, loading, error } = useDetalleInformeAprobado(cotizacion);
  const [elegido, setElegido] = useState<string | null>(null);
  const informe = detalle?.informe ?? inicial;
  const archivos = detalle?.archivos ?? [];
  const seleccionado =
    archivos.find((a) => a.url === elegido) ?? archivos.find((a) => a.nombre === archivo) ?? archivos[0] ?? null;
  const aprobado = fechaDeAprobacion(informe?.aprobadoEn ?? null);
  const servicio = fechaDelServicio(informe?.fechaServicio ?? null);

  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar.current();
    };
    window.addEventListener("keydown", alPresionar);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", alPresionar);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ia-detalle-titulo"
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onCerrar} />
      <div className="relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-border bg-card text-foreground shadow-2xl md:h-[min(52rem,calc(100dvh-2rem))] md:max-h-none md:max-w-6xl md:rounded-xl">
        <header className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div className="min-w-0 space-y-1.5">
            <h3 id="ia-detalle-titulo" className="text-lg font-semibold">
              Informes de la cotización {numeroDeCotizacion(cotizacion)}
            </h3>
            {informe && (
              <>
                <p className="text-sm text-muted-foreground">
                  {informe.cliente || "Cliente sin nombre"}
                  {informe.nit ? ` · NIT ${informe.nit}` : ""}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
                  <ChipTipoServicio tipo={informe.tipoServicio} />
                  {servicio && <span className="text-muted-foreground">Servicio: {servicio}</span>}
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Aprobados por {informe.aprobadoPor}
                    {aprobado ? ` · ${aprobado.dia}, ${aprobado.hora}` : ""}
                  </span>
                </div>
              </>
            )}
          </div>
          <button type="button" onClick={onCerrar} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label="Cerrar">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto md:overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Cargando archivos…</p>
            </div>
          ) : error ? (
            <div className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
              {error}
            </div>
          ) : archivos.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <FolderOpen className="mb-3 h-10 w-10 text-muted-foreground/60" />
              <p className="text-sm font-medium text-foreground">Esta cotización no tiene archivos de informes</p>
              <p className="mt-1 max-w-md text-[13px] text-muted-foreground">
                Los archivos se suben en la pestaña «Contabilidad y Reportes» del calendario.
              </p>
            </div>
          ) : (
            <div className="grid md:h-full md:grid-cols-[minmax(16rem,1fr)_2fr] md:grid-rows-1">
              <ul className="space-y-2 overflow-y-auto p-4 md:border-r md:border-border">
                {archivos.map((a) => {
                  const activo = a === seleccionado;
                  const ext = extensionDeArchivo(a);
                  return (
                    <li
                      key={a.url}
                      className={`flex items-center gap-3 rounded-lg border p-2 ${
                        activo ? "border-border md:border-primary md:ring-1 md:ring-primary/30" : "border-border"
                      }`}
                    >
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          if (e.ctrlKey || e.metaKey || e.shiftKey || !esEscritorio()) return;
                          e.preventDefault();
                          setElegido(a.url);
                          onArchivo(a.nombre);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 cursor-pointer"
                        title={a.nombre}
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-border bg-muted/40 text-[10px] font-semibold uppercase text-muted-foreground">
                          {ext || <FileText className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 truncate text-sm">{a.nombre}</span>
                      </a>
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noreferrer"
                        className={`${botonSecundarioCompacto} shrink-0 max-md:hidden`}
                        title="Abrir en una pestaña nueva"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Abrir
                      </a>
                    </li>
                  );
                })}
              </ul>
              <div className="min-h-0 bg-muted/20 max-md:hidden">
                <VistaPrevia archivo={seleccionado} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
