"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, ScanLine, Loader2, AlertTriangle, Truck, Wrench, Minus, Plus } from "lucide-react";
import { fetchPanel } from "@/lib/fetch-panel";
import { normalizarRfid } from "@/lib/rfid";
import { pitar } from "@/lib/sonido";
import {
  ADICIONALES_TULA,
  ADICIONAL_TULA_NOMBRES,
  MAX_ADICIONALES_TULA,
  adicionalesEditables,
  llevaAdicionales,
  type AdicionalTula,
  type ReservaEquipo,
} from "../types/reservas";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import type { TipoActivo } from "../types/unidades";
import { etiquetaCategoria, type NovedadEquipo } from "../types/novedades";
import { formatearRangoDiaKeys } from "../utils/fechasReserva";
import { MuestraColor } from "../../rutas/components/ColorCanasta";

interface UnidadLibre {
  id: string;
  nombre: string;
  rfid: string | null;
}

interface UnidadInventario {
  id: string;
  nombre: string;
  tipoActivo: string;
  estado: string;
  rfid: string | null;
}

type Extras = Record<AdicionalTula, number>;
type Evento = { id: number; tipo: "ok" | "aviso" | "error"; texto: string; veces: number };

interface LeerEquiposModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Líneas de la cotización que se pueden asignar (confirmadas o entregadas incompletas). */
  reservas: ReservaEquipo[];
  novedadesPorUnidad?: Map<string, NovedadEquipo[]>;
  /** Un PATCH por línea cambiada (mismo mecanismo que la asignación manual). */
  onGuardar: (reserva: ReservaEquipo, cambios: Record<string, any>) => Promise<void>;
  /** Se llama una vez al terminar de guardar (refrescar datos); recibe cuántas líneas se guardaron. */
  onTerminar: (guardadas: number) => Promise<void> | void;
}

const SIN_NOVEDADES: NovedadEquipo[] = [];
const CAMPOS_FICHA: [string, string][] = [
  ["extensiones", "Extensiones"],
  ["cable_xlr", "Cable XLR"],
  ["regleta_larga", "Regleta larga"],
  ["regleta_corta", "Regleta corta"],
];

const extrasDe = (r: ReservaEquipo): Extras => ({ extensiones: r.extensiones, cables: r.cables });
const mismoConjunto = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
const etiqueta = (tipo: string) => TIPO_ACTIVO_LABELS[tipo as TipoActivo] || tipo;

function textoFicha(campos: Record<string, string> | undefined): string | null {
  const partes = CAMPOS_FICHA.map(([k, nombre]) => [nombre, String(campos?.[k] ?? "").trim()] as const)
    .filter(([, v]) => v && v.toUpperCase() !== "N/A")
    .map(([nombre, v]) => `${nombre}: ${v}`);
  return partes.length ? partes.join(" · ") : null;
}

const CLASE_EVENTO = {
  ok: "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-100",
  aviso: "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100",
  error: "border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-100",
};

