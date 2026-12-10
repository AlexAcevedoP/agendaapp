"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Loader2, Lock, Plus, Trash2, X } from "lucide-react";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { avisarTagsEditados, useTagsServicio } from "@/hooks/useTagsServicio";
import { PALETA_SUGERIDA, type TagServicio, colorTexto, normalizarCodigo } from "@/lib/tags-servicio";

interface EditarTagsModalProps {
  abierto: boolean;
  onCerrar: () => void;
  onEliminado?: (valor: string) => void;
}

type CambiosTag = { label?: string; color?: string };

const CHIP = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium";
const MAX_NOMBRE = 60;

const textoServicios = (n: number) => `${n} ${n === 1 ? "servicio" : "servicios"}`;

export default function EditarTagsModal({ abierto, onCerrar, onEliminado }: EditarTagsModalProps) {
  const { tags, cargado, error: errorCatalogo } = useTagsServicio();
  const [uso, setUso] = useState<Map<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoColor, setNuevoColor] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [paletaAbierta, setPaletaAbierta] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [mostrarOriginales, setMostrarOriginales] = useState(false);

  const personalizados = useMemo(() => tags.filter((t) => t.editable), [tags]);
  const originales = useMemo(() => tags.filter((t) => !t.editable), [tags]);

  const colorSugerido = useMemo(() => {
    const usados = new Set(tags.map((t) => t.color.toLowerCase()));
    return PALETA_SUGERIDA.find((c) => !usados.has(c)) ?? PALETA_SUGERIDA[0];
  }, [tags]);
  const colorNuevo = nuevoColor ?? colorSugerido;

  useEffect(() => {
    if (!abierto) return;
    let vigente = true;
    setError(null);
    setUso(null);
    setNuevoNombre("");
    setNuevoColor(null);
    setPaletaAbierta(null);
    setConfirmando(null);
    (async () => {
      try {
        const res = await fetchPanel("/api/tags-servicio?uso=1", { cache: "no-store" });
        const json = await jsonOError<{ uso?: Record<string, number> }>(res, "No se pudo saber en cuántos servicios está cada tag");
        if (vigente) setUso(new Map(Object.entries(json.uso ?? {}).map(([valor, n]) => [normalizarCodigo(valor), n])));
      } catch (err: any) {
        if (vigente) setError(err.message);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [abierto]);

  if (!abierto || typeof document === "undefined") return null;

  const alternarPaleta = (id: string) => setPaletaAbierta((actual) => (actual === id ? null : id));

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = nuevoNombre.trim();
    if (!label || creando) return;
    setCreando(true);
    setError(null);
    try {
      const res = await fetchPanel("/api/tags-servicio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, color: colorNuevo }),
      });
      const { tag } = await jsonOError<{ tag: TagServicio }>(res, "No se pudo crear el tag");
      setUso((prev) => (prev ? new Map(prev).set(normalizarCodigo(tag.value), 0) : prev));
      setNuevoNombre("");
      setNuevoColor(null);
      setPaletaAbierta(null);
      await avisarTagsEditados();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreando(false);
    }
  };

  const guardar = async (tag: TagServicio, cambios: CambiosTag): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(`/api/tags-servicio/${encodeURIComponent(tag.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cambios),
      });
      await jsonOError(res, "No se pudo guardar el tag");
      await avisarTagsEditados();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const eliminar = async (tag: TagServicio): Promise<boolean> => {
    setError(null);
    try {
      const res = await fetchPanel(`/api/tags-servicio/${encodeURIComponent(tag.id)}`, { method: "DELETE" });
      await jsonOError(res, "No se pudo eliminar el tag");
      setConfirmando(null);
      await avisarTagsEditados();
      onEliminado?.(tag.value);
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (confirmando) setConfirmando(null);
    else if (paletaAbierta) setPaletaAbierta(null);
    else onCerrar();
  };

  const mensajeError = error || errorCatalogo;

  return createPortal(
    <div
      className="fixed inset-0 z-[12000] flex items-center justify-center bg-black/50 p-4 hoja:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      onKeyDown={alTeclear}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="editar-tags-titulo"
        tabIndex={-1}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-2xl outline-none hoja:h-dvh hoja:max-h-none hoja:max-w-none hoja:rounded-none hoja:border-0"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id="editar-tags-titulo" className="text-base font-semibold">
              Editar tags
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Los tags personalizados se pueden elegir en cualquier cotización y se ven con su color en todos los
              calendarios. También aparecen en el formulario de servicio de Joget.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground area-tactil hoja:inline-flex hoja:h-11 hoja:w-11 hoja:items-center hoja:justify-center hoja:p-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
          {mensajeError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {mensajeError}
            </div>
          )}

          <section aria-labelledby="nuevo-tag-titulo">
            <h3 id="nuevo-tag-titulo" className="mb-2 text-sm font-medium">
              Nuevo tag
            </h3>
            <form onSubmit={crear} className="flex flex-wrap items-center gap-2">
              <BotonColor
                color={colorNuevo}
                abierto={paletaAbierta === "nuevo"}
                onClick={() => alternarPaleta("nuevo")}
                etiqueta="Elegir el color del tag nuevo"
              />
              <input
                autoFocus={typeof window === "undefined" || !window.matchMedia("(pointer: coarse)").matches}
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                placeholder="Nombre del tag"
                maxLength={MAX_NOMBRE}
                aria-label="Nombre del tag nuevo"
                className="h-8 min-w-[10rem] flex-1 rounded-md border border-input bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 pointer-coarse:h-11"
              />
              <VistaPrevia nombre={nuevoNombre.trim()} color={colorNuevo} />
              <button
                type="submit"
                disabled={!nuevoNombre.trim() || creando}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11"
              >
                {creando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Agregar
              </button>
            </form>
            {paletaAbierta === "nuevo" && <SelectorColor color={colorNuevo} onElegir={(c) => setNuevoColor(c)} />}
          </section>

          <section aria-labelledby="personalizados-titulo">
            <h3 id="personalizados-titulo" className="mb-2 text-sm font-medium">
              Tags personalizados <span className="font-normal text-muted-foreground">({personalizados.length})</span>
            </h3>
            {!cargado ? (
              <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cargando tags…
              </div>
            ) : personalizados.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">
                Todavía no hay tags personalizados. Crea el primero arriba.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {personalizados.map((tag) => (
                  <FilaTag
                    key={tag.id}
                    tag={tag}
                    uso={uso ? uso.get(normalizarCodigo(tag.value)) ?? 0 : undefined}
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
            )}
          </section>

          {originales.length > 0 && (
            <section>
              <button
                type="button"
                onClick={() => setMostrarOriginales((v) => !v)}
                aria-expanded={mostrarOriginales}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-sm font-medium pointer-coarse:min-h-11"
              >
                <span className="inline-flex flex-wrap items-center gap-x-2">
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                  Tags originales
                  <span className="font-normal text-muted-foreground">
                    ({originales.length}) · no se pueden editar ni eliminar
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${mostrarOriginales ? "rotate-180" : ""}`}
                />
              </button>
              {mostrarOriginales && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {originales.map((tag) => (
                    <span
                      key={tag.id}
                      className={CHIP}
                      style={{ backgroundColor: tag.color, color: colorTexto(tag.color) }}
                    >
                      {tag.label}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        <div className="flex justify-end border-t border-border px-5 py-3">
          <button
            type="button"
            onClick={onCerrar}
            className="h-9 cursor-pointer rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted pointer-coarse:h-11"
          >
            Listo
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function FilaTag({
  tag,
  uso,
  paletaAbierta,
  onAlternarPaleta,
  confirmando,
  onConfirmar,
  onCancelar,
  onGuardar,
  onEliminar,
}: {
  tag: TagServicio;
  uso: number | undefined;
  paletaAbierta: boolean;
  onAlternarPaleta: () => void;
  confirmando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
  onGuardar: (tag: TagServicio, cambios: CambiosTag) => Promise<boolean>;
  onEliminar: (tag: TagServicio) => Promise<boolean>;
}) {
  const [nombre, setNombre] = useState(tag.label);
  const [color, setColor] = useState(tag.color);
  const [ocupado, setOcupado] = useState<null | "nombre" | "color" | "eliminar">(null);
  const [guardado, setGuardado] = useState(false);
  const esperaColor = useRef<ReturnType<typeof setTimeout> | null>(null);
  const esperaGuardado = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setNombre(tag.label), [tag.label]);
  useEffect(() => setColor(tag.color), [tag.color]);
  useEffect(
    () => () => {
      if (esperaColor.current) clearTimeout(esperaColor.current);
      if (esperaGuardado.current) clearTimeout(esperaGuardado.current);
    },
    []
  );

  const marcarGuardado = () => {
    setGuardado(true);
    if (esperaGuardado.current) clearTimeout(esperaGuardado.current);
    esperaGuardado.current = setTimeout(() => setGuardado(false), 1800);
  };

  const guardarNombre = async () => {
    const limpio = nombre.replace(/\s+/g, " ").trim();
    if (!limpio || limpio === tag.label) {
      setNombre(tag.label);
      return;
    }
    setOcupado("nombre");
    const ok = await onGuardar(tag, { label: limpio });
    setOcupado(null);
    if (ok) marcarGuardado();
    else setNombre(tag.label);
  };

  const elegirColor = (nuevo: string, libre: boolean) => {
    setColor(nuevo);
    if (esperaColor.current) clearTimeout(esperaColor.current);
    esperaColor.current = setTimeout(async () => {
      if (nuevo.toLowerCase() === tag.color.toLowerCase()) return;
      setOcupado("color");
      const ok = await onGuardar(tag, { color: nuevo });
      setOcupado(null);
      if (ok) marcarGuardado();
      else setColor(tag.color);
    }, libre ? 500 : 0);
  };

  const eliminar = async () => {
    setOcupado("eliminar");
    const ok = await onEliminar(tag);
    if (!ok) setOcupado(null);
  };

  const vistaPrevia = nombre.replace(/\s+/g, " ").trim() || tag.label;

  return (
    <li className="px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <BotonColor
          color={color}
          abierto={paletaAbierta}
          onClick={onAlternarPaleta}
          etiqueta={`Cambiar el color de ${tag.label}`}
        />
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          onBlur={guardarNombre}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === "Escape" && nombre !== tag.label) {
              e.stopPropagation();
              setNombre(tag.label);
            }
          }}
          maxLength={MAX_NOMBRE}
          aria-label={`Nombre del tag ${tag.label}`}
          disabled={ocupado === "eliminar"}
          className="h-8 min-w-[8rem] flex-1 rounded-md border border-input bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 disabled:opacity-60 pointer-coarse:h-11"
        />
        <VistaPrevia nombre={vistaPrevia} color={color} />
        <span className="w-20 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
          {uso === undefined ? "…" : textoServicios(uso)}
        </span>
        <span className="flex w-4 shrink-0 justify-center" aria-live="polite">
          {ocupado === "nombre" || ocupado === "color" ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Guardando" />
          ) : guardado ? (
            <Check className="h-4 w-4 text-green-600" aria-label="Guardado" />
          ) : null}
        </span>
        <button
          type="button"
          onClick={onConfirmar}
          disabled={ocupado !== null}
          aria-label={`Eliminar ${tag.label}`}
          title="Eliminar"
          className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-red-950/40 pointer-coarse:p-3.5"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {paletaAbierta && <SelectorColor color={color} onElegir={elegirColor} />}

      {confirmando && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <span>
            ¿Eliminar «{tag.label}»?{" "}
            {uso === undefined
              ? "Se quitará de los servicios que lo tengan."
              : uso > 0
                ? `Se quitará de ${textoServicios(uso)}.`
                : "No está en ningún servicio."}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancelar}
              disabled={ocupado === "eliminar"}
              className="h-8 cursor-pointer rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 pointer-coarse:h-11"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={eliminar}
              disabled={ocupado === "eliminar"}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60 pointer-coarse:h-11"
            >
              {ocupado === "eliminar" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Eliminar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function VistaPrevia({ nombre, color }: { nombre: string; color: string }) {
  return (
    <span className="hidden w-40 shrink-0 sm:flex">
      {nombre && (
        <span
          className="block max-w-full truncate rounded-full px-2.5 py-0.5 text-xs font-medium"
          style={{ backgroundColor: color, color: colorTexto(color) }}
          title="Así se ve en los calendarios"
        >
          {nombre}
        </span>
      )}
    </span>
  );
}

function BotonColor({
  color,
  abierto,
  onClick,
  etiqueta,
}: {
  color: string;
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
      className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-1.5 hover:bg-muted pointer-coarse:h-11 pointer-coarse:px-2.5"
    >
      <span className="h-5 w-5 rounded-full border border-black/10" style={{ backgroundColor: color }} />
      <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${abierto ? "rotate-180" : ""}`} />
    </button>
  );
}

function SelectorColor({ color, onElegir }: { color: string; onElegir: (color: string, libre: boolean) => void }) {
  const actual = color.toLowerCase();
  return (
    <div className="mt-2 rounded-lg border border-border bg-muted/40 p-3">
      <div className="flex flex-wrap gap-1.5 pointer-coarse:gap-2" role="group" aria-label="Colores">
        {PALETA_SUGERIDA.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onElegir(c, false)}
            aria-label={`Color ${c}`}
            aria-pressed={c === actual}
            title={c}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-black/10 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:h-11 pointer-coarse:w-11"
            style={{ backgroundColor: c }}
          >
            {c === actual && <Check className="h-4 w-4" style={{ color: colorTexto(c) }} />}
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        Otro color
        <input
          type="color"
          value={actual}
          onChange={(e) => onElegir(e.target.value, true)}
          className="h-7 w-10 cursor-pointer rounded border border-input bg-background p-0.5 pointer-coarse:h-11 pointer-coarse:w-14"
        />
        <span className="font-mono uppercase">{actual}</span>
      </label>
    </div>
  );
}
