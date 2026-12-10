"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Loader2, Plus, RotateCcw, User, UserMinus, X } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";

export interface Cotizador {
  id: string;
  c_sig_name: string;
  activo: boolean;
}

export const URL_COTIZADORES = "/api/agendas-asesorias/cotizado-por/users";

const JSON_HEADERS = { "Content-Type": "application/json" };
const MAX_NOMBRE = 80;
const INPUT =
  "h-8 rounded-md border border-input bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:opacity-60 pointer-coarse:h-11";
const BOTON_SECUNDARIO =
  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11";

export default function GestionCotizadores({
  cotizadores,
  onCambio,
  onCerrar,
}: {
  cotizadores: Cotizador[];
  onCambio: () => Promise<void>;
  onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState("");
  const [agregando, setAgregando] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [verInactivos, setVerInactivos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const dialogo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogo.current?.focus();
  }, []);

  const activos = cotizadores.filter((c) => c.activo);
  const inactivos = cotizadores.filter((c) => !c.activo);
  const limpio = nombre.replace(/\s+/g, " ").trim();

  const agregar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limpio || agregando) return;
    setAgregando(true);
    setError(null);
    setAviso(null);
    try {
      const res = await fetchPanel(URL_COTIZADORES, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ nombre: limpio }),
      });
      const json = await jsonOError<{ usuario: Cotizador; restaurado: boolean }>(res, "No se pudo agregar a la persona");
      setNombre("");
      setAviso(
        json.restaurado
          ? `«${json.usuario.c_sig_name}» estaba en Inactivos y volvió a la lista.`
          : `«${json.usuario.c_sig_name}» quedó en la lista.`
      );
      await onCambio();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setAgregando(false);
    }
  };

  const cambiarActivo = async (cotizador: Cotizador, activo: boolean) => {
    setOcupado(cotizador.id);
    setError(null);
    setAviso(null);
    try {
      const res = await fetchPanel(`${URL_COTIZADORES}/${encodeURIComponent(cotizador.id)}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ activo }),
      });
      await jsonOError(res, activo ? "No se pudo restaurar a la persona" : "No se pudo quitar a la persona");
      setConfirmando(null);
      setAviso(
        activo ? `«${cotizador.c_sig_name}» volvió a la lista.` : `«${cotizador.c_sig_name}» salió de la lista.`
      );
      await onCambio();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOcupado(null);
    }
  };

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (confirmando) setConfirmando(null);
    else onCerrar();
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[12000] flex items-center justify-center bg-black/50 p-2 sm:p-4 hoja:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      onKeyDown={alTeclear}
    >
      <div
        ref={dialogo}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cotizadores-titulo"
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl outline-none hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="cotizadores-titulo" className="text-base font-semibold">
              Lista de «Cotizado por»
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Agrega o quita a las personas que se pueden elegir. Quitar a alguien no borra nada: las cotizaciones que ya
              tiene conservan su nombre y se puede restaurar desde «Inactivos».
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground area-tactil"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mx-5 mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}
        {aviso && !error && (
          <div
            role="status"
            className="mx-5 mt-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300"
          >
            {aviso}
          </div>
        )}

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <section aria-labelledby="cotizadores-nuevo" className="rounded-lg border border-dashed border-border bg-muted/30 p-3">
            <h3 id="cotizadores-nuevo" className="mb-2 text-sm font-medium">
              Agregar persona
            </h3>
            <form onSubmit={agregar} className="flex flex-wrap items-center gap-2">
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Nombre, p. ej. María Gómez"
                maxLength={MAX_NOMBRE}
                aria-label="Nombre de la persona nueva"
                disabled={agregando}
                className={`${INPUT} min-w-[10rem] flex-1`}
              />
              <button
                type="submit"
                disabled={!limpio || agregando}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
              >
                {agregando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Agregar
              </button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">
              También sale en «Enviado por» y «Revisado por» de Reportes, que usan esta misma lista.
            </p>
          </section>

          <section aria-labelledby="cotizadores-activos">
            <h3 id="cotizadores-activos" className="mb-2 text-sm font-medium">
              En la lista <span className="font-normal text-muted-foreground">({activos.length})</span>
            </h3>
            {activos.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
                No hay nadie en la lista. Agrega a la primera persona arriba.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {activos.map((c) => (
                  <li key={c.id} className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm">{c.c_sig_name}</span>
                      <button
                        type="button"
                        onClick={() => setConfirmando(c.id)}
                        disabled={ocupado !== null || confirmando === c.id}
                        aria-label={`Quitar a ${c.c_sig_name} de la lista`}
                        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-950/40 pointer-coarse:h-11"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    </div>
                    {confirmando === c.id && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
                        <span className="min-w-0 flex-1 movil:basis-full">
                          ¿Quitar a «{c.c_sig_name}» de la lista? Deja de salir en «Cotizado por», pero sus cotizaciones
                          conservan el nombre.
                        </span>
                        <div className="flex gap-2 movil:ml-auto">
                          <button
                            type="button"
                            onClick={() => setConfirmando(null)}
                            disabled={ocupado === c.id}
                            className={BOTON_SECUNDARIO}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => void cambiarActivo(c, false)}
                            disabled={ocupado === c.id}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60 pointer-coarse:h-11"
                          >
                            {ocupado === c.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            Quitar
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {inactivos.length > 0 && (
            <section>
              <button
                type="button"
                onClick={() => setVerInactivos((v) => !v)}
                aria-expanded={verInactivos}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground area-tactil"
              >
                <ChevronRight className={`h-4 w-4 transition-transform ${verInactivos ? "rotate-90" : ""}`} />
                Inactivos <span className="font-normal">({inactivos.length})</span>
              </button>
              {verInactivos && (
                <ul className="mt-2 divide-y divide-border rounded-lg border border-dashed border-border">
                  {inactivos.map((c) => (
                    <li key={c.id} className="flex items-center gap-2 px-3 py-2">
                      <User className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{c.c_sig_name}</span>
                      <button
                        type="button"
                        onClick={() => void cambiarActivo(c, true)}
                        disabled={ocupado !== null}
                        aria-label={`Restaurar a ${c.c_sig_name} en la lista`}
                        className={BOTON_SECUNDARIO}
                      >
                        {ocupado === c.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        Restaurar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <div className="flex justify-end border-t border-border px-5 py-3">
          <button
            type="button"
            onClick={onCerrar}
            className="h-9 cursor-pointer rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted pointer-coarse:h-11"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
