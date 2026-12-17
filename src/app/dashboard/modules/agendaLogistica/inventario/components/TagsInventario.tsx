"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, Pencil, Trash2, History, Loader2, PackageOpen, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import Paginacion from "@/components/Paginacion";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { esTagUhf } from "@/lib/rfid";
import { MuestraColor } from "../../rutas/components/ColorCanasta";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS } from "../types/unidades";
import { selectClass } from "./formStyles";
import TagModal, { type ModoTag } from "./TagModal";

type EstadoTag = "uhf" | "antiguo" | "sin";

const ESTADOS_TAG: { valor: EstadoTag; label: string; badge: string }[] = [
  { valor: "uhf", label: "Tag UHF", badge: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  { valor: "antiguo", label: "Código antiguo", badge: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  { valor: "sin", label: "Sin tag", badge: "bg-muted text-muted-foreground" },
];

const estadoTag = (rfid?: string | null): EstadoTag => (!rfid ? "sin" : esTagUhf(rfid) ? "uhf" : "antiguo");

interface CambioRfid {
  id: string;
  unidadId: string;
  unidadNombre: string;
  rfidAnterior: string | null;
  rfidNuevo: string | null;
  usuario: string;
  fecha: string | null;
}

const formatoFecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" }) : "—";

// Alto de la tabla y del historial: en celular 65% de la pantalla; desde md, lo que queda bajo los filtros (mínimo 18rem).
// Clases literales: Tailwind no genera las que se arman con interpolación.
const ALTO_TABLA = "max-h-[65dvh] md:max-h-[max(18rem,calc(100dvh-24rem))]";
const ALTO_HISTORIAL = "max-h-80 lg:max-h-[max(18rem,calc(100dvh-24rem))]";

const botonAccion =
  "p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil disabled:opacity-40 disabled:cursor-not-allowed pointer-coarse:inline-flex pointer-coarse:h-11 pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:px-2.5";

interface TagsInventarioProps {
  unidades: UnidadEquipo[];
  loading: boolean;
}

export default function TagsInventario({ unidades, loading }: TagsInventarioProps) {
  const { toast } = useToast();
  const [busqueda, setBusqueda] = useEstadoSesion("tags:busqueda", "");
  const [filtroTipo, setFiltroTipo] = useEstadoSesion<"" | TipoActivo>("tags:tipo", "");
  const [filtroTag, setFiltroTag] = useEstadoSesion<"" | EstadoTag>("tags:estado", "");
  const [pagina, setPagina] = useEstadoSesion("tags:pagina", 1);
  const [tamano, setTamano] = useEstadoSesion("tags:tamano", 20);
  const tablaRef = useRef<HTMLDivElement>(null);

  const [accion, setAccion] = useState<{ modo: ModoTag; unidad: UnidadEquipo } | null>(null);
  const [unidadHistorial, setUnidadHistorial] = useState<UnidadEquipo | null>(null);
  const [cambios, setCambios] = useState<CambioRfid[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [versionHistorial, setVersionHistorial] = useState(0);
  const historialRef = useRef<HTMLElement>(null);

  // En pantallas grandes el historial ya está a la vista (no se mueve nada); en las demás va debajo de la tabla.
  const verHistorial = (u: UnidadEquipo | null) => {
    setUnidadHistorial(u);
    historialRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  // Cambiar un filtro vuelve a la página 1.
  const filtrar = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPagina(1);
  };

  // Las dadas de baja no se pueden etiquetar ni quitarles el tag: se ven en "Equipos por unidad".
  const vigentes = useMemo(() => unidades.filter((u) => u.estado !== "dado_de_baja"), [unidades]);

  const conteo = useMemo(() => {
    const c: Record<EstadoTag, number> = { uhf: 0, antiguo: 0, sin: 0 };
    for (const u of vigentes) c[estadoTag(u.rfid)]++;
    return c;
  }, [vigentes]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return vigentes.filter((u) => {
      if (filtroTipo && u.tipoActivo !== filtroTipo) return false;
      if (filtroTag && estadoTag(u.rfid) !== filtroTag) return false;
      if (q && ![u.nombre, u.rfid, u.grupo].filter(Boolean).join(" ").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [vigentes, busqueda, filtroTipo, filtroTag]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / tamano));
  const paginaActual = Math.min(pagina, paginas);
  const visibles = filtradas.slice((paginaActual - 1) * tamano, paginaActual * tamano);

  const irAPagina = (p: number) => {
    setPagina(p);
    const el = tablaRef.current;
    if (!el) return;
    el.scrollTop = 0;
    // Si el inicio de la lista quedó arriba de la pantalla, se vuelve a él.
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  };

  useEffect(() => {
    let vigente = true;
    setCargandoHistorial(true);
    setErrorHistorial(null);
    const q = unidadHistorial ? `?unidadId=${encodeURIComponent(unidadHistorial.id)}` : "";
    fetchPanel(`/api/inventario/rfid-historial${q}`)
      .then((res) => jsonOError<{ cambios: CambioRfid[] }>(res, "No se pudo cargar el historial."))
      .then((data) => vigente && setCambios(data.cambios))
      .catch((err) => vigente && setErrorHistorial(err?.message || "No se pudo cargar el historial."))
      .finally(() => vigente && setCargandoHistorial(false));
    return () => {
      vigente = false;
    };
  }, [unidadHistorial, versionHistorial]);

  const alTerminar = (mensaje: string) => {
    toast({ variant: "success", title: "Tag actualizado", description: mensaje });
    setVersionHistorial((v) => v + 1);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando unidades…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Edita o quita el tag RFID de cada unidad. Para etiquetar muchas seguidas usa{" "}
        <span className="font-medium text-foreground">Etiquetar equipos</span> en Equipos por unidad. Cada cambio queda en
        el{" "}
        <button type="button" onClick={() => verHistorial(null)} className="text-primary hover:underline cursor-pointer">
          historial
        </button>
        .
      </p>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => filtrar(setFiltroTag)("")}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer pointer-coarse:min-h-11 ${
            filtroTag === "" ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted"
          }`}
        >
          Todas · {vigentes.length}
        </button>
        {ESTADOS_TAG.map((e) => (
          <button
            key={e.valor}
            type="button"
            onClick={() => filtrar(setFiltroTag)(filtroTag === e.valor ? "" : e.valor)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer pointer-coarse:min-h-11 ${
              filtroTag === e.valor ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted"
            }`}
          >
            {e.label} · {conteo[e.valor]}
          </button>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30 pointer-coarse:h-11"
            placeholder="Buscar por nombre, tag o grupo…"
            value={busqueda}
            onChange={(e) => filtrar(setBusqueda)(e.target.value)}
          />
        </div>
        <select
          className={selectClass + " md:w-52"}
          value={filtroTipo}
          onChange={(e) => filtrar(setFiltroTipo)(e.target.value as "" | TipoActivo)}
        >
          <option value="">Todos los tipos</option>
          {TIPOS_ACTIVO.map((t) => (
            <option key={t} value={t}>{TIPO_ACTIVO_LABELS[t]}</option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
        <div className="lg:col-span-2 min-w-0">
        {filtradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
            <PackageOpen className="w-10 h-10 text-muted-foreground/50 mb-3" />
            <p className="text-sm font-medium text-foreground">Sin resultados con estos filtros</p>
          </div>
        ) : (
          <div className="border border-border rounded-xl overflow-hidden movil-md:border-0">
            {/* Scroll propio en todas las pantallas; overscroll-contain evita que al llegar al final arrastre la página. */}
            <div ref={tablaRef} className={`overflow-auto overscroll-contain scroll-mt-20 ${ALTO_TABLA}`}>
              <table className="w-full text-sm tabla-tarjetas">
                <thead className="sticky top-0 z-10 bg-card">
                  <tr className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
                    <th className="text-left font-medium px-4 py-3">Unidad</th>
                    <th className="text-left font-medium px-4 py-3">Tipo</th>
                    <th className="text-left font-medium px-4 py-3">Grupo</th>
                    <th className="text-left font-medium px-4 py-3">Tag</th>
                    <th className="text-right font-medium px-4 py-3">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((u) => {
                    const estado = ESTADOS_TAG.find((e) => e.valor === estadoTag(u.rfid))!;
                    return (
                      <tr key={u.id} className="border-t border-border">
                        <td className="px-4 py-3 font-medium text-foreground movil-md:text-base">
                          <MuestraColor nombreUnidad={u.nombre} className="mr-1.5" />
                          {u.nombre}
                        </td>
                        <td data-label="Tipo" className="px-4 py-3 whitespace-nowrap">{TIPO_ACTIVO_LABELS[u.tipoActivo]}</td>
                        <td data-label="Grupo" className="px-4 py-3 text-muted-foreground whitespace-nowrap">{u.grupo || "—"}</td>
                        <td data-label="Tag" className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {u.rfid && <code className="text-xs bg-muted px-1.5 py-0.5 rounded break-all">{u.rfid}</code>}
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${estado.badge}`}>
                              {estado.label}
                            </span>
                          </div>
                        </td>
                        <td data-label="" className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1 pointer-coarse:gap-2 movil-md:flex-wrap movil-md:justify-start">
                            <button
                              type="button"
                              onClick={() => setAccion({ modo: "editar", unidad: u })}
                              title={u.rfid ? "Cambiar tag" : "Asignar tag"}
                              aria-label={u.rfid ? "Cambiar tag" : "Asignar tag"}
                              className={botonAccion}
                            >
                              <Pencil className="w-4 h-4" />
                              <span className="hidden pointer-coarse:inline">{u.rfid ? "Cambiar" : "Asignar"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setAccion({ modo: "quitar", unidad: u })}
                              disabled={!u.rfid}
                              title="Quitar tag"
                              aria-label="Quitar tag"
                              className={botonAccion + " text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30"}
                            >
                              <Trash2 className="w-4 h-4" />
                              <span className="hidden pointer-coarse:inline">Quitar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => verHistorial(u)}
                              title="Ver historial de esta unidad"
                              aria-label="Ver historial de esta unidad"
                              className={botonAccion}
                            >
                              <History className="w-4 h-4" />
                              <span className="hidden pointer-coarse:inline">Historial</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginacion
              pagina={paginaActual}
              total={filtradas.length}
              tamano={tamano}
              loading={false}
              onPagina={irAPagina}
              onTamano={(t) => {
                setTamano(t);
                irAPagina(1);
              }}
            />
          </div>
        )}
        </div>

        <section ref={historialRef} className="border border-border rounded-xl scroll-mt-4 min-w-0">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <History className="w-4 h-4" />
              {unidadHistorial ? `Historial de ${unidadHistorial.nombre}` : "Últimos cambios de tags"}
            </h3>
            {unidadHistorial && (
              <button
                type="button"
                onClick={() => setUnidadHistorial(null)}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer pointer-coarse:min-h-11"
              >
                <X className="w-3.5 h-3.5" />
                Ver todos
              </button>
            )}
          </div>
          {cargandoHistorial ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-5 h-5 text-primary animate-spin" />
            </div>
          ) : errorHistorial ? (
            <p className="px-4 py-4 text-sm text-destructive">{errorHistorial}</p>
          ) : cambios.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">Sin cambios registrados.</p>
          ) : (
            <ul className={`divide-y divide-border overflow-y-auto ${ALTO_HISTORIAL}`}>
              {cambios.map((c) => (
                <li key={c.id} className="px-4 py-2.5 text-xs space-y-0.5">
                  <p className="text-foreground">
                    <span className="font-medium">{c.unidadNombre || "Unidad"}</span>
                    {": "}
                    <code className="bg-muted px-1 rounded break-all">{c.rfidAnterior ?? "sin tag"}</code>
                    {" → "}
                    <code className="bg-muted px-1 rounded break-all">{c.rfidNuevo ?? "sin tag"}</code>
                  </p>
                  <p className="text-muted-foreground">
                    {formatoFecha(c.fecha)} · {c.usuario || "—"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <TagModal
        modo={accion?.modo ?? null}
        unidad={accion?.unidad ?? null}
        onClose={() => setAccion(null)}
        onHecho={alTerminar}
      />
    </div>
  );
}
