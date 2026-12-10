"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { History } from "lucide-react";

/** Proveedor usado antes, con los datos de su último pago (ver /api/payments/proveedores). */
export interface ProveedorSugerido {
  proveedor: string;
  banco: string;
  identificacion: string;
  entidad_bancaria: string;
  tipo_cuenta: string;
  numero_cuenta: string;
  bancoDestino: string;
  observaciones: string;
  valorFactura: number;
  retencion: number;
  fechaPago: string;
  usos: number;
}

export function normalizarProveedor(texto: string | null | undefined): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function buscarProveedor(lista: ProveedorSugerido[], texto: string): ProveedorSugerido | undefined {
  const n = normalizarProveedor(texto);
  return n ? lista.find((p) => normalizarProveedor(p.proveedor) === n) : undefined;
}

export function filtrarProveedores(lista: ProveedorSugerido[], texto: string, max = 8): ProveedorSugerido[] {
  const n = normalizarProveedor(texto);
  if (!n) return lista.slice(0, max);
  const empiezan: ProveedorSugerido[] = [];
  const contienen: ProveedorSugerido[] = [];
  for (const p of lista) {
    const np = normalizarProveedor(p.proveedor);
    if (np.startsWith(n)) empiezan.push(p);
    else if (np.includes(n)) contienen.push(p);
  }
  return [...empiezan, ...contienen].slice(0, max);
}

export function resumenCuenta(p: Pick<ProveedorSugerido, "bancoDestino" | "entidad_bancaria" | "tipo_cuenta" | "numero_cuenta">): string {
  if (p.bancoDestino) return p.bancoDestino;
  return [p.entidad_bancaria, p.tipo_cuenta && p.numero_cuenta ? `${p.tipo_cuenta} - ${p.numero_cuenta}` : p.numero_cuenta]
    .filter(Boolean)
    .join(" | ");
}

