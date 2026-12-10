"use client";

import React, { useCallback, useState } from "react";
import { FileCheck2, Loader2, SearchX } from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import type { InformeAprobado } from "@/lib/informes-aprobados/tipos";
import DetalleInforme from "./informesAprobados/components/DetalleInforme";
import FiltrosInformes from "./informesAprobados/components/FiltrosInformes";
import ListaInformes from "./informesAprobados/components/ListaInformes";
import Paginacion from "./informesAprobados/components/Paginacion";
import { useInformesAprobados } from "./informesAprobados/hooks/useInformesAprobados";

function cuantos(n: number): string {
  return `${n} ${n === 1 ? "informe aprobado" : "informes aprobados"}`;
}

export default function InformesAprobados() {
  const {
    filtros,
    cambiarFiltros,
    quitarFiltros,
    hayFiltros,
    setPagina,
    cambiarTamano,
    datos,
    loading,
    error,
    recargar,
    marcarEnviado,
    guardandoEnvio,
    errorEnvio,
    cerrarErrorEnvio,
  } = useInformesAprobados();
  const { getRutaModulo } = usePermissions();
  const [cotizacionEnUrl, setCotizacionEnUrl] = useRegistroUrl("archivos");
  const [archivoEnUrl, setArchivoEnUrl] = useRegistroUrl("archivo");
  const [inicial, setInicial] = useState<InformeAprobado | null>(null);

  const abrir = (informe: InformeAprobado) => {
    setInicial(informe);
    setArchivoEnUrl(null);
    setCotizacionEnUrl(informe.cotizacion);
  };

  const cerrar = useCallback(() => {
    setCotizacionEnUrl(null);
    setArchivoEnUrl(null);
    setInicial(null);
  }, [setCotizacionEnUrl, setArchivoEnUrl]);

  return (
    <div className="space-y-4">
      <FiltrosInformes
        filtros={filtros}
        cambiarFiltros={cambiarFiltros}
        quitarFiltros={quitarFiltros}
        hayFiltros={hayFiltros}
        aprobadores={datos?.aprobadores ?? []}
        tipos={datos?.tipos ?? []}
        loading={loading}
        onActualizar={recargar}
      />

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      )}

      {errorEnvio && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <span>{errorEnvio}</span>
          <button type="button" onClick={cerrarErrorEnvio} className="font-medium hover:underline cursor-pointer">
            Cerrar
          </button>
        </div>
      )}

      {!datos ? (
        !error && (
          <div className="flex flex-col items-center justify-center py-16">
            <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Cargando informes aprobados…</p>
          </div>
        )
      ) : datos.informes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            {datos.totalGeneral === 0 ? <FileCheck2 className="h-5 w-5" /> : <SearchX className="h-5 w-5" />}
          </div>
          {datos.totalGeneral === 0 ? (
            <>
              <p className="text-base font-medium text-foreground">Todavía no hay informes aprobados</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Aparecen aquí cuando alguien pulsa «Confirmar informes» en {getRutaModulo("calendario-contabilidad")}.
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-medium text-foreground">Ningún informe coincide con estos filtros</p>
              <button
                type="button"
                onClick={quitarFiltros}
                className="mt-2 text-sm font-medium text-primary hover:underline cursor-pointer"
              >
                Quitar filtros
              </button>
            </>
          )}
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                {hayFiltros ? `${datos.total} de ${cuantos(datos.totalGeneral)}` : cuantos(datos.totalGeneral)}
              </span>
              <span className="text-emerald-700 dark:text-emerald-300">
                {" "}· {datos.enviados} {datos.enviados === 1 ? "enviado" : "enviados"}
              </span>
              <span className="max-sm:hidden movil-md:hidden"> · del más reciente al más antiguo · clic derecho en una fila para marcarla</span>
            </p>
            {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
          <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
            <ListaInformes
              informes={datos.informes}
              onAbrir={abrir}
              onEnviado={marcarEnviado}
              guardandoEnvio={guardandoEnvio}
            />
          </div>
          <Paginacion
            pagina={datos.pagina}
            total={datos.total}
            tamano={datos.tamano}
            loading={loading}
            onPagina={setPagina}
            onTamano={cambiarTamano}
          />
        </section>
      )}

      {cotizacionEnUrl && (
        <DetalleInforme
          key={cotizacionEnUrl}
          cotizacion={cotizacionEnUrl}
          inicial={inicial?.cotizacion === cotizacionEnUrl ? inicial : null}
          archivo={archivoEnUrl}
          onArchivo={setArchivoEnUrl}
          onCerrar={cerrar}
        />
      )}
    </div>
  );
}
