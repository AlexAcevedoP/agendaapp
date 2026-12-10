"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Archive, LayoutGrid, Loader2, Plus, RefreshCw, Shirt } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { usePestanaUrl } from "@/hooks/usePestanaUrl";
import { useRegistroUrl } from "@/hooks/useRegistroUrl";
import { inventarioChalecos, resumirDotacion, type PrestadorDotacion } from "@/lib/dotacion";
import { formatearPesos } from "@/lib/rutas-tarifas";
import { botonPrimario, botonSecundario } from "../agendaLogistica/rutas/components/ui";
import { variantesBajas } from "@/lib/dotacion-inventario";
import ArticuloModal from "./components/ArticuloModal";
import ControlDisciplinario from "./components/disciplinario/ControlDisciplinario";
import EditarDotacionModal from "./components/EditarDotacionModal";
import EscogerContactoModal from "./components/EscogerContactoModal";
import InventarioArticulo from "./components/InventarioArticulo";
import InventarioCamisas from "./components/InventarioCamisas";
import InventarioChalecos from "./components/InventarioChalecos";
import PorConfirmar from "./components/PorConfirmar";
import ResumenInventario from "./components/ResumenInventario";
import TablaPresencial from "./components/TablaPresencial";
import { useArticulosInventario, useCamisas, useDotacion } from "./hooks/useDotacion";

const PESTANAS = ["presencial", "confirmar", "inventario", "disciplinario"] as const;
type Pestana = (typeof PESTANAS)[number];

type Escogiendo = { para: "enlazar"; prestador: PrestadorDotacion } | { para: "nuevo" };

/**
 * La dotación de los prestadores presenciales (chaleco, camisa, valor y
 * descuentos) y el inventario de chalecos y camisas. Es una sección de
 * «Contactos Prestadores»: cada prestador se enlaza con su contacto.
 */
