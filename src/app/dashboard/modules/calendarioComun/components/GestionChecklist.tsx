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
import { Check, ChevronRight, GripVertical, Loader2, Lock, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import {
  COLUMNA_AUTOMATICA_CHECKLIST,
  MAX_CORTO_CHECKLIST,
  MAX_NOMBRE_CHECKLIST,
  esItemFijo,
  limpiarTextoChecklist,
  type GestionChecklist as DatosGestion,
  type GrupoChecklist,
  type ItemChecklist,
} from "@/lib/checklist";
import { alAbrirGestionChecklist, avisarChecklistEditada, urlChecklist, useChecklist } from "../hooks/useChecklist";
import { iconoChecklist, iconoComercial } from "../utils/checklist";

type CambiosItem = { nombre?: string; corto?: string | null; reversible?: boolean };
type DatosNuevoItem = { nombre: string; corto: string | null; reversible?: boolean };

const JSON_HEADERS = { "Content-Type": "application/json" };
const INPUT =
  "h-8 rounded-md border border-input bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:opacity-60 pointer-coarse:h-11";

const TEXTOS: Record<
  GrupoChecklist,
  { titulo: string; descripcion: string; cargando: string; vacia: string; ejemplo: string; donde: string }
> = {
  checklist: {
    titulo: "Checklist de los servicios",
    descripcion:
      "Agrega, renombra, ordena o elimina los ítems. Es la misma checklist en todas las agendas (Asesorías, RH, Lectura y Logística), así que los cambios los ve todo el equipo.",
    cargando: "Cargando checklist…",
    vacia: "La checklist no tiene ítems. Agrega el primero arriba.",
    ejemplo: "Nombre, p. ej. Exámenes médicos",
    donde: "la checklist",
  },
  comercial: {
    titulo: "Ítems de Comercial",
    descripcion:
      "Agrega, renombra, ordena o elimina los ítems de la pestaña Comercial. Anticipo, Citación y Base de Datos son fijos: no se pueden eliminar ni renombrar. Son los mismos en todas las agendas, así que los cambios los ve todo el equipo. Los que estén marcados salen en el mensaje de WhatsApp para los operarios.",
    cargando: "Cargando ítems…",
    vacia: "Comercial no tiene ítems. Agrega el primero arriba.",
    ejemplo: "Nombre, p. ej. Parqueadero",
    donde: "Comercial",
  },
};

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

const iconoDe = (grupo: GrupoChecklist, item: ItemChecklist) =>
  grupo === "comercial" ? iconoComercial(item) : iconoChecklist(item, "lista");

export default function GestionChecklist({ grupo = "checklist" }: { grupo?: GrupoChecklist }) {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => alAbrirGestionChecklist(grupo, () => setAbierto(true)), [grupo]);

  if (!abierto || typeof document === "undefined") return null;
  return createPortal(<PanelChecklist grupo={grupo} onCerrar={() => setAbierto(false)} />, document.body);
}