/** "Cc: 123 | Bancolombia | Ahorros - 456", el mismo formato que arma la celda Banco Destino. */
export function armarBancoDestino(d: { identificacion?: string; entidad_bancaria?: string; tipo_cuenta?: string; numero_cuenta?: string }): string {
  return [
    d.identificacion ? `Cc: ${d.identificacion}` : "",
    d.entidad_bancaria || "",
    d.tipo_cuenta && d.numero_cuenta ? `${d.tipo_cuenta} - ${d.numero_cuenta}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

interface FilaPago {
  proveedor: string;
  banco: string;
  identificacion: string;
  numero_cuenta: string;
  bancoDestino: string;
  observaciones: string;
  valorFactura: number;
  retencion: number;
}

/**
 * Qué campos de la fila llenar con el último pago del proveedor:
 * - Datos bancarios de destino: si la fila no tiene, o si se cambió a otro proveedor.
 * - Banco origen, observaciones y valores: solo si están vacíos (no pisa lo que ya se escribió).
 */
export function camposAutocompletados(fila: FilaPago, s: ProveedorSugerido): Record<string, string | number> {
  const u: Record<string, string | number> = {};
  const otroProveedor = !!fila.proveedor?.trim() && normalizarProveedor(fila.proveedor) !== normalizarProveedor(s.proveedor);
  const sinCuenta = !fila.numero_cuenta && !fila.bancoDestino && !fila.identificacion;
  const tieneCuenta = !!(s.numero_cuenta || s.bancoDestino || s.identificacion);
  if (tieneCuenta && (sinCuenta || otroProveedor)) {
    u.identificacion = s.identificacion;
    u.entidad_bancaria = s.entidad_bancaria;
    u.tipo_cuenta = s.tipo_cuenta;
    u.numero_cuenta = s.numero_cuenta;
    u.bancoDestino = s.bancoDestino || armarBancoDestino(s);
  }
  if (!fila.banco && s.banco) u.banco = s.banco;
  if (!fila.observaciones?.trim() && s.observaciones) u.observaciones = s.observaciones;
  if (!Number(fila.valorFactura) && s.valorFactura) {
    const retencion = Number(fila.retencion) || s.retencion || 0;
    u.valorFactura = s.valorFactura;
    if (!Number(fila.retencion) && s.retencion) u.retencion = s.retencion;
    u.valorFinal = s.valorFactura - retencion;
  }
  return u;
}

interface Props {
  value: string;
  onChange: (valor: string) => void;
  /** Se eligió una sugerencia (clic o Enter sobre la resaltada). */
  onSelect: (sugerencia: ProveedorSugerido) => void;
  /** Enter sin sugerencia resaltada, o salir del campo. */
  onCommit?: () => void;
  onCancel?: () => void;
  proveedores: ProveedorSugerido[];
  formatCurrency: (v: number) => string;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
}

export default function ProveedorAutocompletar({
  value,
  onChange,
  onSelect,
  onCommit,
  onCancel,
  proveedores,
  formatCurrency,
  autoFocus,
  placeholder = "Escribe el proveedor…",
  className = "",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const terminado = useRef(false);
  const [abierto, setAbierto] = useState(!!autoFocus);
  const [resaltado, setResaltado] = useState(-1);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const sugerencias = useMemo(() => filtrarProveedores(proveedores, value), [proveedores, value]);

  const visible = abierto && sugerencias.length > 0;

  useEffect(() => setResaltado(-1), [value]);

  useLayoutEffect(() => {
    if (!visible) return;
    const ubicar = () => {
      const r = inputRef.current?.getBoundingClientRect();
      if (r) setPos({ top: r.bottom + 4, left: r.left, width: Math.max(r.width, 320) });
    };
    ubicar();
    window.addEventListener("scroll", ubicar, true);
    window.addEventListener("resize", ubicar);
    return () => {
      window.removeEventListener("scroll", ubicar, true);
      window.removeEventListener("resize", ubicar);
    };
  }, [visible]);

  const elegir = (s: ProveedorSugerido) => {
    if (terminado.current) return;
    terminado.current = !!onCommit;
    setAbierto(false);
    onSelect(s);
  };

  const confirmar = () => {
    if (terminado.current || !onCommit) return;
    terminado.current = true;
    onCommit();
  };

  return (
    <>
      <input
        ref={inputRef}
        type="text"
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        aria-autocomplete="list"
        onChange={(e) => {
          onChange(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => {
          setAbierto(false);
          confirmar();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && sugerencias.length) {
            e.preventDefault();
            setAbierto(true);
            setResaltado((i) => (i + 1) % sugerencias.length);
          } else if (e.key === "ArrowUp" && sugerencias.length) {
            e.preventDefault();
            setResaltado((i) => (i <= 0 ? sugerencias.length - 1 : i - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (visible && resaltado >= 0) elegir(sugerencias[resaltado]);
            else confirmar();
          } else if (e.key === "Escape") {
            if (visible) {
              e.preventDefault();
              setAbierto(false);
            } else {
              terminado.current = true;
              onCancel?.();
            }
          }
        }}
        className={className}
      />
      {visible && pos &&
        createPortal(
          <ul
            role="listbox"
            style={{ position: "fixed", top: pos.top, left: pos.left, width: pos.width, zIndex: 13000 }}
            className="max-h-72 overflow-auto rounded-md movil-md:left-2! movil-md:right-2 movil-md:w-auto! movil-md:max-h-[45dvh] movil-md:overscroll-contain border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl py-1 text-sm"
          >
            <li className="px-3 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400 flex items-center gap-1">
              <History className="w-3 h-3" /> Autocompletar con el último pago
            </li>
            {sugerencias.map((s, i) => {
              const cuenta = resumenCuenta(s);
              return (
                <li
                  key={s.proveedor}
                  role="option"
                  aria-selected={i === resaltado}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    elegir(s);
                  }}
                  onMouseEnter={() => setResaltado(i)}
                  className={`px-3 py-1.5 cursor-pointer ${i === resaltado ? "bg-blue-50 dark:bg-blue-900/30" : ""} pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:flex-col pointer-coarse:justify-center`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-gray-900 dark:text-gray-100 truncate">{s.proveedor}</span>
                    {s.valorFactura > 0 && (
                      <span className="text-xs tabular-nums text-gray-600 dark:text-gray-300 shrink-0">
                        {formatCurrency(s.valorFactura)}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                    {cuenta || "Sin datos bancarios"}
                    {s.usos > 1 && <span className="ml-1 text-gray-400">· {s.usos} pagos</span>}
                  </div>
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </>
  );
}