export default function Dotacion({
  onAbrirContacto, abrir = null, alAbrir,
}: {
  onAbrirContacto: (contactId: string) => void;
  /** Un prestador que hay que mostrar abierto al llegar (se viene de la ficha de su contacto). */
  abrir?: number | null;
  /** Avisa que ya se abrió, para que quien lo pidió lo pueda volver a pedir después. */
  alAbrir?: () => void;
}) {
  const { toast } = useToast();
  const dotacion = useDotacion();
  const { prestadores, loading, cargado, error, recargar } = dotacion;
  const [pestana, setPestana] = usePestanaUrl<Pestana>("vista", PESTANAS, "presencial");
  // Qué parte del inventario se ve (?inventario=): resumen, chalecos, camisas o el id de un artículo.
  const [inventarioUrl, setInventarioDe] = useRegistroUrl("inventario");
  const inventarioDe = inventarioUrl || "resumen";
  const enInventario = pestana === "inventario";
  const articulosInv = useArticulosInventario(enInventario);
  const camisasInv = useCamisas(enInventario && inventarioDe === "resumen");
  const [nuevoArticulo, setNuevoArticulo] = useState(false);
  const articuloAbierto = /^\d+$/.test(inventarioDe)
    ? articulosInv.articulos.find((a) => a.id === Number(inventarioDe)) ?? null
    : null;
  // El prestador abierto va en la URL (?detalle=): al recargar o compartir el enlace sigue abierto.
  const [detalle, setDetalle] = useRegistroUrl("detalle");
  const editandoId = detalle && /^\d+$/.test(detalle) ? Number(detalle) : null;
  const setEditandoId = useCallback((id: number | null) => setDetalle(id === null ? null : String(id)), [setDetalle]);
  useEffect(() => {
    if (abrir == null) return;
    setEditandoId(abrir);
    alAbrir?.();
    // `alAbrir` cambia en cada pintada de quien lo pasa; solo importa cuando llega un prestador nuevo.
  }, [abrir, setEditandoId]);
  const [escogiendo, setEscogiendo] = useState<Escogiendo | null>(null);
  const [planUrl, setPlanUrl] = useRegistroUrl("plan");
  const [planPara, setPlanPara] = useState<number | null>(null);

  const abrirPlan = useCallback(
    (planId: number) => {
      setEditandoId(null);
      setPestana("disciplinario");
      setPlanUrl(String(planId));
    },
    [setEditandoId, setPestana, setPlanUrl]
  );

  const iniciarPlan = useCallback(
    (dotacionId: number | null) => {
      setEditandoId(null);
      setPlanPara(dotacionId);
      setPestana("disciplinario");
      setPlanUrl("nuevo");
    },
    [setEditandoId, setPestana, setPlanUrl]
  );

  const resumen = useMemo(() => resumirDotacion(prestadores), [prestadores]);
  const planesEnCurso = useMemo(
    () =>
      prestadores.filter(
        (p) =>
          p.plan_disciplinario_id !== null &&
          (p.disciplinario === "periodo_observacion" || p.disciplinario === "segundo_llamado")
      ).length,
    [prestadores]
  );
  const inventario = useMemo(() => inventarioChalecos(prestadores), [prestadores]);
  const repetidos = useMemo(() => new Set(inventario.repetidos), [inventario]);
  const pendientes = useMemo(() => prestadores.filter((p) => p.vinculo === "pendiente"), [prestadores]);
  const editando = editandoId === null ? null : prestadores.find((p) => p.id === editandoId) ?? null;

  // Los contactos parecidos solo se buscan al entrar a «Por confirmar», y de nuevo si cambió quién está pendiente.
  const { sugerenciasAlDia, cargandoSugerencias, errorSugerencias, cargarSugerencias } = dotacion;
  const faltanSugerencias = pestana === "confirmar" && cargado && pendientes.length > 0 && !sugerenciasAlDia;
  useEffect(() => {
    if (faltanSugerencias && !cargandoSugerencias && !errorSugerencias) cargarSugerencias();
  }, [faltanSugerencias, cargandoSugerencias, errorSugerencias, cargarSugerencias]);

  // El directorio de contactos tiene un atajo viejo: Escape lleva a una ruta que ya no existe.
  // En esta sección Escape solo cierra ventanas, así que no se deja llegar hasta ese atajo.
  useEffect(() => {
    const frenar = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.stopPropagation();
    };
    document.addEventListener("keydown", frenar);
    return () => document.removeEventListener("keydown", frenar);
  }, []);

  const verContacto = (contactId: string) => {
    setEditandoId(null);
    onAbrirContacto(contactId);
  };

  const pestanas: { id: Pestana; etiqueta: string; cuenta?: number; alerta?: boolean }[] = [
    { id: "presencial", etiqueta: "Presencial", cuenta: prestadores.length },
    { id: "confirmar", etiqueta: "Por confirmar", cuenta: resumen.pendientes, alerta: resumen.pendientes > 0 },
    { id: "inventario", etiqueta: "Inventario" },
    { id: "disciplinario", etiqueta: "Disciplinario", cuenta: planesEnCurso, alerta: planesEnCurso > 0 },
  ];

  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Shirt className="h-4 w-4" />
          </div>
          <h2
            className="min-w-0 text-base font-semibold leading-tight"
            title="Chaleco, camisa y lo que se le ha descontado a cada prestador presencial. Inventario de chalecos y camisas."
          >
            Dotación de prestadores
            <span className="mt-0.5 hidden text-xs font-normal text-muted-foreground pointer-coarse:block">
              Chaleco, camisa y lo que se le ha descontado a cada prestador presencial. Inventario de chalecos y camisas.
            </span>
          </h2>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          <button type="button" onClick={recargar} disabled={loading} className={`${botonSecundario} max-sm:flex-1`}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </button>
          <button type="button" onClick={() => setEscogiendo({ para: "nuevo" })} className={`${botonPrimario} max-sm:flex-1`}>
            <Plus className="h-4 w-4" />
            Agregar prestador
          </button>
        </div>
      </div>

      {error && !cargado ? (
        <div className="m-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200 sm:m-6">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={recargar} className="cursor-pointer font-medium underline pointer-coarse:min-h-11">
            Reintentar
          </button>
        </div>
      ) : !cargado ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Cargando la dotación…</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-px border-b border-border bg-border lg:grid-cols-4">
            <Cifra
              etiqueta="Prestadores activos"
              valor={String(resumen.activos)}
              detalle={`${resumen.inactivos} inactivo${resumen.inactivos === 1 ? "" : "s"}`}
            />
            <Cifra
              etiqueta="Contacto por confirmar"
              valor={String(resumen.pendientes)}
              detalle={resumen.pendientes > 0 ? "Revisarlos" : "Todos enlazados"}
              tono={resumen.pendientes > 0 ? "text-amber-700 dark:text-amber-300" : undefined}
              onClick={resumen.pendientes > 0 ? () => setPestana("confirmar") : undefined}
            />
            <Cifra
              etiqueta="Descontado"
              valor={formatearPesos(resumen.descontado)}
              detalle={`de ${formatearPesos(resumen.valorTotal)} en dotación`}
            />
            <Cifra
              etiqueta="Saldo por descontar"
              valor={formatearPesos(resumen.saldo)}
              detalle={`${resumen.conSaldo} prestador${resumen.conSaldo === 1 ? "" : "es"} con saldo`}
              tono={resumen.saldo > 0 ? "text-rose-700 dark:text-rose-400" : undefined}
            />
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-border px-4 sm:px-6" role="tablist" aria-label="Dotación">
            {pestanas.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={pestana === t.id}
                onClick={() => setPestana(t.id)}
                className={`-mb-px inline-flex cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                  pestana === t.id
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.etiqueta}
                {t.cuenta !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                      t.alerta
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t.cuenta}
                  </span>
                )}
              </button>
            ))}
          </div>

          {pestana === "presencial" && (
            <TablaPresencial
              prestadores={prestadores}
              repetidos={repetidos}
              onEditar={(p) => setEditandoId(p.id)}
              onConfirmar={() => setPestana("confirmar")}
              onAbrirContacto={verContacto}
              onVerPlan={abrirPlan}
            />
          )}

          {pestana === "disciplinario" && (
            <ControlDisciplinario
              prestadores={prestadores}
              vista={planUrl}
              onVista={setPlanUrl}
              prestadorInicial={planPara}
              onIniciar={iniciarPlan}
              onCambioEstado={recargar}
              onEditarPrestador={setEditandoId}
            />
          )}

          {pestana === "confirmar" && (
            <PorConfirmar
              pendientes={pendientes}
              buscandoParecidos={!errorSugerencias && (cargandoSugerencias || faltanSugerencias)}
              errorParecidos={errorSugerencias}
              onReintentar={cargarSugerencias}
              onVincular={dotacion.vincular}
              onBuscar={(p) => setEscogiendo({ para: "enlazar", prestador: p })}
            />
          )}

          {pestana === "inventario" && (
            <div className="space-y-5 p-4 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex max-w-full gap-0.5 overflow-x-auto rounded-lg border border-border bg-background p-0.5" role="group" aria-label="Inventario">
                  {[
                    { id: "resumen", etiqueta: "Resumen", alerta: false },
                    { id: "chalecos", etiqueta: "Chalecos", alerta: false },
                    { id: "camisas", etiqueta: "Camisas", alerta: false },
                    ...articulosInv.articulos
                      .filter((a) => !a.archivado || String(a.id) === inventarioDe)
                      .map((a) => ({ id: String(a.id), etiqueta: a.nombre, alerta: variantesBajas(a).length > 0 })),
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setInventarioDe(t.id === "resumen" ? null : t.id)}
                      aria-pressed={inventarioDe === t.id}
                      title={t.alerta ? "Hay variantes bajo el mínimo" : undefined}
                      className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors pointer-coarse:min-h-11 ${
                        inventarioDe === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {t.id === "resumen" && <LayoutGrid className="h-3.5 w-3.5" />}
                      {t.etiqueta}
                      {t.alerta && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                      {t.alerta && <span className="hidden text-[11px] font-normal pointer-coarse:inline">(bajo el mínimo)</span>}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setNuevoArticulo(true)} className={botonSecundario}>
                  <Plus className="h-4 w-4" />
                  Nuevo artículo
                </button>
              </div>

              {articulosInv.error && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                  <span className="flex-1">{articulosInv.error}</span>
                  <button type="button" onClick={articulosInv.recargar} className="cursor-pointer font-medium underline pointer-coarse:min-h-11">
                    Reintentar
                  </button>
                </div>
              )}

              {inventarioDe === "resumen" ? (
                <>
                  <ResumenInventario
                    chalecos={inventario}
                    camisas={camisasInv.loading ? undefined : camisasInv.revisiones[0] ?? null}
                    articulos={articulosInv.articulos}
                    onAbrir={setInventarioDe}
                    onNuevo={() => setNuevoArticulo(true)}
                  />
                  {articulosInv.articulos.some((a) => a.archivado) && (
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
                        <Archive className="h-4 w-4" />
                        Archivados
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {articulosInv.articulos.filter((a) => a.archivado).map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => setInventarioDe(String(a.id))}
                            className="cursor-pointer rounded-full border border-border px-2.5 py-1 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            {a.nombre}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : inventarioDe === "chalecos" ? (
                <InventarioChalecos inventario={inventario} onEditar={setEditandoId} />
              ) : inventarioDe === "camisas" ? (
                <InventarioCamisas activa />
              ) : articuloAbierto ? (
                <InventarioArticulo
                  key={articuloAbierto.id}
                  articulo={articuloAbierto}
                  prestadores={prestadores}
                  onActualizar={(datos) => articulosInv.actualizar(articuloAbierto.id, datos)}
                  onCambio={articulosInv.recargar}
                  onEditarPrestador={setEditandoId}
                />
              ) : articulosInv.cargado ? (
                <p className="rounded-lg bg-muted/50 px-3 py-8 text-center text-sm text-muted-foreground">
                  Ese artículo ya no existe.{" "}
                  <button type="button" onClick={() => setInventarioDe(null)} className="cursor-pointer font-medium underline">
                    Ver el resumen
                  </button>
                </p>
              ) : (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {editando && (
        <EditarDotacionModal
          prestador={editando}
          acciones={dotacion}
          onCambiarContacto={() => setEscogiendo({ para: "enlazar", prestador: editando })}
          onAbrirContacto={verContacto}
          onVerPlan={abrirPlan}
          onIniciarPlan={iniciarPlan}
          onClose={() => setEditandoId(null)}
        />
      )}

      {nuevoArticulo && (
        <ArticuloModal
          articulo={null}
          onClose={() => setNuevoArticulo(false)}
          onGuardar={async (datos) => {
            const id = await articulosInv.crear(datos);
            setNuevoArticulo(false);
            setInventarioDe(String(id));
            toast({ variant: "success", title: "Artículo creado", description: `Registra lo que hay de ${datos.nombre} con «Entrada».` });
          }}
        />
      )}

      {escogiendo?.para === "enlazar" && (
        <EscogerContactoModal
          titulo="Escoger el contacto"
          descripcion={
            <>
              ¿Quién es <strong className="font-semibold text-foreground">{escogiendo.prestador.nombre}</strong> en el Directorio?
            </>
          }
          etiqueta="Enlazar"
          onClose={() => setEscogiendo(null)}
          onElegir={async (contacto) => {
            await dotacion.vincular(escogiendo.prestador.id, contacto.id);
            setEscogiendo(null);
            toast({
              variant: "success",
              title: "Contacto enlazado",
              description: `${escogiendo.prestador.nombre} quedó enlazado con ${contacto.nombre}.`,
            });
          }}
        />
      )}

      {escogiendo?.para === "nuevo" && (
        <EscogerContactoModal
          titulo="Agregar prestador a la dotación"
          descripcion="Busca el contacto al que le vas a entregar chaleco o camisa."
          etiqueta="Abrir dotación"
          onClose={() => setEscogiendo(null)}
          onElegir={async (contacto) => {
            const id = await dotacion.crear(contacto.id);
            setEscogiendo(null);
            setPestana("presencial");
            setEditandoId(id);
          }}
        />
      )}
    </div>
  );
}

function Cifra({
  etiqueta, valor, detalle, tono = "text-foreground", onClick,
}: {
  etiqueta: string;
  valor: string;
  detalle: string;
  tono?: string;
  onClick?: () => void;
}) {
  const contenido = (
    <>
      <span className="block text-[12px] font-medium uppercase tracking-wider text-muted-foreground">{etiqueta}</span>
      <span className={`mt-1 block text-2xl font-semibold tabular-nums ${tono}`}>{valor}</span>
      <span className="mt-0.5 block text-[13px] text-muted-foreground">{detalle}</span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="cursor-pointer bg-card px-4 py-4 text-left hover:bg-muted/50 sm:px-6">
        {contenido}
      </button>
    );
  }
  return <div className="bg-card px-4 py-4 sm:px-6">{contenido}</div>;
}
