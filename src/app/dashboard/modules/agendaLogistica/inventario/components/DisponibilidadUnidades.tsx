"use client";

import React, { useMemo } from "react";
import { Barcode, Ghost, PackageX, AlertTriangle, Loader2 } from "lucide-react";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS } from "../types/unidades";

interface DisponibilidadUnidadesProps {
  unidades: UnidadEquipo[];
  loading: boolean;
  onVerTipo?: (tipo: TipoActivo) => void;
}

interface GrupoTipo {
  tipo: TipoActivo;
  total: number;
  activas: number;
  fantasmas: number;
  dadasDeBaja: number;
  enRevision: number;
}

function colorBarra(pct: number): string {
  if (pct <= 15) return "bg-red-500";
  if (pct <= 40) return "bg-amber-500";
  return "bg-green-500";
}

export default function DisponibilidadUnidades({ unidades, loading, onVerTipo }: DisponibilidadUnidadesProps) {
  const grupos = useMemo<GrupoTipo[]>(() => {
    const map = new Map<TipoActivo, GrupoTipo>();
    for (const u of unidades) {
      const g = map.get(u.tipoActivo) || {
        tipo: u.tipoActivo,
        total: 0,
        activas: 0,
        fantasmas: 0,
        dadasDeBaja: 0,
        enRevision: 0,
      };
      g.total++;
      if (u.estado === "activo") g.activas++;
      else if (u.estado === "fantasma") g.fantasmas++;
      else if (u.estado === "dado_de_baja") g.dadasDeBaja++;
      if (u.requiereRevision) g.enRevision++;
      map.set(u.tipoActivo, g);
    }
    return TIPOS_ACTIVO.filter((t) => map.has(t)).map((t) => map.get(t)!);
  }, [unidades]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando disponibilidad…</p>
      </div>
    );
  }

  if (grupos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
        <Barcode className="w-10 h-10 text-muted-foreground/50 mb-3" />
        <p className="text-sm font-medium text-foreground">Sin unidades registradas</p>
        <p className="text-xs text-muted-foreground mt-1">
          Importa el Excel o crea unidades en la pestaña &quot;Equipos por unidad&quot;.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {grupos.map((g) => {
        const pct = g.total > 0 ? Math.round((g.activas / g.total) * 100) : 0;
        return (
          <button
            key={g.tipo}
            type="button"
            onClick={onVerTipo ? () => onVerTipo(g.tipo) : undefined}
            title={onVerTipo ? "Ver estas unidades en la tabla" : undefined}
            className={`text-left border border-border rounded-xl bg-card p-5 space-y-3 transition-colors ${
              onVerTipo ? "hover:border-primary/50 hover:bg-muted/30 cursor-pointer" : "cursor-default"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Barcode className="w-4 h-4 text-primary" />
                {TIPO_ACTIVO_LABELS[g.tipo]}
              </h3>
              <div className="text-right shrink-0">
                <p className="text-xl font-bold text-foreground">
                  {g.activas}
                  <span className="text-sm font-normal text-muted-foreground">/{g.total}</span>
                </p>
                <p className="text-[11px] text-muted-foreground">activas</p>
              </div>
            </div>

            <div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${colorBarra(pct)}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">{pct}% activas</p>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              {g.fantasmas > 0 && (
                <span className="inline-flex items-center gap-1 text-violet-600 dark:text-violet-400">
                  <Ghost className="w-3 h-3" /> {g.fantasmas} fantasma(s)
                </span>
              )}
              {g.dadasDeBaja > 0 && (
                <span className="inline-flex items-center gap-1">
                  <PackageX className="w-3 h-3" /> {g.dadasDeBaja} de baja
                </span>
              )}
              {g.enRevision > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="w-3 h-3" /> {g.enRevision} en revisión
                </span>
              )}
              {g.fantasmas === 0 && g.dadasDeBaja === 0 && g.enRevision === 0 && (
                <span>Todas operativas</span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
