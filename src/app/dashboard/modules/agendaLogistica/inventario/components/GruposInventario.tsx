"use client";

import React, { useMemo, useState } from "react";
import { Layers, Loader2, Pencil, Plus, Search, Trash2, X, PackagePlus, Inbox, QrCode, Wrench } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import type { UnidadEquipo } from "../types/unidades";
import { TIPOS_ACTIVO, TIPO_ACTIVO_LABELS, UNIDAD_ESTADO_LABELS } from "../types/unidades";
import { claveNombreGrupo, compararNombresGrupo, type GrupoInventario } from "../types/grupos";
import { TIPO_ACTIVO_ICONS } from "../utils/iconosTipoActivo";
import { actualizarGrupo, crearGrupo, eliminarGrupo } from "../services/fichasService";
import { imprimirEtiquetas } from "../utils/qrReporte";
import GrupoNombreModal from "./GrupoNombreModal";
import AgregarEquiposGrupoModal from "./AgregarEquiposGrupoModal";
import { MuestraColor } from "../../rutas/components/ColorCanasta";

interface GruposInventarioProps {
  unidades: UnidadEquipo[];
  loading: boolean;
  catalogo: GrupoInventario[];
  gruposLoading: boolean;
  gruposError: string | null;
  recargarGrupos: () => Promise<void>;
  pendientesPorUnidad: Map<string, number>;
  onAbrirUnidad: (unidad: UnidadEquipo) => void;
}

interface Tarjeta {
  clave: string;
  nombre: string;
  grupo: GrupoInventario | null;
  unidades: UnidadEquipo[];
}

const ESTADO_PUNTO = {
  activo: "",
  fantasma: "text-violet-600 dark:text-violet-400",
  dado_de_baja: "text-muted-foreground line-through",
} as const;

const ORDEN_TIPO = new Map(TIPOS_ACTIVO.map((t, i) => [t, i]));
function ordenKit(a: UnidadEquipo, b: UnidadEquipo) {
  const t = (ORDEN_TIPO.get(a.tipoActivo) ?? 0) - (ORDEN_TIPO.get(b.tipoActivo) ?? 0);
  if (t) return t;
  return (a.numero ?? Number.MAX_SAFE_INTEGER) - (b.numero ?? Number.MAX_SAFE_INTEGER) || a.nombre.localeCompare(b.nombre, "es");
}