function PanelChecklist({ grupo, onCerrar }: { grupo: GrupoChecklist; onCerrar: () => void }) {
  const textos = TEXTOS[grupo];
  const { items, cargado, error: errorCatalogo } = useChecklist(grupo);
  const [detalle, setDetalle] = useState<Pick<DatosGestion, "eliminados" | "marcas"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ordenLocal, setOrdenLocal] = useState<string[] | null>(null);
  const turnoOrden = useRef(0);

  const cargarDetalle = useCallback(async () => {
    try {
      const res = await fetchPanel(urlChecklist(grupo, "", true), { cache: "no-store" });
      const json = await jsonOError<Partial<DatosGestion>>(res, "No se pudo saber cuántas marcas tiene cada ítem");
      setDetalle({ eliminados: json.eliminados ?? [], marcas: json.marcas ?? {} });
    } catch (err: any) {
      setError(err.message);
    }
  }, [grupo]);

  useEffect(() => {
    void cargarDetalle();
  }, [cargarDetalle]);

  const ordenados = useMemo(() => {
    if (!ordenLocal) return items;
    const porId = new Map(items.map((i) => [i.id, i]));
    return [...ordenLocal.flatMap((id) => porId.get(id) ?? []), ...items.filter((i) => !ordenLocal.includes(i.id))];
  }, [items, ordenLocal]);

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const crear = async (datos: DatosNuevoItem): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(urlChecklist(grupo), {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(datos),
      });
      await jsonOError(res, "No se pudo agregar el ítem");
      await avisarChecklistEditada(grupo);
      void cargarDetalle();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const guardar = async (item: ItemChecklist, cambios: CambiosItem): Promise<ItemChecklist | null> => {
    setError(null);
    try {
      const res = await fetchPanel(urlChecklist(grupo, `/${encodeURIComponent(item.id)}`), {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify(cambios),
      });
      const json = await jsonOError<{ item: ItemChecklist }>(res, "No se pudo guardar el ítem");
      await avisarChecklistEditada(grupo);
      return json.item;
    } catch (err: any) {
      setError(err.message);
      return null;
    }
  };

  const eliminar = async (item: ItemChecklist): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(urlChecklist(grupo, `/${encodeURIComponent(item.id)}`), { method: "DELETE" });
      await jsonOError(res, "No se pudo eliminar el ítem");
      setConfirmando(null);
      await avisarChecklistEditada(grupo);
      await cargarDetalle();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const restaurar = async (item: ItemChecklist): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(urlChecklist(grupo, `/${encodeURIComponent(item.id)}`), {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ restaurar: true }),
      });
      await jsonOError(res, "No se pudo restaurar el ítem");
      await avisarChecklistEditada(grupo);
      await cargarDetalle();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const alSoltar = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = ordenados.map((i) => i.id);
    const desde = ids.indexOf(String(active.id));
    const hasta = ids.indexOf(String(over.id));
    if (desde < 0 || hasta < 0) return;
    const nuevoOrden = arrayMove(ids, desde, hasta);
    const turno = ++turnoOrden.current;
    setOrdenLocal(nuevoOrden);
    setError(null);
    try {
      const res = await fetchPanel(urlChecklist(grupo), {
        method: "PUT",
        headers: JSON_HEADERS,
        body: JSON.stringify({ orden: nuevoOrden }),
      });
      await jsonOError(res, "No se pudo guardar el orden");
      await avisarChecklistEditada(grupo);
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
    else onCerrar();
  };

  const mensajeError = error || (!cargado ? errorCatalogo : null);
  const comercial = grupo === "comercial";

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
        aria-labelledby={`${grupo}-titulo`}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl outline-none hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id={`${grupo}-titulo`} className="text-base font-semibold">
              {textos.titulo}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{textos.descripcion}</p>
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

        {mensajeError && (
          <div
            role="alert"
            className="mx-5 mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {mensajeError}
          </div>
        )}

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <NuevoItem grupo={grupo} onCrear={crear} />

          <section aria-labelledby={`${grupo}-items`}>
            <h3 id={`${grupo}-items`} className="mb-2 text-sm font-medium">
              Ítems <span className="font-normal text-muted-foreground">({items.length})</span>
            </h3>

            {!cargado ? (
              !errorCatalogo && (
                <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {textos.cargando}
                </div>
              )
            ) : ordenados.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
                {textos.vacia}
              </p>
            ) : (
              <>
                <div aria-hidden="true" className="hidden items-center gap-2 px-3 pb-1.5 text-xs text-muted-foreground sm:flex">
                  <span className="w-11 shrink-0 pointer-coarse:w-17" />
                  <span className="min-w-[8rem] flex-1">Nombre</span>
                  <span className="w-40 shrink-0">{comercial ? "Se puede desmarcar" : "Nombre corto en la lista"}</span>
                  <span className="w-16 shrink-0 text-right">Marcados</span>
                  <span className="w-[3.25rem] shrink-0" />
                </div>
                <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={alSoltar}>
                  <SortableContext items={ordenados.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {ordenados.map((item) => (
                        <FilaItem
                          key={item.id}
                          grupo={grupo}
                          item={item}
                          marcas={detalle?.marcas[item.id]}
                          confirmando={confirmando === item.id}
                          onConfirmar={() => setConfirmando(item.id)}
                          onCancelar={() => setConfirmando(null)}
                          onGuardar={guardar}
                          onEliminar={eliminar}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>
              </>
            )}
          </section>

          {detalle && detalle.eliminados.length > 0 && (
            <Eliminados grupo={grupo} items={detalle.eliminados} marcas={detalle.marcas} onRestaurar={restaurar} />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <GripVertical className="h-3.5 w-3.5 shrink-0" />
            Arrastra para cambiar el orden. Al renombrar un ítem se conservan sus marcas.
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

function NuevoItem({ grupo, onCrear }: { grupo: GrupoChecklist; onCrear: (datos: DatosNuevoItem) => Promise<boolean> }) {
  const [nombre, setNombre] = useState("");
  const [corto, setCorto] = useState("");
  const [reversible, setReversible] = useState(true);
  const [creando, setCreando] = useState(false);
  const limpio = limpiarTextoChecklist(nombre);
  const comercial = grupo === "comercial";

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limpio || creando) return;
    setCreando(true);
    const ok = await onCrear(
      comercial
        ? { nombre: limpio, corto: null, reversible }
        : { nombre: limpio, corto: limpiarTextoChecklist(corto) || null }
    );
    setCreando(false);
    if (ok) {
      setNombre("");
      setCorto("");
      setReversible(true);
    }
  };

  return (
    <section aria-labelledby={`${grupo}-nuevo`} className="rounded-lg border border-dashed border-border bg-muted/30 p-3">
      <h3 id={`${grupo}-nuevo`} className="mb-2 text-sm font-medium">
        Nuevo ítem
      </h3>
      <form onSubmit={enviar} className="flex flex-wrap items-center gap-2">
        <input
          autoFocus
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder={TEXTOS[grupo].ejemplo}
          maxLength={MAX_NOMBRE_CHECKLIST}
          aria-label="Nombre del ítem nuevo"
          className={`${INPUT} min-w-[10rem] flex-1`}
        />
        {comercial ? (
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-2.5 text-sm pointer-coarse:h-11">
            <input
              type="checkbox"
              checked={reversible}
              onChange={(e) => setReversible(e.target.checked)}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
            Se puede desmarcar
          </label>
        ) : (
          <input
            value={corto}
            onChange={(e) => setCorto(e.target.value)}
            placeholder="Nombre corto (opcional)"
            maxLength={MAX_CORTO_CHECKLIST}
            aria-label="Nombre corto del ítem nuevo en la lista"
            className={`${INPUT} w-48`}
          />
        )}
        <button
          type="submit"
          disabled={!limpio || creando}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
        >
          {creando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Agregar
        </button>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">
        {comercial
          ? "Si no se puede desmarcar, una vez marcado queda fijo, como Anticipo o Citación."
          : "El nombre corto es el que sale en la columna «Checklist» de la vista Lista; si lo dejas vacío, sale el nombre completo."}
      </p>
    </section>
  );
}

function FilaItem({
  grupo,
  item,
  marcas,
  confirmando,
  onConfirmar,
  onCancelar,
  onGuardar,
  onEliminar,
}: {
  grupo: GrupoChecklist;
  item: ItemChecklist;
  marcas: number | undefined;
  confirmando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
  onGuardar: (item: ItemChecklist, cambios: CambiosItem) => Promise<ItemChecklist | null>;
  onEliminar: (item: ItemChecklist) => Promise<boolean>;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const [nombre, setNombre] = useState(item.nombre);
  const [corto, setCorto] = useState(item.corto ?? "");
  const [reversible, setReversible] = useState(item.reversible);
  const [ocupado, setOcupado] = useState<null | "guardando" | "eliminando">(null);
  const [guardado, setGuardado] = useState(false);
  const esperaGuardado = useRef<ReturnType<typeof setTimeout> | null>(null);
  const comercial = grupo === "comercial";

  useEffect(() => setNombre(item.nombre), [item.nombre]);
  useEffect(() => setCorto(item.corto ?? ""), [item.corto]);
  useEffect(() => setReversible(item.reversible), [item.reversible]);
  useEffect(
    () => () => {
      if (esperaGuardado.current) clearTimeout(esperaGuardado.current);
    },
    []
  );

  const aplicar = async (cambios: CambiosItem, sincronizar: (actualizado: ItemChecklist | null) => void) => {
    setOcupado("guardando");
    const actualizado = await onGuardar(item, cambios);
    setOcupado(null);
    sincronizar(actualizado);
    if (!actualizado) return;
    setGuardado(true);
    if (esperaGuardado.current) clearTimeout(esperaGuardado.current);
    esperaGuardado.current = setTimeout(() => setGuardado(false), 1800);
  };

  const guardarNombre = () => {
    const limpio = limpiarTextoChecklist(nombre);
    if (!limpio || limpio === item.nombre) {
      setNombre(item.nombre);
      return;
    }
    void aplicar({ nombre: limpio }, (actualizado) => setNombre(actualizado?.nombre ?? item.nombre));
  };

  const guardarCorto = () => {
    const limpio = limpiarTextoChecklist(corto) || null;
    if (limpio === item.corto) {
      setCorto(item.corto ?? "");
      return;
    }
    void aplicar({ corto: limpio }, (actualizado) => setCorto((actualizado ? actualizado.corto : item.corto) ?? ""));
  };

  const guardarReversible = (valor: boolean) => {
    setReversible(valor);
    void aplicar({ reversible: valor }, (actualizado) => setReversible(actualizado ? actualizado.reversible : item.reversible));
  };

  const teclas = (cambiado: boolean, revertir: () => void) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === "Escape" && cambiado) {
      e.stopPropagation();
      revertir();
    }
  };

  const eliminar = async () => {
    setOcupado("eliminando");
    const ok = await onEliminar(item);
    if (!ok) setOcupado(null);
  };

  const Icono = iconoDe(grupo, item);
  const eliminando = ocupado === "eliminando";
  const reglaFija = item.columna !== null;
  const fijo = esItemFijo(item);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative bg-card px-3 py-2.5 first:rounded-t-lg last:rounded-b-lg ${isDragging ? "z-10 shadow-lg ring-1 ring-border" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Mover ${item.nombre}`}
          title="Arrastra para cambiar el orden"
          className="shrink-0 cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing pointer-coarse:p-3.5"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <Icono className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        {fijo ? (
          <div
            title="Es fijo: no se puede eliminar ni cambiar el nombre"
            className="flex h-8 min-w-[8rem] flex-1 items-center gap-1.5 rounded-md border border-input bg-muted/60 px-2.5 text-sm text-foreground/80 pointer-coarse:h-11"
          >
            <span className="truncate">{item.nombre}</span>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-200 px-1.5 py-px text-[10px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Fijo
            </span>
          </div>
        ) : (
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onBlur={guardarNombre}
            onKeyDown={teclas(nombre !== item.nombre, () => setNombre(item.nombre))}
            maxLength={MAX_NOMBRE_CHECKLIST}
            aria-label={`Nombre de ${item.nombre}`}
            disabled={eliminando}
            className={`${INPUT} min-w-[8rem] flex-1`}
          />
        )}
        {comercial ? (
          <label
            className={reglaFija ? "flex w-40 shrink-0 cursor-not-allowed items-center gap-2 text-xs text-muted-foreground" : "flex w-40 shrink-0 cursor-pointer items-center gap-2 text-xs"}
            title={
              reglaFija
                ? "Es uno de los ítems de siempre: su regla no se cambia"
                : "Si no se puede desmarcar, una vez marcado queda fijo"
            }
          >
            <input
              type="checkbox"
              checked={reversible}
              onChange={(e) => guardarReversible(e.target.checked)}
              disabled={reglaFija || ocupado !== null}
              aria-label={`${item.nombre} se puede desmarcar`}
              className="h-4 w-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
            />
            <span>{reversible ? "Sí" : "No, queda fijo"}</span>
          </label>
        ) : (
          <input
            value={corto}
            onChange={(e) => setCorto(e.target.value)}
            onBlur={guardarCorto}
            onKeyDown={teclas(corto !== (item.corto ?? ""), () => setCorto(item.corto ?? ""))}
            maxLength={MAX_CORTO_CHECKLIST}
            placeholder={limpiarTextoChecklist(nombre) || item.nombre}
            aria-label={`Nombre corto de ${item.nombre} en la lista`}
            title="Lo que sale en la columna «Checklist» de la vista Lista. Si está vacío, sale el nombre."
            disabled={eliminando}
            className={`${INPUT} w-40 shrink-0`}
          />
        )}
        <Marcas n={marcas} />
        <span className="flex w-4 shrink-0 justify-center" aria-live="polite">
          {ocupado === "guardando" ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Guardando" />
          ) : guardado ? (
            <Check className="h-4 w-4 text-green-600" aria-label="Guardado" />
          ) : null}
        </span>
        {fijo ? (
          <span
            role="img"
            aria-label={`${item.nombre} es fijo: no se puede eliminar`}
            title="Fijo: no se puede eliminar"
            className="shrink-0 rounded-md p-1.5 text-muted-foreground/60"
          >
            <Lock className="h-4 w-4" />
          </span>
        ) : (
          <button
            type="button"
            onClick={onConfirmar}
            disabled={ocupado !== null}
            aria-label={`Eliminar ${item.nombre}`}
            title="Eliminar"
            className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-950/40 area-tactil"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {item.columna === COLUMNA_AUTOMATICA_CHECKLIST && (
        <p className="mt-1.5 text-xs text-muted-foreground sm:pl-[3.25rem] pointer-coarse:sm:pl-19">
          Se marca solo cuando «Estado documentos» queda en Aprobados, en la pestaña Reportes.
        </p>
      )}

      {confirmando && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <span className="min-w-0 flex-1">
            ¿Eliminar «{item.nombre}» de {TEXTOS[grupo].donde}? Deja de verse en todas las agendas. {mensajeMarcas(marcas)}{" "}
            Puedes restaurarlo desde «Eliminados».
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

function mensajeMarcas(marcas: number | undefined): string {
  if (marcas === undefined) return "Las marcas que tenga se guardan.";
  if (marcas === 0) return "No está marcado en ningún servicio.";
  return `Está marcado en ${plural(marcas, "servicio", "servicios")}; esas marcas se guardan.`;
}

function Marcas({ n }: { n: number | undefined }) {
  const ubicacion = "w-16 shrink-0 text-right text-xs tabular-nums text-muted-foreground";
  if (n === undefined) return <span className={ubicacion}>…</span>;
  const detalle = n === 0 ? "No está marcado en ningún servicio" : `Marcado en ${plural(n, "servicio", "servicios")}`;
  return (
    <span className={`${ubicacion} inline-flex items-center justify-end gap-1`} title={detalle}>
      <span className="sr-only">{detalle}</span>
      <Check className="h-3 w-3" aria-hidden="true" />
      <span aria-hidden="true">{n}</span>
    </span>
  );
}

function Eliminados({
  grupo,
  items,
  marcas,
  onRestaurar,
}: {
  grupo: GrupoChecklist;
  items: ItemChecklist[];
  marcas: Record<string, number>;
  onRestaurar: (item: ItemChecklist) => Promise<boolean>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [restaurando, setRestaurando] = useState<string | null>(null);

  const restaurar = async (item: ItemChecklist) => {
    setRestaurando(item.id);
    await onRestaurar(item);
    setRestaurando(null);
  };

  return (
    <section>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="inline-flex cursor-pointer items-center gap-1 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground area-tactil"
      >
        <ChevronRight className={`h-4 w-4 transition-transform ${abierto ? "rotate-90" : ""}`} />
        Eliminados <span className="font-normal">({items.length})</span>
      </button>
      {abierto && (
        <ul className="mt-2 divide-y divide-border rounded-lg border border-dashed border-border">
          {items.map((item) => {
            const Icono = iconoDe(grupo, item);
            return (
              <li key={item.id} className="flex items-center gap-2 px-3 py-2">
                <Icono className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {item.nombre}
                  {item.corto && <span className="text-xs"> · en la lista «{item.corto}»</span>}
                </span>
                <Marcas n={marcas[item.id]} />
                <button
                  type="button"
                  onClick={() => void restaurar(item)}
                  disabled={restaurando !== null}
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
                >
                  {restaurando === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" />
                  )}
                  Restaurar
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
