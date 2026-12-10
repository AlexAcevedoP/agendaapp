"use client";

import React, { useId, useMemo, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { normalizarNombre, type PrestadorDotacion } from "@/lib/dotacion";
import {
  ETIQUETA_TIPO, MAX_NOTA_MOVIMIENTO, MOTIVOS, cambiosDeMovimiento, faltantes,
  type ArticuloInventario, type TipoMovimiento,
} from "@/lib/dotacion-inventario";
import { diaColombia } from "@/lib/hora-colombia";
import { inputClass, labelClass, selectClass } from "../../agendaLogistica/inventario/components/formStyles";
import { botonPrimario, botonTexto } from "../../agendaLogistica/rutas/components/ui";
import { Aviso, Modal } from "./comunes";

const AYUDA: Record<TipoMovimiento, string> = {
  entrada: "Cuántas unidades llegaron de cada variante.",
  salida: "Cuántas unidades salen de cada variante.",
  ajuste: "Lo que contaste en bodega. Deja vacías las variantes que no contaste.",
};

/** Registrar una entrada, una salida o un ajuste por conteo de un artículo. */
export default function MovimientoModal({
  articulo, tipo, prestadores, onClose, onGuardar,
}: {
  articulo: ArticuloInventario;
  tipo: TipoMovimiento;
  prestadores: PrestadorDotacion[];
  onClose: () => void;
  onGuardar: (datos: unknown) => Promise<void>;
}) {
  const id = useId();
  const motivos = Object.entries(MOTIVOS[tipo]);
  const [motivo, setMotivo] = useState(motivos[0][0]);
  const [fecha, setFecha] = useState(() => diaColombia(new Date()));
  const [nota, setNota] = useState("");
  const [dotacionId, setDotacionId] = useState<string>("");
  const [buscar, setBuscar] = useState("");
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pidePrestador = (tipo === "salida" && motivo === "entrega") || (tipo === "entrada" && motivo === "devolucion");
  const puedePrestador = tipo !== "ajuste";

  const opciones = useMemo(() => {
    const palabras = normalizarNombre(buscar).split(" ").filter(Boolean);
    return [...prestadores]
      .filter((p) => palabras.every((w) => normalizarNombre(p.nombre).includes(w)) || String(p.id) === dotacionId)
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, "es"));
  }, [prestadores, buscar, dotacionId]);

  const lineas = articulo.variantes.map((v) => ({ variante: v.nombre, cantidad: cantidades[v.nombre] ?? "" }));
  const numericas = lineas
    .filter((l) => tipo !== "ajuste" || l.cantidad !== "")
    .map((l) => ({ variante: l.variante, cantidad: Number(l.cantidad || 0) }));
  const cambios = cambiosDeMovimiento({ tipo, lineas: numericas }, articulo.existencias);
  const porVariante = new Map(cambios.map((c) => [c.variante, c.cantidad]));
  const noAlcanza = new Set(faltantes(cambios, articulo.existencias).map((f) => f.variante));
  const totalUnidades = cambios.reduce((s, c) => s + Math.abs(c.cantidad), 0);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (pidePrestador && !dotacionId) {
      setError(tipo === "salida" ? "Escoge a qué prestador se le entregó." : "Escoge qué prestador lo devolvió.");
      return;
    }
    if (cambios.length === 0) {
      setError(tipo === "ajuste" ? "Lo que contaste es igual a lo que ya había, o no escribiste nada." : "Escribe al menos una cantidad.");
      return;
    }
    if (noAlcanza.size > 0) {
      setError("Hay variantes donde quieres sacar más de lo que hay. Si en bodega hay más, primero haz un ajuste por conteo.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({
        tipo, motivo, fecha, nota: nota.trim(),
        dotacionId: puedePrestador && dotacionId ? Number(dotacionId) : null,
        lineas,
      });
    } catch (err: any) {
      setError(err?.message || "No se pudo registrar el movimiento.");
      setGuardando(false);
    }
  };

  return (
    <Modal
      titulo={`${ETIQUETA_TIPO[tipo]} · ${articulo.nombre}`}
      subtitulo={AYUDA[tipo]}
      onClose={onClose}
      bloqueado={guardando}
      ancho="max-w-xl"
      pie={
        <>
          <button type="button" onClick={onClose} disabled={guardando} className={`${botonTexto} max-sm:h-11 max-sm:w-full max-sm:justify-center`}>
            Cancelar
          </button>
          <button type="submit" form={`${id}-form`} disabled={guardando} className={`${botonPrimario} max-sm:order-first max-sm:h-11 max-sm:w-full`}>
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Registrar{totalUnidades > 0 ? ` (${totalUnidades})` : ""}
          </button>
        </>
      }
    >
      <form id={`${id}-form`} onSubmit={guardar} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor={`${id}-fecha`} className={labelClass}>Fecha</label>
            <input id={`${id}-fecha`} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={inputClass} />
          </div>
          {motivos.length > 1 && (
            <div>
              <label htmlFor={`${id}-motivo`} className={labelClass}>Motivo</label>
              <select id={`${id}-motivo`} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={selectClass}>
                {motivos.map(([clave, etiqueta]) => <option key={clave} value={clave}>{etiqueta}</option>)}
              </select>
            </div>
          )}
        </div>

        {puedePrestador && (
          <div>
            <label htmlFor={`${id}-prestador`} className={labelClass}>
              Prestador{pidePrestador ? "" : " (opcional)"}
            </label>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <input
                type="search"
                value={buscar}
                onChange={(e) => setBuscar(e.target.value)}
                placeholder="Buscar nombre…"
                aria-label="Buscar prestador"
                className={inputClass}
              />
              <select id={`${id}-prestador`} value={dotacionId} onChange={(e) => setDotacionId(e.target.value)} className={selectClass}>
                <option value="">{opciones.length === 0 ? "Nadie coincide" : "— Escoger —"}</option>
                {opciones.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}{p.activo ? "" : " (inactivo)"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="py-1.5 font-medium">Variante</th>
              <th className="w-16 py-1.5 text-right font-medium">Hay</th>
              <th className="w-24 py-1.5 text-center font-medium">{tipo === "ajuste" ? "Contado" : "Cantidad"}</th>
              <th className="w-20 py-1.5 text-right font-medium">Queda</th>
            </tr>
          </thead>
          <tbody>
            {articulo.variantes.map((v) => {
              const hay = articulo.existencias[v.nombre] ?? 0;
              const cambio = porVariante.get(v.nombre) ?? 0;
              const queda = hay + cambio;
              const falta = noAlcanza.has(v.nombre);
              return (
                <tr key={v.nombre} className="border-b border-border/60">
                  <td className="py-1 text-foreground">{v.nombre}</td>
                  <td className="py-1 text-right text-muted-foreground">{hay}</td>
                  <td className="px-1 py-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`${v.nombre}, ${tipo === "ajuste" ? "contado" : "cantidad"}`}
                      aria-invalid={falta || undefined}
                      value={cantidades[v.nombre] ?? ""}
                      onChange={(e) => setCantidades((c) => ({ ...c, [v.nombre]: e.target.value.replace(/\D/g, "").slice(0, 5) }))}
                      placeholder={tipo === "ajuste" ? "—" : "0"}
                      className={`${inputClass} h-8 text-center ${falta ? "border-rose-400 dark:border-rose-700" : ""}`}
                    />
                  </td>
                  <td
                    className={`py-1 text-right font-semibold ${
                      falta ? "text-rose-600 dark:text-rose-400" : cambio === 0 ? "text-muted-foreground" : "text-foreground"
                    }`}
                  >
                    {queda}
                    {tipo === "ajuste" && cambio !== 0 && (
                      <span className="ml-1 text-[11px] font-normal text-muted-foreground">({cambio > 0 ? "+" : ""}{cambio})</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div>
          <label htmlFor={`${id}-nota`} className={labelClass}>Nota (opcional)</label>
          <input
            id={`${id}-nota`}
            type="text"
            value={nota}
            maxLength={MAX_NOTA_MOVIMIENTO}
            onChange={(e) => setNota(e.target.value)}
            placeholder={tipo === "entrada" ? "Ej.: Factura 1234, proveedor" : tipo === "salida" ? "Ej.: Se rompió en el evento" : "Ej.: Conteo de fin de mes"}
            className={inputClass}
          />
        </div>
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </Modal>
  );
}