export default function LeerEquiposModal({
  isOpen,
  onClose,
  reservas,
  novedadesPorUnidad,
  onGuardar,
  onTerminar,
}: LeerEquiposModalProps) {
  const [libres, setLibres] = useState<Record<string, UnidadLibre[]>>({});
  const [inventario, setInventario] = useState<UnidadInventario[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const [extras, setExtras] = useState<Record<string, Extras>>({});
  const [base, setBase] = useState<Record<string, { ids: string[]; extras: Extras }>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [fichas, setFichas] = useState<Record<string, string | null>>({});
  const [guardando, setGuardando] = useState(false);
  const [perdioFoco, setPerdioFoco] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ultimo = useRef<string>("");
  const consecutivo = useRef(0);

  const novedadesDe = useCallback(
    (id: string) => novedadesPorUnidad?.get(id) ?? SIN_NOVEDADES,
    [novedadesPorUnidad]
  );

  // Carga inicial: unidades libres por línea + inventario completo (solo para dar mensajes claros).
  useEffect(() => {
    if (!isOpen || reservas.length === 0) return;
    let vivo = true;
    setSel(Object.fromEntries(reservas.map((r) => [r.id, r.unidadIds])));
    setExtras(Object.fromEntries(reservas.map((r) => [r.id, extrasDe(r)])));
    setBase(Object.fromEntries(reservas.map((r) => [r.id, { ids: r.unidadIds, extras: extrasDe(r) }])));
    setErrores({});
    setEventos([]);
    setFichas({});
    setErrorCarga(null);
    ultimo.current = "";
    setCargando(true);
    (async () => {
      try {
        const [porLinea, inv] = await Promise.all([
          Promise.all(
            reservas.map(async (r) => {
              const dias = r.diaKeys?.length ? r.diaKeys : r.diaKeyPrincipal ? [r.diaKeyPrincipal] : [];
              if (dias.length === 0) return [r.id, []] as const;
              const params = new URLSearchParams({
                dias: dias.join(","),
                tipo: r.tipoActivo,
                conUnidades: "1",
                excluirReserva: r.id,
              });
              const res = await fetch(`/api/inventario/disponibilidad?${params}`);
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data.error || "No se pudo consultar el inventario.");
              return [r.id, Array.isArray(data.unidadesLibres) ? data.unidadesLibres : []] as const;
            })
          ),
          fetchPanel("/api/inventario/unidades?estado=todos")
            .then((res) => (res.ok ? res.json() : null))
            .then((d) => (Array.isArray(d?.unidades) ? (d.unidades as UnidadInventario[]) : null))
            .catch(() => null),
        ]);
        if (!vivo) return;
        setLibres(Object.fromEntries(porLinea));
        setInventario(inv);
      } catch (err: any) {
        if (vivo) setErrorCarga(err?.message || "No se pudo consultar el inventario.");
      } finally {
        if (vivo) setCargando(false);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [isOpen, reservas]);

  useEffect(() => {
    if (isOpen && !cargando) inputRef.current?.focus();
  }, [isOpen, cargando]);

  const porRfid = useMemo(() => {
    const mapa = new Map<string, UnidadInventario>();
    for (const u of inventario ?? []) if (u.rfid) mapa.set(normalizarRfid(u.rfid), u);
    return mapa;
  }, [inventario]);

  const nombreDe = useCallback(
    (id: string) => {
      for (const r of reservas) {
        const n = libres[r.id]?.find((u) => u.id === id)?.nombre || r.unidadNombres[r.unidadIds.indexOf(id)];
        if (n) return n;
      }
      return inventario?.find((u) => u.id === id)?.nombre || "Un equipo";
    },
    [reservas, libres, inventario]
  );

  // Fichas de las tulas elegidas (una consulta por unidad, una sola vez).
  const idsTula = reservas.filter(llevaAdicionales).flatMap((r) => sel[r.id] ?? []);
  const clavesTula = idsTula.join(",");
  useEffect(() => {
    const pendientes = idsTula.filter((id) => !(id in fichas));
    if (pendientes.length === 0) return;
    setFichas((prev) => ({ ...prev, ...Object.fromEntries(pendientes.map((id) => [id, null])) }));
    pendientes.forEach(async (id) => {
      try {
        const res = await fetchPanel(`/api/inventario/unidades/${id}/ficha`);
        const data = await res.json().catch(() => ({}));
        setFichas((prev) => ({ ...prev, [id]: res.ok ? textoFicha(data?.ficha?.campos) : null }));
      } catch {}
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clavesTula]);

  const anotar = (tipo: Evento["tipo"], texto: string) => {
    pitar(tipo);
    setEventos((prev) => [{ id: Date.now() + Math.random(), tipo, texto, veces: 1 }, ...prev].slice(0, 6));
  };

  const procesar = (crudo: string) => {
    const codigo = normalizarRfid(crudo);
    if (!codigo) return;
    if (codigo === ultimo.current) {
      consecutivo.current++;
      setEventos((prev) => prev.map((e, i) => (i === 0 ? { ...e, veces: consecutivo.current + 1 } : e)));
      return;
    }
    ultimo.current = codigo;
    consecutivo.current = 0;

    const unidad: { id: string; nombre: string; tipoActivo: string; estado: string } | undefined =
      porRfid.get(codigo) ??
      reservas
        .flatMap((r) => (libres[r.id] ?? []).map((u) => ({ ...u, tipoActivo: r.tipoActivo, estado: "activo" })))
        .find((u) => normalizarRfid(u.rfid) === codigo);

    if (!unidad) return anotar("error", "Este tag no está registrado en Inventario");
    if (unidad.estado === "dado_de_baja") return anotar("error", `${unidad.nombre} está dada de baja`);
    if (unidad.estado !== "activo") return anotar("error", `${unidad.nombre} no está activa en bodega`);
    if (Object.values(sel).some((ids) => ids.includes(unidad.id)))
      return anotar("aviso", `${unidad.nombre} ya está en la lista`);

    const lineas = reservas.filter((r) => r.tipoActivo === unidad.tipoActivo);
    if (lineas.length === 0)
      return anotar("error", `${unidad.nombre}: esta cotización no lleva ${etiqueta(unidad.tipoActivo)}`);
    const aptas = lineas.filter((r) => libres[r.id]?.some((u) => u.id === unidad.id));
    if (aptas.length === 0) return anotar("error", `${unidad.nombre} no está libre esas fechas`);
    const destino = aptas.find((r) => (sel[r.id]?.length ?? 0) < r.cantidad);
    if (!destino)
      return anotar(
        "aviso",
        `La cotización pide ${aptas[0].cantidad} × ${etiqueta(unidad.tipoActivo)} y ya está completa. Quita una para cambiarla.`
      );

    const k = (sel[destino.id]?.length ?? 0) + 1;
    setSel((prev) => ({ ...prev, [destino.id]: [...(prev[destino.id] ?? []), unidad.id] }));
    setErrores((prev) => ({ ...prev, [destino.id]: "" }));
    const nov = novedadesDe(unidad.id).length > 0;
    anotar(
      nov ? "aviso" : "ok",
      `${unidad.nombre} → ${etiqueta(destino.tipoActivo)} (${k} de ${destino.cantidad})` +
        (nov ? `. Tiene novedades por resolver: ${destino.estado === "entregada" ? "revísalo cuando vuelva a bodega" : "revísalo antes de que salga o elige otro"}.` : "")
    );
  };

  const cambiada = (r: ReservaEquipo) => {
    const b = base[r.id];
    const e = extras[r.id];
    if (!b || !e) return false;
    return !mismoConjunto(sel[r.id] ?? [], b.ids) || ADICIONALES_TULA.some((c) => e[c] !== b.extras[c]);
  };

  const totalAsignados = reservas.reduce((n, r) => n + (sel[r.id]?.length ?? 0), 0);
  const totalPedidos = reservas.reduce((n, r) => n + r.cantidad, 0);
  const hayCambios = reservas.some(cambiada);

  const guardar = async () => {
    if (guardando) return;
    setGuardando(true);
    let fallos = 0;
    let guardadas = 0;
    for (const r of reservas.filter(cambiada)) {
      const cambios: Record<string, any> = {};
      if (!mismoConjunto(sel[r.id] ?? [], base[r.id].ids)) cambios.unidadIds = sel[r.id] ?? [];
      for (const c of ADICIONALES_TULA) if (extras[r.id][c] !== base[r.id].extras[c]) cambios[c] = extras[r.id][c];
      try {
        await onGuardar(r, cambios);
        guardadas++;
        setBase((prev) => ({ ...prev, [r.id]: { ids: sel[r.id] ?? [], extras: extras[r.id] } }));
        setErrores((prev) => ({ ...prev, [r.id]: "" }));
      } catch (err: any) {
        fallos++;
        setErrores((prev) => ({ ...prev, [r.id]: err?.message || "No se pudo guardar la asignación." }));
      }
    }
    try {
      await onTerminar(guardadas);
    } catch {}
    setGuardando(false);
    if (fallos === 0) onClose();
  };

  if (!isOpen || reservas.length === 0) return null;
  const principal = reservas[0];
  const conNovedad = Object.values(sel).flat().filter((id) => novedadesDe(id).length > 0);
  const salio = reservas.some((r) => r.estado === "entregada");

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={guardando ? undefined : onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl m-4 max-h-[calc(100dvh-2rem)] flex flex-col animate-in zoom-in-95 duration-200 movil:m-0 movil:max-w-none movil:h-dvh movil:max-h-none movil:rounded-none">
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-full bg-primary/10">
              <ScanLine className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-foreground">Leer equipos</h2>
              <p className="text-xs text-muted-foreground truncate">
                Cotización {principal.cotizacionId} ·{" "}
                {formatearRangoDiaKeys(principal.diaKeys, principal.diaKeyPrincipal)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            aria-label="Cerrar"
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {cargando ? (
            <div className="flex items-center gap-2 py-8 justify-center text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Buscando equipos libres para esas fechas…
            </div>
          ) : errorCarga ? (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
              {errorCarga}
            </div>
          ) : (
            <>
              <div>
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="none"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  disabled={guardando}
                  placeholder="Lee un tag con el lector…"
                  aria-label="Código RFID leído"
                  onFocus={() => setPerdioFoco(false)}
                  onBlur={() => setPerdioFoco(true)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    procesar(e.currentTarget.value);
                    e.currentTarget.value = "";
                  }}
                  className="w-full h-11 px-3 rounded-md border border-input bg-background text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => inputRef.current?.focus()}
                  className={`mt-2 w-full p-3 rounded-lg border text-sm font-medium cursor-pointer ${
                    perdioFoco
                      ? "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100"
                      : "border-green-300 dark:border-green-800 bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-200"
                  }`}
                >
                  {perdioFoco ? "Toca aquí para seguir leyendo" : "Listo para leer: acerca el lector al tag"}
                </button>
                {eventos.length > 0 && (
                  <ul className="mt-2 space-y-1.5" aria-live="polite">
                    {eventos.map((e) => (
                      <li key={e.id} className={`px-3 py-2 rounded-lg border text-sm ${CLASE_EVENTO[e.tipo]}`}>
                        {e.texto}
                        {e.veces > 1 && <span className="ml-1 font-semibold">×{e.veces}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {reservas.map((r) => {
                const ids = sel[r.id] ?? [];
                const ex = extras[r.id] ?? extrasDe(r);
                const completa = ids.length >= r.cantidad;
                return (
                  <section key={r.id} className="border border-border rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-foreground">
                        {etiqueta(r.tipoActivo)} {ids.length} de {r.cantidad}
                      </span>
                      {completa && <span className="text-xs text-emerald-600 dark:text-emerald-400">Completo</span>}
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full ${completa ? "bg-emerald-500" : "bg-primary"}`}
                        style={{ width: `${Math.min(100, (ids.length / Math.max(r.cantidad, 1)) * 100)}%` }}
                      />
                    </div>
                    {r.estado === "entregada" && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg border border-violet-200 dark:border-violet-900 bg-violet-50 dark:bg-violet-950/30 text-xs text-violet-900 dark:text-violet-100">
                        <Truck className="w-4 h-4 mt-0.5 shrink-0" />
                        <p>Este equipo ya salió de bodega. Lee las unidades que se llevaron para que quede registrado qué está afuera.</p>
                      </div>
                    )}
                    {ids.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {ids.map((id) => {
                          const nombre = nombreDe(id);
                          return (
                            <span
                              key={id}
                              className="inline-flex items-center gap-1 h-8 pl-2 pr-1 rounded-md text-xs border border-input bg-background pointer-coarse:h-11"
                            >
                              <MuestraColor nombreUnidad={nombre} className="mr-0.5" />
                              {nombre}
                              {novedadesDe(id).length > 0 && <Wrench className="w-3 h-3 text-amber-600" />}
                              <button
                                type="button"
                                disabled={guardando}
                                aria-label={`Quitar ${nombre}`}
                                onClick={() => setSel((prev) => ({ ...prev, [r.id]: prev[r.id].filter((x) => x !== id) }))}
                                className="h-6 w-6 grid place-items-center rounded hover:bg-muted text-muted-foreground cursor-pointer pointer-coarse:h-9 pointer-coarse:w-9"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {llevaAdicionales(r) && (
                      <div className="space-y-2 pt-1">
                        {ids.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            {ids.every((id) => !fichas[id])
                              ? "Su ficha no dice qué trae"
                              : ids
                                  .filter((id) => fichas[id])
                                  .map((id) => `${ids.length > 1 ? `${nombreDe(id)}: ` : ""}${fichas[id]}`)
                                  .map((t) => `Trae (según su ficha): ${t}`)
                                  .join(" | ")}
                          </p>
                        )}
                        {adicionalesEditables(r) && (
                          <div className="flex flex-wrap gap-3">
                            {ADICIONALES_TULA.map((clave) => (
                              <div key={clave} className="flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground">{ADICIONAL_TULA_NOMBRES[clave].titulo} extra</span>
                                <span className="inline-flex items-center rounded-md border border-input">
                                  <button
                                    type="button"
                                    aria-label={`Menos ${ADICIONAL_TULA_NOMBRES[clave].plural}`}
                                    disabled={guardando || ex[clave] <= 0}
                                    onClick={() => setExtras((p) => ({ ...p, [r.id]: { ...ex, [clave]: ex[clave] - 1 } }))}
                                    className="h-8 w-8 grid place-items-center hover:bg-muted disabled:opacity-40 cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="min-w-[1.75rem] text-center text-sm font-semibold tabular-nums">{ex[clave]}</span>
                                  <button
                                    type="button"
                                    aria-label={`Más ${ADICIONAL_TULA_NOMBRES[clave].plural}`}
                                    disabled={guardando || ex[clave] >= MAX_ADICIONALES_TULA}
                                    onClick={() => setExtras((p) => ({ ...p, [r.id]: { ...ex, [clave]: ex[clave] + 1 } }))}
                                    className="h-8 w-8 grid place-items-center hover:bg-muted disabled:opacity-40 cursor-pointer pointer-coarse:h-11 pointer-coarse:w-11"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {errores[r.id] && (
                      <div className="p-2.5 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
                        {errores[r.id]}
                      </div>
                    )}
                  </section>
                );
              })}

              {conNovedad.length > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-100">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>
                    {conNovedad.length === 1
                      ? `${nombreDe(conNovedad[0])} tiene novedades por resolver.`
                      : `${conNovedad.length} de los equipos elegidos tienen novedades por resolver.`}{" "}
                    {salio ? "Revísalo cuando vuelva a bodega." : "Revísalo antes de que salga o elige otro."}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-t border-border">
          <span className="text-sm text-muted-foreground">
            {totalAsignados} de {totalPedidos} equipos
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={guardando}
              className="px-4 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={guardar}
              disabled={guardando || cargando || !hayCambios}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer pointer-coarse:min-h-11"
            >
              {guardando && <Loader2 className="w-4 h-4 animate-spin" />}
              Guardar asignación ({totalAsignados})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
