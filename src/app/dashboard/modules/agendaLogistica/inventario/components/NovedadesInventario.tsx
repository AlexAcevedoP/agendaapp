"use client";

import React, { useMemo, useState } from "react";
import { Loader2, QrCode, RefreshCw, Search, Wrench } from "lucide-react";
import type { UnidadEquipo } from "../types/unidades";
import { TIPO_ACTIVO_LABELS } from "../types/unidades";
import { ORIGEN_NOVEDAD_LABELS, type NovedadEquipo, type OrigenNovedad } from "../types/novedades";
import { selectClass } from "./formStyles";
import NovedadTarjeta from "./NovedadTarjeta";

type Filtro = "por_resolver" | "resuelto" | "todas";

interface NovedadesInventarioProps {
  novedades: NovedadEquipo[];
  unidades: UnidadEquipo[];
  loading: boolean;
  error: string | null;
  recargar: () => Promise<void>;
  onAbrirUnidad: (unidad: UnidadEquipo) => void;
  onGestionar: (novedad: NovedadEquipo) => void;
}

export default function NovedadesInventario({
  novedades,
  unidades,
  loading,
  error,
  recargar,
  onAbrirUnidad,
  onGestionar,
}: NovedadesInventarioProps) {
  const [filtro, setFiltro] = useState<Filtro>("por_resolver");
  const [origen, setOrigen] = useState<"" | OrigenNovedad>("");
  const [busqueda, setBusqueda] = useState("");
  const [refrescando, setRefrescando] = useState(false);

  const porId = useMemo(() => new Map(unidades.map((u) => [u.id, u])), [unidades]);

  const conteo = useMemo(
    () => ({
      por_resolver: novedades.filter((n) => n.estado === "por_resolver").length,
      resuelto: novedades.filter((n) => n.estado === "resuelto").length,
      todas: novedades.length,
    }),
    [novedades]
  );

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return novedades.filter((n) => {
      if (filtro !== "todas" && n.estado !== filtro) return false;
      if (origen && n.origen !== origen) return false;
      if (q) {
        const u = porId.get(n.unidadId);
        const texto = [n.radicado, n.descripcion, n.operario, n.referencia, u?.nombre, u?.grupo, u?.rfid]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [novedades, filtro, origen, busqueda, porId]);

  const refrescar = async () => {
    setRefrescando(true);
    await recargar();
    setRefrescando(false);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando novedades…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground flex items-start gap-2">
          <QrCode className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            Quien tiene el equipo escanea su código QR y reporta sin iniciar sesión. Los reportes nuevos aparecen aquí
            solos. El QR de cada equipo está en su ficha.
          </span>
        </p>
        <button
          type="button"
          onClick={refrescar}
          disabled={refrescando}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer shrink-0 disabled:opacity-60 pointer-coarse:min-h-11"
        >
          <RefreshCw className={`w-4 h-4 ${refrescando ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-2 md:items-center">
        <div className="inline-flex rounded-lg border border-border bg-muted p-1 gap-1 self-start movil:flex movil:self-stretch">
          {(
            [
              ["por_resolver", "Por resolver"],
              ["resuelto", "Resueltas"],
              ["todas", "Todas"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFiltro(key)}
              aria-pressed={filtro === key}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium cursor-pointer transition-colors area-tactil movil:flex-1 movil:justify-center movil:px-2 ${
                filtro === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
              <span className="text-xs text-muted-foreground tabular-nums">{conteo[key]}</span>
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30 pointer-coarse:h-11"
            placeholder="Buscar radicado, equipo, grupo o descripción…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <select
          className={selectClass + " md:w-48"}
          value={origen}
          onChange={(e) => setOrigen(e.target.value as "" | OrigenNovedad)}
        >
          <option value="">Todos los orígenes</option>
          {(Object.keys(ORIGEN_NOVEDAD_LABELS) as OrigenNovedad[]).map((o) => (
            <option key={o} value={o}>{ORIGEN_NOVEDAD_LABELS[o]}</option>
          ))}
        </select>
      </div>

      {visibles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
          <Wrench className="w-10 h-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">
            {filtro === "por_resolver" && !busqueda && !origen ? "No hay novedades por resolver" : "Sin novedades con estos filtros"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
          {visibles.map((n) => {
            const u = porId.get(n.unidadId);
            return (
              <NovedadTarjeta
                key={n.id}
                novedad={n}
                equipo={{
                  nombre: u?.nombre ?? n.referencia ?? "Equipo sin unidad",
                  detalle: [u ? TIPO_ACTIVO_LABELS[u.tipoActivo] : null, u?.grupo].filter(Boolean).join(" · ") || undefined,
                  onAbrir: u ? () => onAbrirUnidad(u) : undefined,
                }}
                onGestionar={onGestionar}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