export default function GruposInventario({
  unidades,
  loading,
  catalogo,
  gruposLoading,
  gruposError,
  recargarGrupos,
  pendientesPorUnidad,
  onAbrirUnidad,
}: GruposInventarioProps) {
  const { toast } = useToast();
  const [busqueda, setBusqueda] = useState("");
  const [creando, setCreando] = useState(false);
  const [renombrando, setRenombrando] = useState<GrupoInventario | null>(null);
  const [agregandoA, setAgregandoA] = useState<GrupoInventario | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const { tarjetas, sinGrupo } = useMemo(() => {
    const porClave = new Map<string, Tarjeta>();
    for (const g of catalogo) {
      porClave.set(claveNombreGrupo(g.nombre), { clave: claveNombreGrupo(g.nombre), nombre: g.nombre, grupo: g, unidades: [] });
    }
    const sueltas: UnidadEquipo[] = [];
    for (const u of unidades) {
      if (!u.grupo) {
        sueltas.push(u);
        continue;
      }
      const clave = claveNombreGrupo(u.grupo);
      const t = porClave.get(clave) ?? { clave, nombre: u.grupo, grupo: null, unidades: [] };
      t.unidades.push(u);
      porClave.set(clave, t);
    }
    const lista = Array.from(porClave.values()).sort((a, b) => compararNombresGrupo(a.nombre, b.nombre));
    for (const t of lista) t.unidades.sort(ordenKit);
    return { tarjetas: lista, sinGrupo: sueltas.sort(ordenKit) };
  }, [catalogo, unidades]);

  const q = busqueda.trim().toLowerCase();
  const coincide = (t: Tarjeta) =>
    !q ||
    t.nombre.toLowerCase().includes(q) ||
    t.unidades.some((u) => [u.nombre, u.rfid].filter(Boolean).join(" ").toLowerCase().includes(q));
  const visibles = tarjetas.filter(coincide);
  const conEquipos = visibles.filter((t) => t.unidades.length > 0);
  const vacios = visibles.filter((t) => t.unidades.length === 0);

  const ejecutar = async (clave: string, accion: () => Promise<void>, exito: string) => {
    setOcupado(clave);
    try {
      await accion();
      toast({ variant: "success", title: exito });
    } catch (err: any) {
      toast({ variant: "destructive", title: "No se pudo completar", description: err?.message || "Inténtalo de nuevo." });
    } finally {
      setOcupado(null);
    }
  };

  const quitar = (t: Tarjeta, u: UnidadEquipo) =>
    t.grupo &&
    ejecutar(`quitar:${u.id}`, () => actualizarGrupo(t.grupo!.id, { quitar: [u.id] }).then(() => {}), `"${u.nombre}" salió de ${t.nombre}`);

  const eliminar = (g: GrupoInventario) =>
    ejecutar(`eliminar:${g.id}`, () => eliminarGrupo(g.id).then(recargarGrupos), `Grupo "${g.nombre}" eliminado`);

  const imprimirQr = async (t: Tarjeta) => {
    try {
      await imprimirEtiquetas(t.unidades, `Etiquetas QR · ${t.nombre}`);
    } catch (err: any) {
      toast({ variant: "destructive", title: "No se pudo abrir la impresión", description: err?.message });
    }
  };

  const alCatalogo = (t: Tarjeta) =>
    ejecutar(`catalogo:${t.clave}`, () => crearGrupo(t.nombre).then(recargarGrupos), `"${t.nombre}" quedó en el catálogo`);

  if (loading || gruposLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Cargando grupos…</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Cada grupo es el kit que sale junto a una asamblea. Haz clic en un equipo para ver su ficha.
        </p>
        <button
          type="button"
          onClick={() => setCreando(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shrink-0 pointer-coarse:min-h-11"
        >
          <Plus className="w-4 h-4" />
          Nuevo grupo
        </button>
      </div>

      {gruposError && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center justify-between gap-3">
          <p className="text-sm text-destructive">{gruposError}</p>
          <button type="button" onClick={recargarGrupos} className="text-xs text-primary hover:underline cursor-pointer shrink-0 pointer-coarse:min-h-11 pointer-coarse:px-2">
            Reintentar
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            className="w-full h-9 rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30 pointer-coarse:h-11"
            placeholder="Buscar grupo, equipo o RFID…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <p className="text-xs text-muted-foreground sm:text-right">
          {tarjetas.filter((t) => t.unidades.length).length} grupos con equipos · {sinGrupo.length} equipo(s) sin grupo
        </p>
      </div>

      {conEquipos.length === 0 && vacios.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-xl">
          <Layers className="w-10 h-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-foreground">
            {tarjetas.length === 0 ? "Todavía no hay grupos" : "Ningún grupo coincide con la búsqueda"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          {conEquipos.map((t) => (
            <div key={t.clave} className="border border-border rounded-xl bg-card">
              <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-3 pointer-coarse:flex-wrap">
                <div className="min-w-0">
                  <h3 className="font-semibold text-foreground flex items-center gap-2 truncate">
                    <Layers className="w-4 h-4 text-primary shrink-0" />
                    {t.nombre}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t.unidades.length} equipo(s)
                    {!t.grupo && <span className="text-amber-600 dark:text-amber-400"> · fuera del catálogo</span>}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 shrink-0 pointer-coarse:w-full pointer-coarse:flex-wrap pointer-coarse:gap-2">
                  <button
                    type="button"
                    onClick={() => imprimirQr(t)}
                    title="Imprimir las etiquetas QR del grupo"
                    aria-label="Imprimir las etiquetas QR del grupo"
                    className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil pointer-coarse:inline-flex pointer-coarse:h-11 pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:border pointer-coarse:border-border pointer-coarse:px-3 pointer-coarse:text-sm"
                  >
                    <QrCode className="w-4 h-4" />
                    <span className="hidden pointer-coarse:inline">QR</span>
                  </button>
                  {t.grupo ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setAgregandoA(t.grupo)}
                        title="Agregar equipos"
                        aria-label="Agregar equipos"
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil pointer-coarse:inline-flex pointer-coarse:h-11 pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:border pointer-coarse:border-border pointer-coarse:px-3 pointer-coarse:text-sm"
                      >
                        <PackagePlus className="w-4 h-4" />
                        <span className="hidden pointer-coarse:inline">Agregar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenombrando(t.grupo)}
                        title="Renombrar grupo"
                        aria-label="Renombrar grupo"
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground cursor-pointer area-tactil pointer-coarse:inline-flex pointer-coarse:h-11 pointer-coarse:items-center pointer-coarse:gap-1.5 pointer-coarse:border pointer-coarse:border-border pointer-coarse:px-3 pointer-coarse:text-sm"
                      >
                        <Pencil className="w-4 h-4" />
                        <span className="hidden pointer-coarse:inline">Renombrar</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => alCatalogo(t)}
                      disabled={ocupado === `catalogo:${t.clave}`}
                      className="text-xs text-primary hover:underline cursor-pointer disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:px-2"
                    >
                      Agregar al catálogo
                    </button>
                  )}
                </div>
              </div>
              <ul className="border-t border-border divide-y divide-border/60">
                {t.unidades.map((u) => {
                  const Icono = TIPO_ACTIVO_ICONS[u.tipoActivo];
                  return (
                    <li key={u.id} className="flex items-center gap-2 px-4 py-1.5 pointer-coarse:py-0">
                      <Icono className="w-4 h-4 text-muted-foreground shrink-0" />
                      <button
                        type="button"
                        onClick={() => onAbrirUnidad(u)}
                        title={`${TIPO_ACTIVO_LABELS[u.tipoActivo]} — ver ficha`}
                        className={`text-sm text-left truncate flex-1 hover:underline cursor-pointer pointer-coarse:min-h-11 ${ESTADO_PUNTO[u.estado] || "text-foreground"}`}
                      >
                        <MuestraColor nombreUnidad={u.nombre} className="mr-1.5" />
                        {u.nombre}
                      </button>
                      {(pendientesPorUnidad.get(u.id) ?? 0) > 0 && (
                        <span
                          title="Novedades por resolver"
                          className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-0.5 text-[10px] font-semibold shrink-0"
                        >
                          <Wrench className="w-3 h-3" />
                          {pendientesPorUnidad.get(u.id)}
                        </span>
                      )}
                      {u.estado !== "activo" && (
                        <span className="text-[10px] text-muted-foreground shrink-0">{UNIDAD_ESTADO_LABELS[u.estado]}</span>
                      )}
                      {t.grupo && (
                        <button
                          type="button"
                          onClick={() => quitar(t, u)}
                          disabled={ocupado === `quitar:${u.id}`}
                          title="Quitar del grupo"
                          aria-label="Quitar del grupo"
                          className="p-1 rounded-md text-muted-foreground hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 cursor-pointer disabled:opacity-50 shrink-0 area-tactil"
                        >
                          {ocupado === `quitar:${u.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      {vacios.length > 0 && (
        <div className="border border-border rounded-xl bg-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Grupos sin equipos ({vacios.length})</h3>
          <div className="flex flex-wrap gap-2">
            {vacios.map((t) =>
              t.grupo ? (
                <span key={t.clave} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 pl-3 pr-1 py-0.5 text-xs text-foreground">
                  {t.nombre}
                  <button
                    type="button"
                    onClick={() => setAgregandoA(t.grupo)}
                    title="Agregar equipos"
                    aria-label="Agregar equipos"
                    className="p-1 rounded-full hover:bg-muted text-muted-foreground cursor-pointer pointer-coarse:inline-flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenombrando(t.grupo)}
                    title="Renombrar"
                    aria-label="Renombrar"
                    className="p-1 rounded-full hover:bg-muted text-muted-foreground cursor-pointer pointer-coarse:inline-flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => eliminar(t.grupo!)}
                    disabled={ocupado === `eliminar:${t.grupo.id}`}
                    title="Eliminar grupo vacío"
                    aria-label="Eliminar grupo vacío"
                    className="p-1 rounded-full text-muted-foreground hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 cursor-pointer disabled:opacity-50 pointer-coarse:inline-flex pointer-coarse:size-11 pointer-coarse:items-center pointer-coarse:justify-center"
                  >
                    {ocupado === `eliminar:${t.grupo.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </span>
              ) : null
            )}
          </div>
        </div>
      )}

      {sinGrupo.length > 0 && !q && (
        <div className="border border-dashed border-border rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Inbox className="w-4 h-4 text-muted-foreground" />
            Sin grupo ({sinGrupo.length})
          </h3>
          <p className="text-xs text-muted-foreground">
            Para meterlos en un kit usa el botón <PackagePlus className="inline w-3.5 h-3.5" /> del grupo.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sinGrupo.map((u) => {
              const Icono = TIPO_ACTIVO_ICONS[u.tipoActivo];
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onAbrirUnidad(u)}
                  title={`${TIPO_ACTIVO_LABELS[u.tipoActivo]} — ver ficha`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs text-foreground hover:bg-muted cursor-pointer pointer-coarse:min-h-11 pointer-coarse:px-3 pointer-coarse:text-sm"
                >
                  <Icono className="w-3.5 h-3.5 text-muted-foreground" />
                  <MuestraColor nombreUnidad={u.nombre} />
                  {u.nombre}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <GrupoNombreModal
        isOpen={creando}
        titulo="Nuevo grupo"
        onClose={() => setCreando(false)}
        onConfirm={async (nombre) => {
          await crearGrupo(nombre);
          await recargarGrupos();
          toast({ variant: "success", title: `Grupo "${nombre}" creado` });
        }}
      />
      <GrupoNombreModal
        isOpen={!!renombrando}
        titulo="Renombrar grupo"
        valorInicial={renombrando?.nombre}
        ayuda="Los equipos del grupo quedan con el nombre nuevo."
        onClose={() => setRenombrando(null)}
        onConfirm={async (nombre) => {
          if (!renombrando) return;
          await actualizarGrupo(renombrando.id, { nombre });
          await recargarGrupos();
          toast({ variant: "success", title: `Grupo renombrado a "${nombre}"` });
        }}
      />
      <AgregarEquiposGrupoModal
        grupo={agregandoA?.nombre ?? null}
        unidades={unidades}
        onClose={() => setAgregandoA(null)}
        onConfirm={async (ids) => {
          if (!agregandoA) return;
          await actualizarGrupo(agregandoA.id, { agregar: ids });
          toast({
            variant: "success",
            title: ids.length === 1 ? `1 equipo agregado a ${agregandoA.nombre}` : `${ids.length} equipos agregados a ${agregandoA.nombre}`,
          });
        }}
      />
    </div>
  );
}
