"use client";

import React from "react";
import { ExternalLink, FileCheck2, Loader2, RefreshCw, Search } from "lucide-react";
import type { FormularioHv } from "@/lib/hojas-vida/tipos";
import { inputClass, selectClass } from "../../agendaLogistica/inventario/components/formStyles";
import { botonSecundario, etiquetaClass } from "../../agendaLogistica/rutas/components/ui";
import { fechaHoraLarga } from "../utils";
import { FILTROS_ENVIOS_HV, useEnviosHv } from "./useHojasVida";

export default function Diligenciadas({ activa, formularios }: { activa: boolean; formularios: FormularioHv[] }) {
  const { filtros, setFiltros, envios, limite, loading, error, recargar } = useEnviosHv(activa);
  const hayFiltros = JSON.stringify(filtros) !== JSON.stringify(FILTROS_ENVIOS_HV);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_10rem_10rem_auto]">
          <div>
            <label className={etiquetaClass} htmlFor="hvd-q">Buscar</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input id="hvd-q" value={filtros.q} onChange={(e) => setFiltros((p) => ({ ...p, q: e.target.value }))} className={inputClass + " pl-8"} placeholder="COT, cliente o prestador" />
            </div>
          </div>
          <div>
            <label className={etiquetaClass} htmlFor="hvd-f">Hoja de vida</label>
            <select id="hvd-f" value={filtros.formulario} onChange={(e) => setFiltros((p) => ({ ...p, formulario: e.target.value }))} className={selectClass}>
              <option value="">Todas</option>
              {formularios.map((f) => <option key={f.id} value={f.id}>{f.titulo}</option>)}
            </select>
          </div>
          <div>
            <label className={etiquetaClass} htmlFor="hvd-desde">Desde</label>
            <input id="hvd-desde" type="date" value={filtros.desde} onChange={(e) => setFiltros((p) => ({ ...p, desde: e.target.value }))} className={inputClass} />
          </div>
          <div>
            <label className={etiquetaClass} htmlFor="hvd-hasta">Hasta</label>
            <input id="hvd-hasta" type="date" value={filtros.hasta} onChange={(e) => setFiltros((p) => ({ ...p, hasta: e.target.value }))} className={inputClass} />
          </div>
          <button type="button" onClick={recargar} disabled={loading} className={`${botonSecundario} pointer-coarse:h-11`}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </button>
        </div>
        {hayFiltros && (
          <button type="button" onClick={() => setFiltros(FILTROS_ENVIOS_HV)} className="mt-3 text-sm font-medium text-primary hover:underline cursor-pointer pointer-coarse:min-h-11">
            Quitar filtros
          </button>
        )}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">{error}</div>
      ) : loading && envios.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Cargando…</p>
        </div>
      ) : envios.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <p className="text-base font-medium text-foreground">{hayFiltros ? "Nada coincide con estos filtros" : "Todavía no hay hojas de vida diligenciadas"}</p>
          <p className="mt-1 text-sm text-muted-foreground">Cuando un prestador envíe una, aparece aquí y en los informes de su COT.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card movil-md:border-0 movil-md:bg-transparent">
          <table className="w-full text-sm tabla-tarjetas">
            <thead className="bg-muted/50 text-left text-[13px] text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Enviada</th>
                <th className="px-4 py-2.5 font-medium">COT</th>
                <th className="px-4 py-2.5 font-medium">Cliente</th>
                <th className="px-4 py-2.5 font-medium">Hoja de vida</th>
                <th className="px-4 py-2.5 font-medium">Diligenció</th>
                <th className="px-4 py-2.5 text-right font-medium">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {envios.map((e) => (
                <tr key={e.id} className="hover:bg-muted/30">
                  <td data-label="Enviada" className="whitespace-nowrap px-4 py-3 text-muted-foreground">{fechaHoraLarga(e.updatedAt ?? e.createdAt)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-foreground movil-md:order-first movil-md:text-base">{e.cot}</td>
                  <td data-label="Cliente" className="px-4 py-3 text-foreground">{e.cliente || "—"}</td>
                  <td data-label="Hoja de vida" className="px-4 py-3 text-foreground">{e.formularioTitulo}</td>
                  <td data-label="Diligenció" className="px-4 py-3 movil-md:grid! movil-md:grid-cols-[auto_minmax(0,1fr)] movil-md:gap-x-3">
                    <p className="text-foreground">{e.contactoNombre || "—"}</p>
                    <p className="text-[13px] text-muted-foreground movil-md:col-start-2">{e.contactoEmail}</p>
                  </td>
                  <td data-label="PDF" className="px-4 py-3 text-right">
                    {e.archivoUrl ? (
                      <a href={e.archivoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-primary hover:underline pointer-coarse:min-h-11">
                        <ExternalLink className="h-4 w-4" />
                        Ver PDF
                      </a>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {envios.length === limite && (
            <p className="border-t border-border px-4 py-2 text-[13px] text-muted-foreground">Mostrando las {limite} más recientes. Usa los filtros para acotar.</p>
          )}
        </div>
      )}
    </div>
  );
}
