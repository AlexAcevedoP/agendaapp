"use client";

import React, { useMemo } from "react";
import { Barcode, AlertTriangle, Ghost, PackageX, Loader2, ArrowRight } from "lucide-react";
import type { TipoActivo, UnidadEquipo } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS } from "../types/unidades";
import { MuestraColor } from "../../rutas/components/ColorCanasta";

interface CatalogoUnidadesProps {
  unidades: UnidadEquipo[];
  loading: boolean;
  onVerTipo?: (tipo: TipoActivo) => void;
}

interface Referencia {
  nombre: string;
  total: number;
  activas: number;
  fantasmas: number;
  dadasDeBaja: number;
  enRevision: number;
}

interface GrupoTipo {
  tipo: TipoActivo;
  total: number;
  activas: number;
  referencias: Referencia[];
}

function referenciaBase(nombre: string): string {
  const s = nombre.trim();
  if (/^\d/.test(s)) return s.replace(/^\d{1,3}\s*/, "") || s;
  return s.replace(/\s*\d{1,3}$/, "") || s;
}

export default function CatalogoUnidades({ unidades, loading, onVerTipo }: CatalogoUnidadesProps) {
  const grupos = useMemo<GrupoTipo[]>(() => {
    const porTipo = new Map<TipoActivo, Map<string, Referencia>>();
    for (const u of unidades) {
      const refs = porTipo.get(u.tipoActivo) || new Map<string, Referencia>();
      const base = referenciaBase(u.nombre);
      const r = refs.get(base) || {
        nombre: base,
        total: 0,
        activas: 0,
        fantasmas: 0,
        dadasDeBaja: 0,
        enRevision: 0,
      };
      r.total++;
      if (u.estado === "activo") r.activas++;
      else if (u.estado === "fantasma") r.fantasmas++;
      else if (u.estado === "dado_de_baja") r.dadasDeBaja++;
      if (u.requiereRevision) r.enRevision++;
      refs.set(base, r);
      porTipo.set(u.tipoActivo, refs);
    }
    return TIPOS_ACTIVO.filter((t) => porTipo.has(t)).map((t) => {
      const referencias = Array.from(porTipo.get(t)!.values()).sort(
        (a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es")
      );
      return {
        tipo: t,
        total: referencias.reduce((acc, r) => acc + r.total, 0),
        activas: referencias.reduce((acc, r) => acc + r.activas, 0),
        referencias,
      };
    });
  }, [unidades]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando catálogo…</p>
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {grupos.map((g) => (
        <div key={g.tipo} className="border border-border rounded-xl bg-card p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Barcode className="w-4 h-4 text-primary" />
                {TIPO_ACTIVO_LABELS[g.tipo]}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {g.referencias.length} referencia(s) · {g.activas} de {g.total} activas
              </p>
            </div>
            {onVerTipo && (
              <button
                type="button"
                onClick={() => onVerTipo(g.tipo)}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline shrink-0 cursor-pointer area-tactil"
              >
                Ver unidades
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <table className="w-full text-sm tabla-tarjetas">
            <thead>
              <tr className="text-muted-foreground text-xs uppercase tracking-wide">
                <th className="text-left font-medium py-1.5">Referencia</th>
                <th className="text-center font-medium py-1.5 w-16">Total</th>
                <th className="text-center font-medium py-1.5 w-16">Activas</th>
                <th className="text-right font-medium py-1.5">Notas</th>
              </tr>
            </thead>
            <tbody>
              {g.referencias.map((r) => (
                <tr key={r.nombre} className="border-t border-border/60">
                  <td className="py-1.5 text-foreground movil-md:font-semibold">
                    <MuestraColor nombreUnidad={r.nombre} className="mr-1.5" />
                    {r.nombre}
                  </td>
                  <td data-label="Total" className="py-1.5 text-center font-semibold text-foreground">{r.total}</td>
                  <td data-label="Activas" className="py-1.5 text-center">
                    <span
                      className={`font-semibold ${
                        r.activas === 0
                          ? "text-red-600 dark:text-red-400"
                          : r.activas < r.total
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-green-600 dark:text-green-400"
                      }`}
                    >
                      {r.activas}
                    </span>
                  </td>
                  <td data-label="Notas" className="py-1.5">
                    <div className="flex items-center justify-end gap-2 text-[11px] text-muted-foreground movil-md:flex-wrap pointer-coarse:flex-wrap">
                      {r.fantasmas > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-violet-600 dark:text-violet-400" title="Fantasmas">
                          <Ghost className="w-3 h-3" /> {r.fantasmas}
                          <span className="hidden pointer-coarse:inline ml-0.5">fantasma(s)</span>
                        </span>
                      )}
                      {r.dadasDeBaja > 0 && (
                        <span className="inline-flex items-center gap-0.5" title="Dadas de baja">
                          <PackageX className="w-3 h-3" /> {r.dadasDeBaja}
                          <span className="hidden pointer-coarse:inline ml-0.5">de baja</span>
                        </span>
                      )}
                      {r.enRevision > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400" title="Requieren revisión">
                          <AlertTriangle className="w-3 h-3" /> {r.enRevision}
                          <span className="hidden pointer-coarse:inline ml-0.5">en revisión</span>
                        </span>
                      )}
                      {r.fantasmas === 0 && r.dadasDeBaja === 0 && r.enRevision === 0 && <span>—</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
