"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, ChevronDown, EyeOff, GripVertical, Loader2, PaintBucket, Plus, Tag, Trash2, X } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import {
  MAX_NOMBRE_TAG_LOGISTICA,
  PALETA_TAGS_LOGISTICA,
  colorTextoTagLogistica,
  estiloTagLogistica,
  usaTagLogistica,
  type ConteoUsoTagLogistica,
  type TagLogistica,
  type TextoTagLogistica,
  type UsoTagLogistica,
} from "@/lib/logistica-tags";
import {
  URL_CATALOGO_LOGISTICA,
  alAbrirGestionTagsLogistica,
  avisarCatalogoLogisticaEditado,
  useCatalogoLogistica,
} from "../hooks/useCatalogoLogistica";

type Filtro = "todos" | UsoTagLogistica;
type CambiosTag = Partial<Pick<TagLogistica, "nombre" | "color" | "texto" | "enColumna" | "enFila">>;
type DatosNuevoTag = Pick<TagLogistica, "nombre" | "color" | "texto" | "enColumna" | "enFila">;

const USOS: Record<UsoTagLogistica, { etiqueta: string; icono: typeof Tag; ayuda: string }> = {
  columna: {
    etiqueta: "Columna",
    icono: Tag,
    ayuda: "Se puede poner como etiqueta en la columna «Tags Logística»",
  },
  fila: {
    etiqueta: "Fila",
    icono: PaintBucket,
    ayuda: "Se puede usar para colorear la fila o la tarjeta (clic derecho)",
  },
};

const TEXTOS: { valor: TextoTagLogistica; etiqueta: string }[] = [
  { valor: "auto", etiqueta: "Automático" },
  { valor: "negro", etiqueta: "Negro" },
  { valor: "blanco", etiqueta: "Blanco" },
];

const JSON_HEADERS = { "Content-Type": "application/json" };
const INPUT =
  "h-8 rounded-md border border-input bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:opacity-60 pointer-coarse:h-11";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const limpiarNombre = (s: string) => s.replace(/\s+/g, " ").trim();

export default function GestionTagsLogistica() {
  const [abierto, setAbierto] = useState<{ filtro: Filtro } | null>(null);

  useEffect(() => alAbrirGestionTagsLogistica((uso) => setAbierto({ filtro: uso ?? "todos" })), []);

  if (!abierto || typeof document === "undefined") return null;
  return createPortal(
    <PanelTagsLogistica filtroInicial={abierto.filtro} onCerrar={() => setAbierto(null)} />,
    document.body
  );
}

