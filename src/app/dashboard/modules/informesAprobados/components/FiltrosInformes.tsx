"use client";

import React from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  ENVIO_ENVIADOS,
  ENVIO_PENDIENTES,
  type AprobadorInformes,
  type FiltrosInformesAprobados,
} from "@/lib/informes-aprobados/tipos";
import { inputClass, selectClass } from "../../agendaLogistica/inventario/components/formStyles";
import { botonSecundarioCompacto, campoTactil, etiquetaClass } from "../../agendaLogistica/rutas/components/ui";
import { capitalizeFirst } from "../../calendarioComun/utils/eventos";
import { periodosRapidos } from "../utils";

interface FiltrosInformesProps {
  filtros: FiltrosInformesAprobados;
  cambiarFiltros: (cambio: Partial<FiltrosInformesAprobados>) => void;
  quitarFiltros: () => void;
  hayFiltros: boolean;
  aprobadores: AprobadorInformes[];
  tipos: string[];
  loading: boolean;
  onActualizar: () => void;
}

export default function FiltrosInformes({
  filtros,
  cambiarFiltros,
  quitarFiltros,
  hayFiltros,
  aprobadores,
  tipos,
  loading,
  onActualizar,
}: FiltrosInformesProps) {
  const periodos = periodosRapidos();

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="grid grid-cols-2 lg:grid-cols-7 gap-4 items-end">
        <div className="col-span-2">
          <label className={etiquetaClass} htmlFor="ia-q">Buscar</label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              id="ia-q"
              type="text"
              value={filtros.q}
              onChange={(e) => cambiarFiltros({ q: e.target.value })}
              className={`${inputClass} ${campoTactil} pl-8`}
              placeholder="Cotización, cliente, NIT o quien aprobó"
            />
          </div>
        </div>
        <div>
          <label className={etiquetaClass} htmlFor="ia-desde">Aprobados desde</label>
          <input
            id="ia-desde"
            type="date"
            value={filtros.desde}
            max={filtros.hasta || undefined}
            onChange={(e) => cambiarFiltros({ desde: e.target.value })}
            className={`${inputClass} ${campoTactil}`}
          />
        </div>
        <div>
          <label className={etiquetaClass} htmlFor="ia-hasta">Aprobados hasta</label>
          <input
            id="ia-hasta"
            type="date"
            value={filtros.hasta}
            min={filtros.desde || undefined}
            onChange={(e) => cambiarFiltros({ hasta: e.target.value })}
            className={`${inputClass} ${campoTactil}`}
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className={etiquetaClass} htmlFor="ia-aprobador">Aprobado por</label>
          <select
            id="ia-aprobador"
            value={filtros.aprobadoPor}
            onChange={(e) => cambiarFiltros({ aprobadoPor: e.target.value })}
            className={`${selectClass} ${campoTactil}`}
          >
            <option value="">Todos</option>
            {aprobadores.map((a) => (
              <option key={a.clave} value={a.clave}>
                {a.nombre} ({a.cantidad})
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className={etiquetaClass} htmlFor="ia-tipo">Tipo de servicio</label>
          <select
            id="ia-tipo"
            value={filtros.tipo}
            onChange={(e) => cambiarFiltros({ tipo: e.target.value })}
            className={`${selectClass} ${campoTactil}`}
          >
            <option value="">Todos</option>
            {tipos.map((t) => (
              <option key={t} value={t}>{capitalizeFirst(t)}</option>
            ))}
          </select>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className={etiquetaClass} htmlFor="ia-envio">Envío</label>
          <select
            id="ia-envio"
            value={filtros.envio}
            onChange={(e) => cambiarFiltros({ envio: e.target.value })}
            className={`${selectClass} ${campoTactil}`}
          >
            <option value="">Todos</option>
            <option value={ENVIO_PENDIENTES}>Sin enviar</option>
            <option value={ENVIO_ENVIADOS}>Enviados</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[13px] text-muted-foreground">Aprobados:</span>
          {periodos.map((p) => {
            const activo = filtros.desde === p.desde && filtros.hasta === p.hasta;
            return (
              <button
                key={p.etiqueta}
                type="button"
                aria-pressed={activo}
                onClick={() => cambiarFiltros(activo ? { desde: "", hasta: "" } : { desde: p.desde, hasta: p.hasta })}
                className={`rounded-full border px-2.5 py-1 text-[13px] cursor-pointer transition-colors pointer-coarse:min-h-11 pointer-coarse:px-3.5 ${
                  activo
                    ? "border-primary bg-primary/10 text-primary font-medium"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {p.etiqueta}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3">
          {hayFiltros && (
            <button
              type="button"
              onClick={quitarFiltros}
              className="text-sm font-medium text-primary hover:underline cursor-pointer pointer-coarse:min-h-11"
            >
              Quitar filtros
            </button>
          )}
          <button type="button" onClick={onActualizar} disabled={loading} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </button>
        </div>
      </div>
    </section>
  );
}
