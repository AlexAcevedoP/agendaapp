"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Pencil,
  Plus,
  PackageX,
  PackageOpen,
  RotateCcw,
  AlertTriangle,
  Loader2,
  Wrench,
  ScanLine,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { MuestraColor } from "../../rutas/components/ColorCanasta";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";
import { auth } from "@/lib/firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { useUnidades } from "../hooks/useUnidades";
import { darDeBajaUnidad, reactivarUnidad } from "../services/unidadesService";
import type { TipoActivo, UnidadEquipo, UnidadEstado } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS, UNIDAD_ESTADO_LABELS } from "../types/unidades";
import { selectClass } from "./formStyles";
import BajaUnidadModal from "./BajaUnidadModal";
import EtiquetarEquiposModal from "./EtiquetarEquiposModal";

const ESTADO_BADGE: Record<UnidadEstado, string> = {
  activo: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  fantasma: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  dado_de_baja: "bg-muted text-muted-foreground",
};

export interface FiltroUnidadesComando {
  estado?: "todos" | UnidadEstado;
  tipo?: "" | TipoActivo;
  soloRevision?: boolean;
  nonce: number;
}

interface UnidadesEquiposProps {
  filtroComando?: FiltroUnidadesComando | null;
  grupos: string[];
  pendientesPorUnidad: Map<string, number>;
  onNueva: () => void;
  onEditar: (unidad: UnidadEquipo) => void;
  onAbrirDetalle: (unidad: UnidadEquipo) => void;
}