function PanelTagsLogistica({ filtroInicial, onCerrar }: { filtroInicial: Filtro; onCerrar: () => void }) {
  const { tags, cargado, error: errorCatalogo } = useCatalogoLogistica();
  const [uso, setUso] = useState<Record<string, ConteoUsoTagLogistica> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial);
  const [paletaAbierta, setPaletaAbierta] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ordenLocal, setOrdenLocal] = useState<string[] | null>(null);
  const turnoOrden = useRef(0);

  const cargarUso = useCallback(async () => {
    try {
      const res = await fetchPanel(`${URL_CATALOGO_LOGISTICA}?uso=1`, { cache: "no-store" });
      const json = await jsonOError<{ uso?: Record<string, ConteoUsoTagLogistica> }>(
        res,
        "No se pudo saber en cuántos servicios está cada tag"
      );
      setUso(json.uso ?? {});
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    void cargarUso();
  }, [cargarUso]);

  const ordenados = useMemo(() => {
    if (!ordenLocal) return tags;
    const porId = new Map(tags.map((t) => [t.id, t]));
    return [...ordenLocal.flatMap((id) => porId.get(id) ?? []), ...tags.filter((t) => !ordenLocal.includes(t.id))];
  }, [tags, ordenLocal]);

  const visibles = filtro === "todos" ? ordenados : ordenados.filter((t) => usaTagLogistica(t, filtro));
  const cuantos: Record<Filtro, number> = {
    todos: tags.length,
    columna: tags.filter((t) => t.enColumna).length,
    fila: tags.filter((t) => t.enFila).length,
  };
  const ordenable = filtro === "todos";

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const alternarPaleta = (id: string) => setPaletaAbierta((actual) => (actual === id ? null : id));

  const crear = async (datos: DatosNuevoTag): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(URL_CATALOGO_LOGISTICA, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(datos),
      });
      await jsonOError(res, "No se pudo crear el tag");
      setPaletaAbierta(null);
      await avisarCatalogoLogisticaEditado();
      void cargarUso();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const guardar = async (tag: TagLogistica, cambios: CambiosTag): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(`${URL_CATALOGO_LOGISTICA}/${encodeURIComponent(tag.id)}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify(cambios),
      });
      await jsonOError(res, "No se pudo guardar el tag");
      await avisarCatalogoLogisticaEditado();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const eliminar = async (tag: TagLogistica): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(`${URL_CATALOGO_LOGISTICA}/${encodeURIComponent(tag.id)}`, { method: "DELETE" });
      await jsonOError(res, "No se pudo eliminar el tag");
      setConfirmando(null);
      setPaletaAbierta(null);
      await avisarCatalogoLogisticaEditado({ entradasCambiaron: true });
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const alSoltar = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = ordenados.map((t) => t.id);
    const desde = ids.indexOf(String(active.id));
    const hasta = ids.indexOf(String(over.id));
    if (desde < 0 || hasta < 0) return;
    const nuevoOrden = arrayMove(ids, desde, hasta);
    const turno = ++turnoOrden.current;
    setOrdenLocal(nuevoOrden);
    setError(null);
    try {
      const res = await fetchPanel(URL_CATALOGO_LOGISTICA, {
        method: "PUT",
        headers: JSON_HEADERS,
        body: JSON.stringify({ orden: nuevoOrden }),
      });
      await jsonOError(res, "No se pudo guardar el orden");
      await avisarCatalogoLogisticaEditado();
    } catch (err: any) {
      setError(err.message);
    } finally {
      if (turnoOrden.current === turno) setOrdenLocal(null);
    }
  };

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (confirmando) setConfirmando(null);
    else if (paletaAbierta) setPaletaAbierta(null);
    else onCerrar();
  };

  const mensajeError = error || (!cargado ? errorCatalogo : null);

  return (
    <div
      className="fixed inset-0 z-[12000] flex items-center justify-center bg-black/50 p-2 sm:p-4 hoja:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      onKeyDown={alTeclear}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tags-logistica-titulo"
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl outline-none hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="tags-logistica-titulo" className="text-base font-semibold">
              Tags de Logística
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Crea, edita, ordena y elimina los tags de la agenda. Cada tag puede ir como etiqueta en la columna{" "}
              <span className="font-medium text-foreground">Tags Logística</span>, pintar la{" "}
              <span className="font-medium text-foreground">fila</span> (clic derecho), o las dos cosas. Los cambios
              los ve todo el equipo.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground area-tactil"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {mensajeError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {mensajeError}
            </div>
          )}

          <NuevoTag
            tags={tags}
            filtro={filtro}
            paletaAbierta={paletaAbierta === "nuevo"}
            onAlternarPaleta={() => alternarPaleta("nuevo")}
            onCrear={crear}
          />

          <section aria-labelledby="lista-tags-logistica">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 id="lista-tags-logistica" className="text-sm font-medium">
                Tags <span className="font-normal text-muted-foreground">({tags.length})</span>
              </h3>
              <FiltroUso filtro={filtro} cuantos={cuantos} onCambiar={setFiltro} />
            </div>

            {!cargado ? (
              <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cargando tags…
              </div>
            ) : visibles.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
                {filtro === "todos"
                  ? "Todavía no hay tags. Crea el primero arriba."
                  : `Ningún tag está activo para «${USOS[filtro].etiqueta}». Enciéndelo en los tags que quieras ofrecer.`}
              </p>
            ) : (
              <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={alSoltar}>
                <SortableContext items={visibles.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {visibles.map((tag) => (
                      <FilaTag
                        key={tag.id}
                        tag={tag}
                        uso={uso ? uso[tag.id] ?? { columna: 0, fila: 0 } : undefined}
                        ordenable={ordenable}
                        paletaAbierta={paletaAbierta === tag.id}
                        onAlternarPaleta={() => alternarPaleta(tag.id)}
                        confirmando={confirmando === tag.id}
                        onConfirmar={() => setConfirmando(tag.id)}
                        onCancelar={() => setConfirmando(null)}
                        onGuardar={guardar}
                        onEliminar={eliminar}
                      />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
            )}
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <GripVertical className="h-3.5 w-3.5 shrink-0" />
            {ordenable
              ? "Arrastra para cambiar el orden en que salen en los menús."
              : "Para cambiar el orden, vuelve a «Todos»."}
          </p>
          <button
            type="button"
            onClick={onCerrar}
            className="ml-auto h-9 cursor-pointer rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted pointer-coarse:h-11"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

function NuevoTag({
  tags,
  filtro,
  paletaAbierta,
  onAlternarPaleta,
  onCrear,
}: {
  tags: TagLogistica[];
  filtro: Filtro;
  paletaAbierta: boolean;
  onAlternarPaleta: () => void;
  onCrear: (datos: DatosNuevoTag) => Promise<boolean>;
}) {
  const [nombre, setNombre] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [texto, setTexto] = useState<TextoTagLogistica>("auto");
  const [enColumna, setEnColumna] = useState(filtro !== "fila");
  const [enFila, setEnFila] = useState(filtro !== "columna");
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    setEnColumna(filtro !== "fila");
    setEnFila(filtro !== "columna");
  }, [filtro]);

  const sugerido = useMemo(() => {
    const usados = new Set(tags.map((t) => t.color));
    return PALETA_TAGS_LOGISTICA.find((c) => !usados.has(c)) ?? PALETA_TAGS_LOGISTICA[0];
  }, [tags]);
  const colorActual = color ?? sugerido;
  const limpio = limpiarNombre(nombre);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limpio || creando) return;
    setCreando(true);
    const ok = await onCrear({ nombre: limpio, color: colorActual, texto, enColumna, enFila });
    setCreando(false);
    if (ok) {
      setNombre("");
      setColor(null);
      setTexto("auto");
    }
  };

  return (
    <section aria-labelledby="nuevo-tag-logistica" className="rounded-lg border border-dashed border-border bg-muted/30 p-3">
      <h3 id="nuevo-tag-logistica" className="mb-2 text-sm font-medium">
        Nuevo tag
      </h3>
      <form onSubmit={enviar} className="flex flex-wrap items-center gap-2">
        <BotonColor
          color={colorActual}
          texto={texto}
          abierto={paletaAbierta}
          onClick={onAlternarPaleta}
          etiqueta="Elegir el color del tag nuevo"
        />
        <input
          autoFocus={typeof window === "undefined" || !window.matchMedia("(pointer: coarse)").matches}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Nombre del tag"
          maxLength={MAX_NOMBRE_TAG_LOGISTICA}
          aria-label="Nombre del tag nuevo"
          className={`${INPUT} min-w-[10rem] flex-1`}
        />
        <Interruptor uso="columna" activo={enColumna} onClick={() => setEnColumna((v) => !v)} />
        <Interruptor uso="fila" activo={enFila} onClick={() => setEnFila((v) => !v)} />
        <VistaPrevia nombre={limpio || "Vista previa"} color={colorActual} texto={texto} tenue={!limpio} />
        <button
          type="submit"
          disabled={!limpio || creando}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
        >
          {creando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Agregar
        </button>
      </form>
      {paletaAbierta && (
        <SelectorColor color={colorActual} texto={texto} onElegirColor={(c) => setColor(c)} onElegirTexto={setTexto} />
      )}
      {!enColumna && !enFila && (
        <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
          Sin «Columna» ni «Fila» el tag no saldrá en ningún menú.
        </p>
      )}
    </section>
  );
}

function FilaTag({
  tag,
  uso,
  ordenable,
  paletaAbierta,
  onAlternarPaleta,
  confirmando,
  onConfirmar,
  onCancelar,
  onGuardar,
  onEliminar,
}: {
  tag: TagLogistica;
  uso: ConteoUsoTagLogistica | undefined;
  ordenable: boolean;
  paletaAbierta: boolean;
  onAlternarPaleta: () => void;
  confirmando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
  onGuardar: (tag: TagLogistica, cambios: CambiosTag) => Promise<boolean>;
  onEliminar: (tag: TagLogistica) => Promise<boolean>;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: tag.id,
    disabled: !ordenable,
  });
  const [nombre, setNombre] = useState(tag.nombre);
  const [color, setColor] = useState(tag.color);
  const [texto, setTexto] = useState(tag.texto);
  const [enColumna, setEnColumna] = useState(tag.enColumna);
  const [enFila, setEnFila] = useState(tag.enFila);
  const [ocupado, setOcupado] = useState<null | "guardando" | "eliminando">(null);
  const [guardado, setGuardado] = useState(false);
  const esperaColor = useRef<ReturnType<typeof setTimeout> | null>(null);
  const esperaGuardado = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setNombre(tag.nombre), [tag.nombre]);
  useEffect(() => setColor(tag.color), [tag.color]);
  useEffect(() => setTexto(tag.texto), [tag.texto]);
  useEffect(() => setEnColumna(tag.enColumna), [tag.enColumna]);
  useEffect(() => setEnFila(tag.enFila), [tag.enFila]);
  useEffect(
    () => () => {
      if (esperaColor.current) clearTimeout(esperaColor.current);
      if (esperaGuardado.current) clearTimeout(esperaGuardado.current);
    },
    []
  );

  const aplicar = async (cambios: CambiosTag, revertir: () => void) => {
    setOcupado("guardando");
    const ok = await onGuardar(tag, cambios);
    setOcupado(null);
    if (!ok) {
      revertir();
      return;
    }
    setGuardado(true);
    if (esperaGuardado.current) clearTimeout(esperaGuardado.current);
    esperaGuardado.current = setTimeout(() => setGuardado(false), 1800);
  };

  const guardarNombre = () => {
    const limpio = limpiarNombre(nombre);
    if (!limpio || limpio === tag.nombre) {
      setNombre(tag.nombre);
      return;
    }
    void aplicar({ nombre: limpio }, () => setNombre(tag.nombre));
  };

  const elegirColor = (nuevo: string, libre: boolean) => {
    setColor(nuevo);
    if (esperaColor.current) clearTimeout(esperaColor.current);
    esperaColor.current = setTimeout(() => {
      if (nuevo.toLowerCase() === tag.color) return;
      void aplicar({ color: nuevo.toLowerCase() }, () => setColor(tag.color));
    }, libre ? 500 : 0);
  };

  const elegirTexto = (nuevo: TextoTagLogistica) => {
    setTexto(nuevo);
    if (nuevo !== tag.texto) void aplicar({ texto: nuevo }, () => setTexto(tag.texto));
  };

  const alternarColumna = () => {
    const valor = !enColumna;
    setEnColumna(valor);
    void aplicar({ enColumna: valor }, () => setEnColumna(tag.enColumna));
  };

  const alternarFila = () => {
    const valor = !enFila;
    setEnFila(valor);
    void aplicar({ enFila: valor }, () => setEnFila(tag.enFila));
  };

  const eliminar = async () => {
    setOcupado("eliminando");
    const ok = await onEliminar(tag);
    if (!ok) setOcupado(null);
  };

  const eliminando = ocupado === "eliminando";

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative bg-card px-3 py-2.5 first:rounded-t-lg last:rounded-b-lg ${isDragging ? "z-10 shadow-lg ring-1 ring-border" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2 md:flex-nowrap">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          disabled={!ordenable}
          aria-label={`Mover ${tag.nombre}`}
          title={ordenable ? "Arrastra para cambiar el orden" : "Para cambiar el orden, vuelve a «Todos»"}
          className="shrink-0 cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent pointer-coarse:p-3.5"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <BotonColor
          color={color}
          texto={texto}
          abierto={paletaAbierta}
          onClick={onAlternarPaleta}
          etiqueta={`Cambiar el color de ${tag.nombre}`}
        />
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={guardarNombre}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === "Escape" && nombre !== tag.nombre) {
              e.stopPropagation();
              setNombre(tag.nombre);
            }
          }}
          maxLength={MAX_NOMBRE_TAG_LOGISTICA}
          aria-label={`Nombre del tag ${tag.nombre}`}
          disabled={eliminando}
          className={`${INPUT} min-w-[8rem] flex-1`}
        />
        <VistaPrevia nombre={limpiarNombre(nombre) || tag.nombre} color={color} texto={texto} oculto={!enColumna && !enFila} />
        <div className="flex shrink-0 items-center gap-1.5 max-md:order-1">
          <Interruptor uso="columna" activo={enColumna} onClick={alternarColumna} disabled={eliminando} />
          <Interruptor uso="fila" activo={enFila} onClick={alternarFila} disabled={eliminando} />
        </div>
        <Conteo uso={uso} />
        <span className="flex w-4 shrink-0 justify-center" aria-live="polite">
          {ocupado === "guardando" ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Guardando" />
          ) : guardado ? (
            <Check className="h-4 w-4 text-green-600" aria-label="Guardado" />
          ) : null}
        </span>
        <button
          type="button"
          onClick={onConfirmar}
          disabled={ocupado !== null}
          aria-label={`Eliminar ${tag.nombre}`}
          title="Eliminar"
          className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-950/40 area-tactil"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {paletaAbierta && (
        <SelectorColor color={color} texto={texto} onElegirColor={elegirColor} onElegirTexto={elegirTexto} />
      )}

      {confirmando && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <span className="min-w-0 flex-1">
            ¿Eliminar «{tag.nombre}»? {mensajeEliminar(uso)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancelar}
              disabled={eliminando}
              className="h-8 cursor-pointer rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 pointer-coarse:h-11"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={eliminar}
              disabled={eliminando}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60 pointer-coarse:h-11"
            >
              {eliminando && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Eliminar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function mensajeEliminar(uso: ConteoUsoTagLogistica | undefined): string {
  if (!uso) return "Se quitará de los servicios que lo tengan.";
  const partes = [
    uso.columna > 0 ? `${plural(uso.columna, "servicio", "servicios")} en la columna` : null,
    uso.fila > 0 ? plural(uso.fila, "fila coloreada", "filas coloreadas") : null,
  ].filter(Boolean);
  if (partes.length === 0) return "No está en ningún servicio.";
  return `Se quitará de ${partes.join(" y de ")}. Si solo quieres que deje de salir en los menús, apaga «Columna» y «Fila».`;
}

function FiltroUso({
  filtro,
  cuantos,
  onCambiar,
}: {
  filtro: Filtro;
  cuantos: Record<Filtro, number>;
  onCambiar: (filtro: Filtro) => void;
}) {
  const opciones: { valor: Filtro; etiqueta: string; icono?: typeof Tag }[] = [
    { valor: "todos", etiqueta: "Todos" },
    { valor: "columna", etiqueta: USOS.columna.etiqueta, icono: USOS.columna.icono },
    { valor: "fila", etiqueta: USOS.fila.etiqueta, icono: USOS.fila.icono },
  ];
  return (
    <div role="tablist" aria-label="Filtrar por uso" className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-1">
      {opciones.map(({ valor, etiqueta, icono: Icono }) => (
        <button
          key={valor}
          type="button"
          role="tab"
          aria-selected={filtro === valor}
          onClick={() => onCambiar(valor)}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors area-tactil ${
            filtro === valor ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {Icono && <Icono className="h-3.5 w-3.5" />}
          {etiqueta}
          <span className="tabular-nums text-muted-foreground">{cuantos[valor]}</span>
        </button>
      ))}
    </div>
  );
}

function Interruptor({
  uso,
  activo,
  onClick,
  disabled = false,
}: {
  uso: UsoTagLogistica;
  activo: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  const { etiqueta, icono: Icono, ayuda } = USOS[uso];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={onClick}
      disabled={disabled}
      title={ayuda}
      className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 pointer-coarse:h-11 ${
        activo ? "border-primary/40 bg-primary/10 text-foreground" : "border-input bg-background text-muted-foreground hover:bg-muted"
      }`}
    >
      <Icono className="h-3.5 w-3.5" />
      {etiqueta}
      <span
        aria-hidden="true"
        className={`ml-0.5 inline-flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors ${activo ? "bg-primary" : "bg-muted-foreground/30"}`}
      >
        <span
          className={`h-2.5 w-2.5 rounded-full shadow transition-transform ${activo ? "translate-x-2.5 bg-primary-foreground" : "bg-white"}`}
        />
      </span>
    </button>
  );
}

