"use client";

import React, { useId, useState } from "react";
import { Loader2, Plus, Save, Shirt, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  ETIQUETAS_REVISION, MAX_NOTAS_REVISION, TALLAS_INVENTARIO_CAMISAS, totalCamisas,
  type EtiquetaRevision, type ItemCamisas, type RevisionCamisas,
} from "@/lib/dotacion";
import { diaColombia } from "@/lib/hora-colombia";
import { inputClass, labelClass, selectClass } from "../../agendaLogistica/inventario/components/formStyles";
import { botonPrimario, botonSecundario, botonTexto } from "../../agendaLogistica/rutas/components/ui";
import { useCamisas } from "../hooks/useDotacion";
import { Aviso, Modal, TONO, chip } from "./comunes";

function fechaLarga(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
}

/** Los conteos de camisas que hay en bodega, por talla, y los pedidos que han llegado. */
export default function InventarioCamisas({ activa }: { activa: boolean }) {
  const { toast } = useToast();
  const { revisiones, loading, error, recargar, crear, eliminar } = useCamisas(activa);
  const [nueva, setNueva] = useState(false);
  const [eliminando, setEliminando] = useState<number | null>(null);

  const quitar = async (r: RevisionCamisas) => {
    if (!window.confirm(`¿Eliminar ${r.etiqueta === "Pedido" ? "el pedido" : "la revisión"} del ${fechaLarga(r.fecha)}?`)) return;
    setEliminando(r.id);
    try {
      await eliminar(r.id);
      toast({ variant: "success", title: "Revisión eliminada" });
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se eliminó", description: e?.message || "Intenta de nuevo." });
    } finally {
      setEliminando(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Cada revisión es un conteo de las camisas que hay en bodega, por talla. La más reciente es la existencia de hoy.
        </p>
        <button type="button" onClick={() => setNueva(true)} className={`${botonSecundario} max-sm:w-full`}>
          <Plus className="h-4 w-4" />
          Nueva revisión
        </button>
      </div>

      {error ? (
        <Aviso tono="rojo">
          {error}{" "}
          <button type="button" onClick={recargar} className="cursor-pointer font-medium underline">
            Reintentar
          </button>
        </Aviso>
      ) : loading && revisiones.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Cargando el inventario de camisas…</p>
        </div>
      ) : revisiones.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <Shirt className="h-5 w-5" />
          </div>
          <p className="text-base font-medium text-foreground">Todavía no hay revisiones de camisas</p>
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {revisiones.map((r, i) => (
            <li key={r.id} className="rounded-xl border border-border bg-background p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className={`${chip} ${r.etiqueta === "Pedido" ? TONO.gris : TONO.azul}`}>{r.etiqueta}</span>
                    {i === 0 && <span className={`${chip} ${TONO.verde}`}>La más reciente</span>}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-foreground">{fechaLarga(r.fecha)}</p>
                  {r.notas && <p className="mt-0.5 text-[13px] text-muted-foreground break-words">{r.notas}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => quitar(r)}
                  disabled={eliminando !== null}
                  aria-label={`Eliminar la revisión del ${fechaLarga(r.fecha)}`}
                  title="Eliminar"
                  className="inline-grid h-8 w-8 flex-shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 area-tactil"
                >
                  {eliminando === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </button>
              </div>
              <table className="mt-3 w-full text-[13px] tabular-nums">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-1 font-medium">Talla</th>
                    <th className="py-1 text-right font-medium">Nuevos</th>
                    <th className="py-1 text-right font-medium">Viejos</th>
                    <th className="py-1 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((item) => {
                    const total = item.nuevos + item.viejos;
                    return (
                      <tr key={item.talla} className={total === 0 ? "text-muted-foreground/60" : "text-foreground"}>
                        <td className="py-0.5">{item.talla}</td>
                        <td className="py-0.5 text-right">{item.nuevos}</td>
                        <td className="py-0.5 text-right">{item.viejos}</td>
                        <td className="py-0.5 text-right font-semibold">{total}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-semibold text-foreground">
                    <td className="pt-1.5">Total</td>
                    <td className="pt-1.5 text-right">{r.items.reduce((s, x) => s + x.nuevos, 0)}</td>
                    <td className="pt-1.5 text-right">{r.items.reduce((s, x) => s + x.viejos, 0)}</td>
                    <td className="pt-1.5 text-right">{totalCamisas(r.items)}</td>
                  </tr>
                </tfoot>
              </table>
              {r.creado_por_nombre && (
                <p className="mt-2 text-[12px] text-muted-foreground">Registró {r.creado_por_nombre}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {nueva && (
        <NuevaRevisionModal
          onClose={() => setNueva(false)}
          onGuardar={async (datos) => {
            await crear(datos);
            setNueva(false);
            toast({ variant: "success", title: "Revisión guardada" });
          }}
        />
      )}
    </div>
  );
}

function NuevaRevisionModal({
  onClose, onGuardar,
}: {
  onClose: () => void;
  onGuardar: (datos: { fecha: string; etiqueta: EtiquetaRevision; notas: string; items: ItemCamisas[] }) => Promise<void>;
}) {
  const id = useId();
  const [fecha, setFecha] = useState(() => diaColombia(new Date()));
  const [etiqueta, setEtiqueta] = useState<EtiquetaRevision>("Revisión");
  const [notas, setNotas] = useState("");
  const [cantidades, setCantidades] = useState<Record<string, { nuevos: string; viejos: string }>>(() =>
    Object.fromEntries(TALLAS_INVENTARIO_CAMISAS.map((t) => [t, { nuevos: "", viejos: "" }]))
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const items: ItemCamisas[] = TALLAS_INVENTARIO_CAMISAS.map((talla) => ({
    talla,
    nuevos: Number(cantidades[talla].nuevos || 0),
    viejos: Number(cantidades[talla].viejos || 0),
  }));
  const total = totalCamisas(items);

  const poner = (talla: string, campo: "nuevos" | "viejos", valor: string) =>
    setCantidades((c) => ({ ...c, [talla]: { ...c[talla], [campo]: valor.replace(/\D/g, "").slice(0, 4) } }));

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!fecha) {
      setError("Escoge la fecha de la revisión.");
      return;
    }
    if (total === 0) {
      setError("Escribe al menos una cantidad.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await onGuardar({ fecha, etiqueta, notas: notas.trim(), items });
    } catch (err: any) {
      setError(err?.message || "No se pudo guardar la revisión.");
      setGuardando(false);
    }
  };

  return (
    <Modal
      titulo="Nueva revisión de camisas"
      subtitulo="Cuántas camisas hay de cada talla"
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
            Guardar revisión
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
          <div>
            <label htmlFor={`${id}-etiqueta`} className={labelClass}>Tipo</label>
            <select
              id={`${id}-etiqueta`}
              value={etiqueta}
              onChange={(e) => setEtiqueta(e.target.value as EtiquetaRevision)}
              className={selectClass}
            >
              {ETIQUETAS_REVISION.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-notas`} className={labelClass}>Notas (opcional)</label>
          <input
            id={`${id}-notas`}
            type="text"
            value={notas}
            maxLength={MAX_NOTAS_REVISION}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej.: HOMBRE L (XL) AZUL"
            className={inputClass}
          />
        </div>
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <th className="py-1.5 font-medium">Talla</th>
              <th className="w-24 py-1.5 text-center font-medium">Nuevos</th>
              <th className="w-24 py-1.5 text-center font-medium">Viejos</th>
              <th className="w-16 py-1.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.talla} className="border-b border-border/60">
                <td className="py-1 text-foreground">{item.talla}</td>
                {(["nuevos", "viejos"] as const).map((campo) => (
                  <td key={campo} className="px-1 py-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={`${item.talla}, ${campo}`}
                      value={cantidades[item.talla][campo]}
                      onChange={(e) => poner(item.talla, campo, e.target.value)}
                      placeholder="0"
                      className={`${inputClass} h-8 text-center`}
                    />
                  </td>
                ))}
                <td className="py-1 text-right font-semibold text-foreground">{item.nuevos + item.viejos}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-foreground">
              <td className="pt-2" colSpan={3}>Total de camisas</td>
              <td className="pt-2 text-right">{total}</td>
            </tr>
          </tfoot>
        </table>
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </Modal>
  );
}
