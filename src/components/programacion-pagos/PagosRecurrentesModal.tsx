"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarClock, Pencil, Plus, Repeat, Trash2, X } from "lucide-react";
import {
  DIAS_SEMANA,
  type Frecuencia,
  type PagoRecurrente,
  describirRegla,
  ocurrenciasEntre,
  sumarDias,
} from "@/lib/pagos-recurrentes";
import ProveedorAutocompletar, { type ProveedorSugerido, armarBancoDestino, resumenCuenta } from "./ProveedorAutocompletar";

export type BorradorRecurrente = Omit<PagoRecurrente, "id"> & { id?: number };

function hoyLocal(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

export function borradorVacio(base?: Partial<BorradorRecurrente>): BorradorRecurrente {
  const hoy = hoyLocal();
  return {
    proveedor: "",
    banco: "",
    identificacion: "",
    entidad_bancaria: "",
    tipo_cuenta: "",
    numero_cuenta: "",
    bancoDestino: "",
    observaciones: "",
    valorFactura: 0,
    retencion: 0,
    frecuencia: "mensual",
    dia: Number(hoy.slice(8, 10)),
    dia2: 30,
    fechaInicio: hoy,
    fechaFin: null,
    activo: true,
    ...base,
  };
}

function formatoFecha(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function proximaFecha(p: BorradorRecurrente): string | null {
  if (!p.activo) return null;
  const hoy = hoyLocal();
  return ocurrenciasEntre(p, sumarDias(hoy, -1), sumarDias(hoy, 400))[0] ?? null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Abre directamente el formulario con estos datos (p. ej. "Hacer recurrente" desde una fila). */
  borradorInicial?: Partial<BorradorRecurrente> | null;
  banks: Array<{ id: number; name: string }>;
  proveedores: ProveedorSugerido[];
  formatCurrency: (v: number) => string;
  showToast: (type: "success" | "error" | "info", message: string) => void;
}

const inputCls =
  "w-full border border-gray-300 dark:border-gray-600 rounded px-2 py-1.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 pointer-coarse:h-11";
const labelCls = "block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1";

export default function PagosRecurrentesModal({
  open,
  onClose,
  borradorInicial,
  banks,
  proveedores,
  formatCurrency,
  showToast,
}: Props) {
  const [lista, setLista] = useState<PagoRecurrente[]>([]);
  const [cargando, setCargando] = useState(false);
  const [form, setForm] = useState<BorradorRecurrente | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [borrarId, setBorrarId] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await fetch("/api/payment-recurrences", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setLista(json.data || []);
    } catch {
      showToast("error", "No se pudieron cargar los pagos recurrentes");
    } finally {
      setCargando(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!open) return;
    cargar();
    setError(null);
    setBorrarId(null);
    setForm(borradorInicial ? borradorVacio(borradorInicial) : null);
  }, [open, borradorInicial, cargar]);

  useEffect(() => {
    if (!open) return;
    const alEscape = (e: KeyboardEvent) => e.key === "Escape" && !form && onClose();
    window.addEventListener("keydown", alEscape);
    return () => window.removeEventListener("keydown", alEscape);
  }, [open, form, onClose]);

  if (!open) return null;

  const cambiar = (campo: keyof BorradorRecurrente, valor: any) =>
    setForm((f) => (f ? { ...f, [campo]: valor } : f));

  const guardar = async (p: BorradorRecurrente, mensaje: string) => {
    const body = { ...p, bancoDestino: armarBancoDestino(p) || p.bancoDestino };
    const res = await fetch(p.id ? `/api/payment-recurrences/${p.id}` : "/api/payment-recurrences", {
      method: p.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "No se pudo guardar");
    showToast("success", mensaje);
    await cargar();
  };

  const enviarFormulario = async () => {
    if (!form) return;
    setGuardando(true);
    setError(null);
    try {
      await guardar(form, form.id ? "Pago recurrente actualizado" : `"${form.proveedor}" ahora es recurrente`);
      setForm(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const alternarActivo = async (p: PagoRecurrente) => {
    try {
      await guardar({ ...p, activo: !p.activo }, p.activo ? `"${p.proveedor}" pausado` : `"${p.proveedor}" reactivado`);
    } catch (e: any) {
      showToast("error", e.message);
    }
  };

  const eliminar = async (p: PagoRecurrente) => {
    try {
      const res = await fetch(`/api/payment-recurrences/${p.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      showToast("success", `"${p.proveedor}" ya no es recurrente`);
      setBorrarId(null);
      await cargar();
    } catch {
      showToast("error", "No se pudo eliminar el pago recurrente");
    }
  };

  const usarProveedor = (s: ProveedorSugerido) =>
    setForm((f) =>
      f
        ? {
            ...f,
            proveedor: s.proveedor,
            banco: s.banco || f.banco,
            identificacion: s.identificacion,
            entidad_bancaria: s.entidad_bancaria,
            tipo_cuenta: s.tipo_cuenta,
            numero_cuenta: s.numero_cuenta,
            bancoDestino: s.bancoDestino,
            observaciones: s.observaciones || f.observaciones,
            valorFactura: s.valorFactura || f.valorFactura,
            retencion: s.retencion || f.retencion,
          }
        : f
    );

  const vistaPrevia = form ? proximaFecha(form) : null;

  return (
    <div className="fixed inset-0 z-[12000] grid place-items-center bg-black/40 p-4 hoja:p-0" onMouseDown={(e) => e.target === e.currentTarget && !form && onClose()}>
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg hoja:h-dvh hoja:max-h-none hoja:w-full hoja:max-w-none hoja:rounded-none hoja:border-0">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Repeat className="w-4 h-4 text-indigo-600" />
              {form ? (form.id ? "Editar pago recurrente" : "Nuevo pago recurrente") : "Pagos recurrentes"}
            </h3>
            {!form && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Al crear una sección se agregan solos los que vencen desde la sección anterior hasta la fecha de la nueva.
              </p>
            )}
          </div>
          <button onClick={form && !borradorInicial ? () => setForm(null) : onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded cursor-pointer area-tactil" aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>

        {form ? (
          <div className="px-5 py-4 overflow-auto space-y-4 text-sm hoja:min-h-0 hoja:flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className={labelCls}>Proveedor *</label>
                <ProveedorAutocompletar
                  value={form.proveedor}
                  onChange={(v) => cambiar("proveedor", v)}
                  onSelect={usarProveedor}
                  proveedores={proveedores}
                  formatCurrency={formatCurrency}
                  autoFocus={!form.proveedor}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Banco origen</label>
                <select value={form.banco} onChange={(e) => cambiar("banco", e.target.value)} className={inputCls}>
                  <option value="">Selecciona banco</option>
                  {form.banco && !banks.some((b) => b.name === form.banco) && <option value={form.banco}>{form.banco}</option>}
                  {banks.map((b) => (
                    <option key={b.id} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Identificación</label>
                <input value={form.identificacion} onChange={(e) => cambiar("identificacion", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Entidad bancaria</label>
                <input value={form.entidad_bancaria} onChange={(e) => cambiar("entidad_bancaria", e.target.value)} className={inputCls} />
              </div>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <div>
                  <label className={labelCls}>Tipo</label>
                  <select value={form.tipo_cuenta} onChange={(e) => cambiar("tipo_cuenta", e.target.value)} className={inputCls}>
                    <option value="">—</option>
                    <option value="Ahorros">Ahorros</option>
                    <option value="Corriente">Corriente</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Número de cuenta</label>
                  <input value={form.numero_cuenta} onChange={(e) => cambiar("numero_cuenta", e.target.value)} className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Valor factura</label>
                <input
                  inputMode="numeric"
                  value={form.valorFactura || ""}
                  onChange={(e) => cambiar("valorFactura", Number(e.target.value.replace(/[^0-9]/g, "")) || 0)}
                  className={`${inputCls} text-right tabular-nums`}
                  placeholder="0"
                />
              </div>
              <div>
                <label className={labelCls}>Retención</label>
                <input
                  inputMode="numeric"
                  value={form.retencion || ""}
                  onChange={(e) => cambiar("retencion", Number(e.target.value.replace(/[^0-9]/g, "")) || 0)}
                  className={`${inputCls} text-right tabular-nums`}
                  placeholder="0"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Observaciones</label>
                <input value={form.observaciones} onChange={(e) => cambiar("observaciones", e.target.value)} className={inputCls} placeholder="Ej. Arriendo bodega" />
              </div>
            </div>

            <fieldset className="rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 p-3">
              <legend className="px-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5" /> Cuándo se repite
              </legend>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className={labelCls}>Frecuencia</label>
                  <select
                    value={form.frecuencia}
                    onChange={(e) => {
                      const frecuencia = e.target.value as Frecuencia;
                      setForm((f) =>
                        f
                          ? {
                              ...f,
                              frecuencia,
                              dia: frecuencia === "semanal" ? 1 : frecuencia === "quincenal" ? 15 : Math.min(f.dia, 31),
                              dia2: frecuencia === "quincenal" ? 30 : f.dia2,
                            }
                          : f
                      );
                    }}
                    className={inputCls}
                  >
                    <option value="mensual">Mensual</option>
                    <option value="quincenal">Quincenal</option>
                    <option value="semanal">Semanal</option>
                  </select>
                </div>
                {form.frecuencia === "semanal" ? (
                  <div>
                    <label className={labelCls}>Día</label>
                    <select value={form.dia} onChange={(e) => cambiar("dia", Number(e.target.value))} className={inputCls}>
                      {DIAS_SEMANA.map((d, i) => (
                        <option key={d} value={i + 1}>{d[0].toUpperCase() + d.slice(1)}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className={form.frecuencia === "quincenal" ? "grid grid-cols-2 gap-2" : ""}>
                    <div>
                      <label className={labelCls}>{form.frecuencia === "quincenal" ? "Día 1" : "Día del mes"}</label>
                      <input type="number" min={1} max={31} value={form.dia} onChange={(e) => cambiar("dia", Number(e.target.value))} className={inputCls} />
                    </div>
                    {form.frecuencia === "quincenal" && (
                      <div>
                        <label className={labelCls}>Día 2</label>
                        <input type="number" min={1} max={31} value={form.dia2 ?? 30} onChange={(e) => cambiar("dia2", Number(e.target.value))} className={inputCls} />
                      </div>
                    )}
                  </div>
                )}
                <div>
                  <label className={labelCls}>Desde</label>
                  <input type="date" value={form.fechaInicio} onChange={(e) => cambiar("fechaInicio", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Hasta (opcional)</label>
                  <input type="date" value={form.fechaFin ?? ""} onChange={(e) => cambiar("fechaFin", e.target.value || null)} className={inputCls} />
                </div>
              </div>
              <p className="mt-2 text-xs text-indigo-800 dark:text-indigo-200">
                {describirRegla(form)}
                {form.frecuencia !== "semanal" && " (si el mes es más corto, el último día)"}
                {vistaPrevia && <> · Próximo vencimiento: <strong>{formatoFecha(vistaPrevia)}</strong></>}
                {form.valorFactura > 0 && <> · Valor final {formatCurrency(form.valorFactura - (form.retencion || 0))}</>}
              </p>
            </fieldset>

            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 pointer-coarse:min-h-11">
              <input type="checkbox" checked={form.activo} onChange={(e) => cambiar("activo", e.target.checked)} className="h-4 w-4 pointer-coarse:size-5" />
              Activo
            </label>

            {error && <div className="text-sm text-red-600 dark:text-red-400">{error}</div>}

            <div className="flex justify-end gap-2 pt-1 hoja:sticky hoja:bottom-0 hoja:-mx-5 hoja:-mb-4 hoja:px-5 hoja:py-3 hoja:border-t hoja:border-gray-200 dark:hoja:border-gray-700 hoja:bg-white dark:hoja:bg-gray-900">
              <button
                onClick={borradorInicial ? onClose : () => setForm(null)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer pointer-coarse:min-h-11"
              >
                Cancelar
              </button>
              <button
                onClick={enviarFormulario}
                disabled={guardando || !form.proveedor.trim()}
                className="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11"
              >
                {guardando ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            {cargando && lista.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-gray-500">Cargando…</div>
            ) : lista.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                Aún no hay pagos recurrentes. Crea uno aquí o usa el botón <Repeat className="inline w-3.5 h-3.5" /> de una fila.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800 text-xs text-gray-600 dark:text-gray-400 sticky top-0">
                  <tr>
                    <th className="px-4 py-2 text-left font-semibold">Proveedor</th>
                    <th className="px-3 py-2 text-left font-semibold">Se repite</th>
                    <th className="px-3 py-2 text-left font-semibold">Próximo</th>
                    <th className="px-3 py-2 text-right font-semibold">Valor final</th>
                    <th className="px-3 py-2 text-center font-semibold">Activo</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {lista.map((p) => {
                    const proxima = proximaFecha(p);
                    return (
                      <tr key={p.id} className={p.activo ? "" : "opacity-50"}>
                        <td className="px-4 py-2">
                          <div className="font-medium text-gray-900 dark:text-gray-100">{p.proveedor}</div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate max-w-[260px]">
                            {resumenCuenta(p) || "Sin datos bancarios"}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-700 dark:text-gray-300">{describirRegla(p)}</td>
                        <td className="px-3 py-2 text-xs text-gray-700 dark:text-gray-300 tabular-nums">
                          {proxima ? formatoFecha(proxima) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatCurrency(p.valorFactura - p.retencion)}</td>
                        <td className="px-3 py-2 text-center pointer-coarse:relative">
                          <input id={"recurrente-activo-" + p.id} type="checkbox" checked={p.activo} onChange={() => alternarActivo(p)} className="h-4 w-4 cursor-pointer pointer-coarse:size-5" aria-label="Activo" />
                          <label htmlFor={"recurrente-activo-" + p.id} aria-hidden="true" className="hidden pointer-coarse:absolute pointer-coarse:inset-0 pointer-coarse:block" />
                        </td>
                        <td className="px-3 py-2">
                          {borrarId === p.id ? (
                            <div className="flex items-center gap-1 justify-end text-xs whitespace-nowrap">
                              <span className="text-gray-600 dark:text-gray-400">¿Eliminar?</span>
                              <button onClick={() => eliminar(p)} className="px-2 py-0.5 bg-red-600 text-white rounded cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3">Sí</button>
                              <button onClick={() => setBorrarId(null)} className="px-2 py-0.5 border rounded cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3">No</button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 justify-end">
                              <button onClick={() => setForm(borradorVacio(p))} className="p-1 text-indigo-500 hover:text-indigo-700 rounded hover:bg-indigo-50 dark:hover:bg-indigo-900/30 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:flex pointer-coarse:flex-col pointer-coarse:items-center pointer-coarse:justify-center movil-md:flex movil-md:flex-col movil-md:items-center movil-md:gap-0.5" title="Editar" aria-label="Editar">
                                <Pencil className="w-3.5 h-3.5" />
                                <span className="hidden movil-md:block movil-md:text-[10px] movil-md:leading-none">Editar</span>
                              </button>
                              <button onClick={() => setBorrarId(p.id)} className="p-1 text-red-500 hover:text-red-700 rounded hover:bg-red-50 dark:hover:bg-red-900/30 cursor-pointer pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:flex pointer-coarse:flex-col pointer-coarse:items-center pointer-coarse:justify-center movil-md:flex movil-md:flex-col movil-md:items-center movil-md:gap-0.5" title="Eliminar" aria-label="Eliminar">
                                <Trash2 className="w-3.5 h-3.5" />
                                <span className="hidden movil-md:block movil-md:text-[10px] movil-md:leading-none">Eliminar</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {!form && (
          <div className="px-5 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center movil:gap-3">
            <span className="text-xs text-gray-500 dark:text-gray-400">
              En cada sección también puedes usar <Repeat className="inline w-3 h-3" /> para traer los que falten.
            </span>
            <button onClick={() => setForm(borradorVacio())} className="flex items-center gap-1 px-3 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 text-sm cursor-pointer pointer-coarse:min-h-11 movil:shrink-0">
              <Plus className="w-4 h-4" /> Nuevo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