function Conteo({ uso }: { uso: ConteoUsoTagLogistica | undefined }) {
  const ubicacion = "w-20 shrink-0 max-md:order-1 max-md:ml-auto max-md:w-auto";
  if (!uso) return <span className={`${ubicacion} text-right text-xs text-muted-foreground`}>…</span>;
  const detalle = `En ${plural(uso.columna, "servicio", "servicios")} como etiqueta y en ${plural(uso.fila, "fila coloreada", "filas coloreadas")}`;
  return (
    <span className={`${ubicacion} inline-flex items-center justify-end gap-2.5 text-xs tabular-nums text-muted-foreground`} title={detalle}>
      <span className="sr-only">{detalle}</span>
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <Tag className="h-3 w-3" />
        {uso.columna}
      </span>
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <PaintBucket className="h-3 w-3" />
        {uso.fila}
      </span>
    </span>
  );
}

function VistaPrevia({
  nombre,
  color,
  texto,
  tenue = false,
  oculto = false,
}: {
  nombre: string;
  color: string;
  texto: TextoTagLogistica;
  tenue?: boolean;
  oculto?: boolean;
}) {
  return (
    <span className="hidden w-40 shrink-0 sm:flex">
      <span
        className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${tenue || oculto ? "opacity-50" : ""}`}
        style={estiloTagLogistica({ color, texto })}
        title={oculto ? "No sale en ningún menú; los servicios que ya lo tienen lo siguen mostrando" : "Así se ve en la agenda"}
      >
        {oculto && <EyeOff className="h-3 w-3 shrink-0" />}
        <span className="truncate">{nombre}</span>
      </span>
    </span>
  );
}

function BotonColor({
  color,
  texto,
  abierto,
  onClick,
  etiqueta,
}: {
  color: string;
  texto: TextoTagLogistica;
  abierto: boolean;
  onClick: () => void;
  etiqueta: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      aria-expanded={abierto}
      title={etiqueta}
      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-1.5 hover:bg-muted pointer-coarse:h-11"
    >
      <span
        className="grid h-5 w-5 place-items-center rounded-full border border-black/10 text-[10px] font-bold leading-none"
        style={{ backgroundColor: color, color: colorTextoTagLogistica({ color, texto }) }}
      >
        A
      </span>
      <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${abierto ? "rotate-180" : ""}`} />
    </button>
  );
}

