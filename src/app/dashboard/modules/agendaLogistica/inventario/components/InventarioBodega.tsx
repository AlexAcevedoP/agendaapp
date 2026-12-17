"use client";

import React, { useMemo, useState } from "react";
import {
  Warehouse,
  AlertTriangle,
  Barcode,
  Ghost,
  PackageX,
  CheckCircle2,
  LayoutGrid,
  Boxes,
  Layers,
  Wrench,
  Tag,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { useUnidades } from "../hooks/useUnidades";
import { useGrupos } from "../hooks/useGrupos";
import { useNovedades } from "../hooks/useNovedades";
import { actualizarUnidadConFicha, crearUnidadConFicha, gestionarNovedad } from "../services/fichasService";
import type { TipoActivo, UnidadEquipo, UnidadEquipoInput } from "../types/unidades";
import type { NovedadEquipo } from "../types/novedades";
import UnidadesEquipos, { type FiltroUnidadesComando } from "./UnidadesEquipos";
import DisponibilidadUnidades from "./DisponibilidadUnidades";
import CatalogoUnidades from "./CatalogoUnidades";
import GruposInventario from "./GruposInventario";
import NovedadesInventario from "./NovedadesInventario";
import TagsInventario from "./TagsInventario";
import UnidadModal from "./UnidadModal";
import UnidadDetalleModal from "./UnidadDetalleModal";
import GestionarNovedadModal from "./GestionarNovedadModal";

const PESTANAS = ["unidades", "tags", "grupos", "novedades", "catalogo", "disponibilidad"];

export default function InventarioBodega() {
  const { toast } = useToast();
  const { unidades, stats, loading } = useUnidades();
  const grupos = useGrupos(unidades);
  const novedades = useNovedades();

  const [novedadEnGestion, setNovedadEnGestion] = useState<NovedadEquipo | null>(null);
  const guardarGestion = async (cambio: Parameters<typeof gestionarNovedad>[1]) => {
    if (!novedadEnGestion) return;
    await gestionarNovedad(novedadEnGestion.id, cambio);
    await novedades.recargar();
    toast({
      variant: "success",
      title: cambio.estado === "resuelto" ? "Novedad resuelta" : "Novedad actualizada",
    });
  };

  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<{ unidad: UnidadEquipo | null } | null>(null);
  const [versionFicha, setVersionFicha] = useState(0);
  const unidadDetalle = detalleId ? unidades.find((u) => u.id === detalleId) ?? null : null;
  const novedadesDetalle = useMemo(
    () => (detalleId ? novedades.novedades.filter((n) => n.unidadId === detalleId) : []),
    [detalleId, novedades.novedades]
  );

  const guardarUnidad = async (input: UnidadEquipoInput, campos: Record<string, string>) => {
    const enEdicion = formulario?.unidad;
    if (enEdicion) {
      await actualizarUnidadConFicha(enEdicion.id, input, campos);
      toast({ variant: "success", title: "Unidad actualizada", description: `"${input.nombre}" se guardó correctamente.` });
    } else {
      await crearUnidadConFicha(input, campos);
      toast({ variant: "success", title: "Unidad creada", description: `"${input.nombre}" se agregó al inventario.` });
    }
    setVersionFicha((v) => v + 1);
    grupos.recargar();
  };

  const [activeTab, setActiveTab] = usePestanaUrl("inventario", PESTANAS, "unidades");

  const [filtroUnidades, setFiltroUnidades] = useState<FiltroUnidadesComando | null>(null);
  const irAUnidades = (filtro: Omit<FiltroUnidadesComando, "nonce">) => {
    setFiltroUnidades({ ...filtro, nonce: Date.now() });
    setActiveTab("unidades");
  };

  const statCards = [
    {
      label: "Total unidades",
      value: stats.total,
      icon: Barcode,
      accent: "text-primary bg-primary/10",
      onClick: () => irAUnidades({ estado: "todos" }),
    },
    {
      label: "Activas",
      value: stats.activas,
      icon: CheckCircle2,
      accent: "text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30",
      onClick: () => irAUnidades({ estado: "activo" }),
    },
    {
      label: "Fantasmas",
      value: stats.fantasmas,
      icon: Ghost,
      accent: "text-violet-600 dark:text-violet-400 bg-violet-100 dark:bg-violet-900/30",
      onClick: () => irAUnidades({ estado: "fantasma" }),
    },
    {
      label: "Dadas de baja",
      value: stats.dadasDeBaja,
      icon: PackageX,
      accent: "text-muted-foreground bg-muted",
      onClick: () => irAUnidades({ estado: "dado_de_baja" }),
    },
    {
      label: "Requieren revisión",
      value: stats.requierenRevision,
      icon: AlertTriangle,
      accent:
        stats.requierenRevision > 0
          ? "text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30"
          : "text-muted-foreground bg-muted",
      onClick: () => irAUnidades({ estado: "todos", soloRevision: true }),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <Warehouse className="w-5 h-5 text-primary" />
          Inventario y Bodega
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Equipos para asambleas identificados por RFID — se actualiza en tiempo real para todos los usuarios.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {statCards.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={s.onClick}
            title={`Ver: ${s.label}`}
            className="border border-border rounded-xl bg-card p-4 flex items-center gap-3 transition-colors hover:border-primary/50 hover:bg-muted/40 cursor-pointer movil:gap-2 movil:p-3"
          >
            <div className={`p-2 rounded-lg shrink-0 ${s.accent}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-xl font-bold text-foreground leading-tight">
                {loading ? "…" : s.value}
              </p>
              <p className="text-[11px] text-muted-foreground leading-tight">{s.label}</p>
            </div>
          </button>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="unidades" className="gap-1.5">
            <Barcode className="w-4 h-4" />
            Equipos por unidad
          </TabsTrigger>
          <TabsTrigger value="tags" className="gap-1.5">
            <Tag className="w-4 h-4" />
            Tags RFID
          </TabsTrigger>
          <TabsTrigger value="grupos" className="gap-1.5">
            <Layers className="w-4 h-4" />
            Grupos
          </TabsTrigger>
          <TabsTrigger value="novedades" className="gap-1.5">
            <Wrench className="w-4 h-4" />
            Novedades
            {novedades.pendientes > 0 && (
              <span
                title={`${novedades.pendientes} por resolver`}
                className="inline-flex items-center justify-center rounded-full bg-amber-500 text-white text-[10px] font-semibold min-w-4 h-4 px-1"
              >
                {novedades.pendientes}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="catalogo" className="gap-1.5">
            <LayoutGrid className="w-4 h-4" />
            Catálogo
          </TabsTrigger>
          <TabsTrigger value="disponibilidad" className="gap-1.5">
            <Boxes className="w-4 h-4" />
            Disponibilidad por tipo
          </TabsTrigger>
        </TabsList>

        <TabsContent value="unidades" className="mt-4">
          <UnidadesEquipos
            filtroComando={filtroUnidades}
            grupos={grupos.nombres}
            pendientesPorUnidad={novedades.pendientesPorUnidad}
            onNueva={() => setFormulario({ unidad: null })}
            onEditar={(u) => setFormulario({ unidad: u })}
            onAbrirDetalle={(u) => setDetalleId(u.id)}
          />
        </TabsContent>

        <TabsContent value="tags" className="mt-4">
          <TagsInventario unidades={unidades} loading={loading} />
        </TabsContent>

        <TabsContent value="grupos" className="mt-4">
          <GruposInventario
            unidades={unidades}
            loading={loading}
            catalogo={grupos.catalogo}
            gruposLoading={grupos.loading}
            gruposError={grupos.error}
            recargarGrupos={grupos.recargar}
            pendientesPorUnidad={novedades.pendientesPorUnidad}
            onAbrirUnidad={(u) => setDetalleId(u.id)}
          />
        </TabsContent>

        <TabsContent value="novedades" className="mt-4">
          <NovedadesInventario
            novedades={novedades.novedades}
            unidades={unidades}
            loading={novedades.loading}
            error={novedades.error}
            recargar={novedades.recargar}
            onAbrirUnidad={(u) => setDetalleId(u.id)}
            onGestionar={setNovedadEnGestion}
          />
        </TabsContent>

        <TabsContent value="catalogo" className="mt-4">
          <CatalogoUnidades
            unidades={unidades}
            loading={loading}
            onVerTipo={(tipo: TipoActivo) => irAUnidades({ estado: "todos", tipo })}
          />
        </TabsContent>

        <TabsContent value="disponibilidad" className="mt-4">
          <DisponibilidadUnidades
            unidades={unidades}
            loading={loading}
            onVerTipo={(tipo: TipoActivo) => irAUnidades({ estado: "todos", tipo })}
          />
        </TabsContent>
      </Tabs>

      <UnidadDetalleModal
        unidad={unidadDetalle}
        novedades={novedadesDetalle}
        version={versionFicha}
        onClose={() => setDetalleId(null)}
        onEditar={(u) => setFormulario({ unidad: u })}
        onGestionarNovedad={setNovedadEnGestion}
      />
      <UnidadModal
        isOpen={!!formulario}
        onClose={() => setFormulario(null)}
        onSave={guardarUnidad}
        unidad={formulario?.unidad ?? null}
        gruposExistentes={grupos.nombres}
        unidades={unidades}
      />
      <GestionarNovedadModal
        novedad={novedadEnGestion}
        equipo={novedadEnGestion ? unidades.find((u) => u.id === novedadEnGestion.unidadId)?.nombre : undefined}
        onClose={() => setNovedadEnGestion(null)}
        onGuardar={guardarGestion}
      />
    </div>
  );
}