export default function UnidadesEquipos({
  filtroComando,
  grupos,
  pendientesPorUnidad,
  onNueva,
  onEditar,
  onAbrirDetalle,
}: UnidadesEquiposProps) {
  const [user] = useAuthState(auth);
  const userEmail = user?.email || "desconocido";
  const { toast } = useToast();
  const { unidades, loading, error } = useUnidades();

  const [busqueda, setBusqueda] = useEstadoSesion("unidades:busqueda", "");
  const [filtroTipo, setFiltroTipo] = useEstadoSesion<"" | TipoActivo>("unidades:tipo", "");
  const [filtroEstado, setFiltroEstado] = useEstadoSesion<"todos" | UnidadEstado>("unidades:estado", "todos");
  const [filtroGrupo, setFiltroGrupo] = useEstadoSesion("unidades:grupo", "");
  const [soloRevision, setSoloRevision] = useEstadoSesion("unidades:soloRevision", false);

  const [unidadABaja, setUnidadABaja] = useState<UnidadEquipo | null>(null);
  const [etiquetando, setEtiquetando] = useState(false);

  React.useEffect(() => {
    if (!filtroComando) return;
    setFiltroEstado(filtroComando.estado ?? "todos");
    setFiltroTipo(filtroComando.tipo ?? "");
    setSoloRevision(!!filtroComando.soloRevision);
    setFiltroGrupo("");
    setBusqueda("");
  }, [filtroComando]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return unidades.filter((u) => {
      if (filtroTipo && u.tipoActivo !== filtroTipo) return false;
      if (filtroEstado !== "todos" && u.estado !== filtroEstado) return false;
      if (filtroGrupo && u.grupo !== filtroGrupo) return false;
      if (soloRevision && !u.requiereRevision) return false;
      if (q) {
        const texto = [u.nombre, u.nombreOriginal, u.rfid, u.idExterno, u.grupo]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [unidades, busqueda, filtroTipo, filtroEstado, filtroGrupo, soloRevision]);

  const handleBaja = async (motivo: string) => {
    if (!unidadABaja) return;
    await darDeBajaUnidad(unidadABaja.id, motivo, userEmail);
    toast({
      variant: "success",
      title: "Unidad dada de baja",
      description: `"${unidadABaja.nombre}" quedó marcada como dada de baja.`,
    });
  };

  const handleReactivar = async (u: UnidadEquipo) => {
    try {
      await reactivarUnidad(u.id);
      toast({
        variant: "success",
        title: "Unidad reactivada",
        description: `"${u.nombre}" vuelve a estar activa.`,
      });
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "No se pudo reactivar",
        description: err?.message || "Inténtalo de nuevo.",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando unidades…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-center">
        <p className="text-sm text-destructive">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Equipos para asambleas identificados individualmente (RFID). La baja es lógica: nada se borra.
        </p>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setEtiquetando(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11"
          >
            <ScanLine className="w-4 h-4" />
            Etiquetar equipos
          </button>
          <button
            type="button"
            onClick={onNueva}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shrink-0 pointer-coarse:min-h-11"
          >
            <Plus className="w-4 h-4" />
            Nueva unidad
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30 pointer-coarse:h-11"
            placeholder="Buscar por nombre o RFID…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <select
          className={selectClass + " md:w-52"}
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value as "" | TipoActivo)}
        >
          <option value="">Todos los tipos</option>
          {TIPOS_ACTIVO.map((t) => (
            <option key={t} value={t}>{TIPO_ACTIVO_LABELS[t]}</option>
          ))}
        </select>
        <select
          className={selectClass + " md:w-40"}
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value as "todos" | UnidadEstado)}
        >
          <option value="todos">Todos los estados</option>
          <option value="activo">Activas</option>
          <option value="fantasma">Fantasmas</option>
          <option value="dado_de_baja">Dadas de baja</option>
        </select>
        <select
          className={selectClass + " md:w-40"}
          value={filtroGrupo}
          onChange={(e) => setFiltroGrupo(e.target.value)}
        >
          <option value="">Todos los grupos</option>
          {grupos.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-sm text-foreground border border-input rounded-md px-3 h-9 cursor-pointer bg-background hover:bg-muted whitespace-nowrap pointer-coarse:h-11">
          <input
            type="checkbox"
            checked={soloRevision}
            onChange={(e) => setSoloRevision(e.target.checked)}
            className="accent-primary w-4 h-4"
          />
          Solo revisión
        </label>
      </div>

      {filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
          <PackageOpen className="w-10 h-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">
            {unidades.length === 0 ? "Aún no hay unidades registradas" : "Sin resultados con estos filtros"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {unidades.length === 0
              ? 'Crea la primera con "Nueva unidad" o ejecuta el script de importación del Excel.'
              : "Prueba cambiando la búsqueda o los filtros."}
          </p>
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden movil-md:border-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabla-tarjetas">
              <thead>
                <tr className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wide">
                  <th className="text-left font-medium px-4 py-3">Unidad</th>
                  <th className="text-left font-medium px-4 py-3">Tipo</th>
                  <th className="text-left font-medium px-4 py-3">Grupo</th>
                  <th className="text-left font-medium px-4 py-3">RFID</th>
                  <th className="text-center font-medium px-4 py-3">Estado</th>
                  <th className="text-center font-medium px-4 py-3">Revisión</th>
                  <th className="text-right font-medium px-4 py-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => onAbrirDetalle(u)}
                    className={`border-t border-border transition-colors hover:bg-muted/40 cursor-pointer ${
                      u.estado === "dado_de_baja" ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-4 py-3 movil-md:text-base">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAbrirDetalle(u);
                        }}
                        title="Ver ficha del equipo"
                        className="font-medium text-foreground text-left hover:underline cursor-pointer"
                      >
                        <MuestraColor nombreUnidad={u.nombre} className="mr-1.5" />
                        {u.nombre}
                      </button>
                      {(pendientesPorUnidad.get(u.id) ?? 0) > 0 && (
                        <span
                          title="Novedades por resolver"
                          className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-0.5 text-[10px] font-semibold align-middle"
                        >
                          <Wrench className="w-3 h-3" />
                          {pendientesPorUnidad.get(u.id)}
                          <span className="hidden pointer-coarse:inline">por resolver</span>
                        </span>
                      )}
                    </td>
                    <td data-label="Tipo" className="px-4 py-3">
                      <span className="inline-flex items-center rounded-full bg-secondary text-secondary-foreground px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
                        {TIPO_ACTIVO_LABELS[u.tipoActivo]}
                      </span>
                    </td>
                    <td data-label="Grupo" className="px-4 py-3 text-muted-foreground whitespace-nowrap">{u.grupo || "—"}</td>
                    <td data-label="RFID" className="px-4 py-3">
                      {u.rfid ? (
                        <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{u.rfid}</code>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td data-label="Estado" className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${ESTADO_BADGE[u.estado]}`}>
                        {UNIDAD_ESTADO_LABELS[u.estado]}
                      </span>
                    </td>
                    <td data-label="Revisión" className="px-4 py-3 text-center movil-md:flex-wrap">
                      {u.requiereRevision ? (
                        <>
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 cursor-help"
                            title={u.notaRevision || "Requiere revisión"}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            Revisar
                          </span>
                          {u.notaRevision && (
                            <span className="hidden pointer-coarse:block pointer-coarse:basis-full mt-1 text-xs text-muted-foreground">
                              {u.notaRevision}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </td>
                    <td data-label="" className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1 pointer-coarse:gap-2 movil-md:flex-wrap movil-md:justify-start">
                        <button
                          type="button"
                          onClick={() => onEditar(u)}
                          title="Editar unidad"
                          aria-label="Editar unidad"
                          className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil pointer-coarse:inline-flex pointer-coarse:h-11 pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:px-2.5"
                        >
                          <Pencil className="w-4 h-4" />
                          <span className="hidden pointer-coarse:inline">Editar</span>
                        </button>
                        {u.estado === "dado_de_baja" ? (
                          <button
                            type="button"
                            onClick={() => handleReactivar(u)}
                            title="Reactivar unidad"
                            aria-label="Reactivar unidad"
                            className="p-1.5 rounded-md hover:bg-green-100 dark:hover:bg-green-900/30 text-green-600 dark:text-green-400 cursor-pointer area-tactil pointer-coarse:inline-flex pointer-coarse:h-11 pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:px-2.5"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span className="hidden pointer-coarse:inline">Reactivar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setUnidadABaja(u)}
                            title="Dar de baja (lógica)"
                            aria-label="Dar de baja (lógica)"
                            className="p-1.5 rounded-md hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 cursor-pointer area-tactil pointer-coarse:inline-flex pointer-coarse:h-11 pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:px-2.5"
                          >
                            <PackageX className="w-4 h-4" />
                            <span className="hidden pointer-coarse:inline">Dar de baja</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-border bg-muted/30 text-xs text-muted-foreground movil-md:border-t-0 movil-md:bg-transparent movil-md:px-1">
            {filtradas.length} unidad(es) mostrada(s) de {unidades.length} en el inventario
          </div>
        </div>
      )}

      <BajaUnidadModal
        isOpen={!!unidadABaja}
        onClose={() => setUnidadABaja(null)}
        onConfirm={handleBaja}
        unidad={unidadABaja}
      />
      <EtiquetarEquiposModal isOpen={etiquetando} onClose={() => setEtiquetando(false)} unidades={unidades} />
    </div>
  );
}