function SelectorColor({
  color,
  texto,
  onElegirColor,
  onElegirTexto,
}: {
  color: string;
  texto: TextoTagLogistica;
  onElegirColor: (color: string, libre: boolean) => void;
  onElegirTexto: (texto: TextoTagLogistica) => void;
}) {
  const actual = color.toLowerCase();
  return (
    <div className="mt-2 rounded-lg border border-border bg-muted/40 p-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Colores">
        {PALETA_TAGS_LOGISTICA.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onElegirColor(c, false)}
            aria-label={`Color ${c}`}
            aria-pressed={c === actual}
            title={c}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-black/10 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:h-11 pointer-coarse:w-11"
            style={{ backgroundColor: c }}
          >
            {c === actual && <Check className="h-4 w-4" style={{ color: colorTextoTagLogistica({ color: c, texto: "auto" }) }} />}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Otro color
          <input
            type="color"
            value={actual}
            onChange={(e) => onElegirColor(e.target.value, true)}
            className="h-7 w-10 cursor-pointer rounded border border-input bg-background p-0.5 pointer-coarse:h-11 pointer-coarse:w-14"
          />
          <span className="font-mono uppercase">{actual}</span>
        </label>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" role="radiogroup" aria-label="Color del texto">
          Texto
          {TEXTOS.map(({ valor, etiqueta }) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={texto === valor}
              onClick={() => onElegirTexto(valor)}
              className={`inline-flex cursor-pointer items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-opacity pointer-coarse:min-h-11 pointer-coarse:px-3.5 pointer-coarse:text-sm ${
                texto === valor ? "ring-2 ring-ring ring-offset-1 ring-offset-background" : "opacity-60 hover:opacity-100"
              }`}
              style={estiloTagLogistica({ color: actual, texto: valor })}
            >
              {etiqueta}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
