"use client";

import React, { useMemo, useState } from "react";
import { Archive, ArchiveRestore, ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Loader2, Pencil, Undo2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import type { PrestadorDotacion } from "@/lib/dotacion";
import {
  ETIQUETA_TIPO, MOTIVOS, TIPOS_MOVIMIENTO, existenciaTotal, variantesBajas,
  type ArticuloInventario, type DatosArticulo, type MovimientoInventario, type TipoMovimiento,
} from "@/lib/dotacion-inventario";
import { botonSecundario, botonTexto } from "../../agendaLogistica/rutas/components/ui";
import { useMovimientosInventario } from "../hooks/useDotacion";
import ArticuloModal from "./ArticuloModal";
import { Aviso, TONO, chip } from "./comunes";
import MovimientoModal from "./MovimientoModal";

function fechaCorta(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

const TONO_TIPO: Record<TipoMovimiento, string> = { entrada: TONO.verde, salida: TONO.azul, ajuste: TONO.ambar };

/**
 * Un artículo de inventario: cuánto hay de cada variante, los avisos de
 * mínimo y el historial de entradas, salidas y ajustes.
 */
export default function InventarioArticulo({
  articulo, prestadores, onActualizar, onCambio, onEditarPrestador,
}: {
  articulo: ArticuloInventario;
  prestadores: PrestadorDotacion[];
  onActualizar: (datos: DatosArticulo | { archivado: boolean }) => Promise<void>;
  /** Hubo un movimiento: hay que volver a pedir las existencias. */
  onCambio: () => Promise<void>;
  onEditarPrestador: (dotacionId: number) => void;
}) {
  const { toast } = useToast();
  const { movimientos, loading, error, recargar, registrar, anular } = useMovimientosInventario(articulo.id);
  const [moviendo, setMoviendo] = useState<TipoMovimiento | null>(null);
  const [editando, setEditando] = useState(false);
  const [archivando, setArchivando] = useState(false);
  const [anulando, setAnulando] = useState<number | null>(null);
  const [filtro, setFiltro] = useState<TipoMovimiento | "todos">("todos");
  const [verAnulados, setVerAnulados] = useState(false);

  const total = existenciaTotal(articulo);
  const bajas = variantesBajas(articulo);
  const bajasSet = new Set(bajas.map((v) => v.nombre));

  const visibles = useMemo(
    () => movimientos.filter((m) => (filtro === "todos" || m.tipo === filtro) && (verAnulados || !m.anulado)),
    [movimientos, filtro, verAnulados]
  );
  const anulados = movimientos.filter((m) => m.anulado).length;

  // Entregado a cada prestador (salidas por entrega menos devoluciones), para saber quién tiene qué.
  const entregados = useMemo(() => {
    const por = new Map<number, { nombre: string; unidades: number }>();
    for (const m of movimientos) {
      if (m.anulado || !m.dotacionId) continue;
      const signo = m.tipo === "salida" && m.motivo === "entrega" ? 1 : m.tipo === "entrada" && m.motivo === "devolucion" ? -1 : 0;
      if (!signo) continue;
      const actual = por.get(m.dotacionId) ?? { nombre: m.personaNombre ?? `#${m.dotacionId}`, unidades: 0 };
      actual.unidades += signo * Math.abs(m.cantidad);
      por.set(m.dotacionId, actual);
    }
    return [...por.entries()].filter(([, v]) => v.unidades > 0).sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, "es"));
  }, [movimientos]);

  const archivar = async () => {
    const accion = articulo.archivado ? "restaurar" : "archivar";
    if (!articulo.archivado && !window.confirm(`¿Archivar «${articulo.nombre}»? Deja de verse en las pestañas, pero su historial se conserva y se puede restaurar.`)) return;
    setArchivando(true);
    try {
      await onActualizar({ archivado: !articulo.archivado });
      toast({ variant: "success", title: articulo.archivado ? "Artículo restaurado" : "Artículo archivado" });
    } catch (e: any) {
      toast({ variant: "destructive", title: `No se pudo ${accion}`, description: e?.message || "Intenta de nuevo." });
    } finally {
      setArchivando(false);
    }
  };

  const quitar = async (m: MovimientoInventario) => {
    if (!window.confirm(`¿Anular ${ETIQUETA_TIPO[m.tipo].toLowerCase()} de ${Math.abs(m.cantidad)} «${m.variante}» del ${fechaCorta(m.fecha)}?`)) return;
    setAnulando(m.id);
    try {
      await anular(m.id);
      await onCambio();
      toast({ variant: "success", title: "Movimiento anulado" });
    } catch (e: any) {
      toast({ variant: "destructive", title: "No se anuló", description: e?.message || "Intenta de nuevo." });
    } finally {
      setAnulando(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-foreground">
            {articulo.nombre}
            {articulo.archivado && <span className={`${chip} ${TONO.gris}`}>Archivado</span>}
          </h3>
          {articulo.descripcion && <p className="mt-0.5 text-sm text-muted-foreground break-words">{articulo.descripcion}</p>}
        </div>
        <div className="flex flex-wrap gap-2 max-sm:w-full">
          <button type="button" onClick={() => setEditando(true)} className={botonTexto}>
            <Pencil className="h-4 w-4" />
            Editar
          </button>
          <button type="button" onClick={archivar} disabled={archivando} className={botonTexto}>
            {archivando ? <Loader2 className="h-4 w-4 animate-spin" /> : articulo.archivado ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            {articulo.archivado ? "Restaurar" : "Archivar"}
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        <Cifra etiqueta="Existencia" valor={String(total)} />
        <Cifra
          etiqueta="Bajo el mínimo"
          valor={String(bajas.length)}
          tono={bajas.length > 0 ? "text-rose-700 dark:text-rose-400" : undefined}
        />
        <Cifra etiqueta="Entregadas" valor={String(entregados.reduce((s, [, v]) => s + v.unidades, 0))} tono="text-sky-700 dark:text-sky-300" />
      </dl>

      {bajas.length > 0 && (
        <Aviso>
          Hay que pedir más de <strong className="font-semibold">{bajas.map((v) => v.nombre).join(", ")}</strong>: está en el
          mínimo o por debajo.
        </Aviso>
      )}

      {!articulo.archivado && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMoviendo("entrada")} className={`${botonSecundario} max-sm:flex-1`}>
            <ArrowDownToLine className="h-4 w-4 text-emerald-600" />
            Entrada
          </button>
          <button type="button" onClick={() => setMoviendo("salida")} disabled={total <= 0} className={`${botonSecundario} max-sm:flex-1`}>
            <ArrowUpFromLine className="h-4 w-4 text-sky-600" />
            Salida
          </button>
          <button type="button" onClick={() => setMoviendo("ajuste")} className={`${botonSecundario} max-sm:flex-1`}>
            <ClipboardCheck className="h-4 w-4 text-amber-600" />
            Ajuste<span className="max-sm:hidden"> por conteo</span>
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section aria-label="Existencia por variante" className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm tabular-nums">
              <thead className="bg-muted/40">
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Variante</th>
                  <th className="px-3 py-2 text-right font-medium">Hay</th>
                  <th className="px-3 py-2 text-right font-medium">Mínimo</th>
                </tr>
              </thead>
              <tbody>
                {articulo.variantes.map((v) => {
                  const hay = articulo.existencias[v.nombre] ?? 0;
                  const baja = bajasSet.has(v.nombre);
                  return (
                    <tr key={v.nombre} className="border-t border-border">
                      <td className="px-3 py-1.5 text-foreground">{v.nombre}</td>
                      <td className={`px-3 py-1.5 text-right font-semibold ${baja ? "text-rose-700 dark:text-rose-400" : hay === 0 ? "text-muted-foreground" : "text-foreground"}`}>
                        {hay}
                      </td>
                      <td className="px-3 py-1.5 text-right text-muted-foreground">{v.minimo || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-border bg-muted/20 font-semibold text-foreground">
                  <td className="px-3 py-2">Total</td>
                  <td className="px-3 py-2 text-right">{total}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {entregados.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-foreground">Quién tiene</h4>
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {entregados.map(([dotacionId, v]) => (
                  <li key={dotacionId} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
                    <button
                      type="button"
                      onClick={() => onEditarPrestador(dotacionId)}
                      className="min-w-0 cursor-pointer truncate text-left text-foreground hover:underline"
                    >
                      {v.nombre}
                    </button>
                    <span className="tabular-nums text-muted-foreground">{v.unidades}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section aria-label="Movimientos" className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="mr-auto text-sm font-semibold text-foreground">Movimientos</h4>
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5" role="group" aria-label="Filtrar movimientos">
              {(["todos", ...TIPOS_MOVIMIENTO] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFiltro(t)}
                  aria-pressed={filtro === t}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors area-tactil ${
                    filtro === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t === "todos" ? "Todos" : t === "ajuste" ? "Ajustes" : `${ETIQUETA_TIPO[t]}s`}
                </button>
              ))}
            </div>
            {anulados > 0 && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-muted-foreground pointer-coarse:min-h-11">
                <input type="checkbox" checked={verAnulados} onChange={(e) => setVerAnulados(e.target.checked)} />
                Ver anulados ({anulados})
              </label>
            )}
          </div>

          {error ? (
            <div className="mt-3">
              <Aviso tono="rojo">
                {error}{" "}
                <button type="button" onClick={recargar} className="cursor-pointer font-medium underline">Reintentar</button>
              </Aviso>
            </div>
          ) : loading && movimientos.length === 0 ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : visibles.length === 0 ? (
            <p className="mt-3 rounded-lg bg-muted/50 px-3 py-8 text-center text-sm text-muted-foreground">
              {movimientos.length === 0
                ? "Todavía no hay movimientos. Registra lo que hay en bodega con «Entrada» o «Ajuste por conteo»."
                : "Ningún movimiento con ese filtro."}
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
              {visibles.map((m) => (
                <li key={m.id} className={`flex items-start gap-3 px-3 py-2.5 ${m.anulado ? "opacity-55" : ""}`}>
                  <span
                    className={`mt-0.5 w-12 flex-shrink-0 text-right text-base font-semibold tabular-nums ${
                      m.anulado ? "line-through text-muted-foreground" : m.cantidad > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-sky-700 dark:text-sky-300"
                    }`}
                  >
                    {m.cantidad > 0 ? "+" : ""}{m.cantidad}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm">
                      <span className="font-medium text-foreground">{m.variante}</span>
                      <span className={`${chip} ${TONO_TIPO[m.tipo]}`}>{MOTIVOS[m.tipo][m.motivo] ?? ETIQUETA_TIPO[m.tipo]}</span>
                      {m.anulado && <span className={`${chip} ${TONO.rojo}`}>Anulado</span>}
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted-foreground break-words">
                      {fechaCorta(m.fecha)}
                      {m.personaNombre && <> · {m.personaNombre}</>}
                      {m.conteo !== null && <> · contado {m.conteo}</>}
                      {m.creadoPorNombre && <> · registró {m.creadoPorNombre}</>}
                      {m.anulado && m.anuladoPorNombre && <> · anuló {m.anuladoPorNombre}</>}
                    </p>
                    {m.nota && <p className="mt-0.5 text-[13px] text-foreground/80 break-words">{m.nota}</p>}
                  </div>
                  {!m.anulado && (
                    <button
                      type="button"
                      onClick={() => quitar(m)}
                      disabled={anulando !== null}
                      aria-label="Anular movimiento"
                      title="Anular"
                      className="inline-grid h-8 w-8 flex-shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50 area-tactil"
                    >
                      {anulando === m.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {moviendo && (
        <MovimientoModal
          articulo={articulo}
          tipo={moviendo}
          prestadores={prestadores}
          onClose={() => setMoviendo(null)}
          onGuardar={async (datos) => {
            await registrar(datos);
            await onCambio();
            setMoviendo(null);
            toast({ variant: "success", title: moviendo === "ajuste" ? "Ajuste registrado" : `${ETIQUETA_TIPO[moviendo]} registrada` });
          }}
        />
      )}

      {editando && (
        <ArticuloModal
          articulo={articulo}
          onClose={() => setEditando(false)}
          onGuardar={async (datos) => {
            await onActualizar(datos);
            setEditando(false);
            toast({ variant: "success", title: "Artículo guardado" });
          }}
        />
      )}
    </div>
  );
}

function Cifra({ etiqueta, valor, tono = "text-foreground" }: { etiqueta: string; valor: string; tono?: string }) {
  return (
    <div className="rounded-lg border border-border bg-background px-4 py-3">
      <dt className="text-[12px] font-medium uppercase tracking-wider text-muted-foreground">{etiqueta}</dt>
      <dd className={`mt-0.5 text-2xl font-semibold tabular-nums ${tono}`}>{valor}</dd>
    </div>
  );
}
