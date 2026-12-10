"use client";

import React, { useState } from "react";
import {
  ArrowDown, ArrowUp, EyeOff, FileText, Loader2, Pencil, Plus, Power, Trash2,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useRegistroAbiertoEnUrl } from "@/hooks/useRegistroUrl";
import { COLOR_FORMULARIO_UI, LIMITES, type Formulario } from "@/lib/pqrs/tipos";
import {
  botonIcono, botonPrimario, botonSecundarioCompacto, chipClass,
} from "../../agendaLogistica/rutas/components/ui";
import type { useFormularios } from "../hooks/usePqrs";
import EditorFormulario from "./EditorFormulario";
import IconoPqrs from "./IconoPqrs";

type Api = ReturnType<typeof useFormularios>;

export default function Formularios({ api }: { api: Api }) {
  const { toast } = useToast();
  const { formularios, loading, error, guardar, eliminar, ordenar } = api;
  const [editando, setEditando] = useState<Formulario | "nuevo" | null>(null);
  const [ocupado, setOcupado] = useState<number | null>(null);

  useRegistroAbiertoEnUrl(
    "formulario",
    editando === null ? null : editando === "nuevo" ? "nuevo" : String(editando.id),
    (id) => {
      if (id === "nuevo") {
        if (formularios.length >= LIMITES.formularios) return false;
        setEditando("nuevo");
        return true;
      }
      const f = formularios.find((x) => String(x.id) === id);
      if (f) setEditando(f);
      return !!f;
    },
    !loading && !error
  );

  if (editando) {
    return (
      <EditorFormulario
        key={editando === "nuevo" ? "nuevo" : editando.id}
        formulario={editando === "nuevo" ? null : editando}
        todos={formularios}
        onGuardar={guardar}
        onCerrar={() => setEditando(null)}
      />
    );
  }

  const mover = async (id: number, delta: -1 | 1) => {
    const ids = formularios.map((f) => f.id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try {
      await ordenar(ids);
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo cambiar el orden", description: (e as Error).message });
    }
  };

  const alternarActivo = async (f: Formulario) => {
    setOcupado(f.id);
    try {
      const { id: _id, clave: _c, orden: _o, totalEnvios: _t, updatedAt: _u, ...resto } = f;
      await guardar({ ...resto, activo: !f.activo }, f.id);
      toast({
        variant: "success",
        title: f.activo ? "Formulario desactivado" : "Formulario activado",
        description: f.activo
          ? `«${f.nombre}» ya no aparece en Prestadores. Sus envíos se conservan.`
          : `«${f.nombre}» ya aparece en Prestadores.`,
      });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo cambiar", description: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  };

  const borrar = async (f: Formulario) => {
    if (!window.confirm(`¿Eliminar el formulario «${f.nombre}» y sus campos? No se puede deshacer.`)) return;
    setOcupado(f.id);
    try {
      await eliminar(f.id);
      toast({ variant: "success", title: "Formulario eliminado", description: `Se eliminó «${f.nombre}».` });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo eliminar", description: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  };

  const activos = formularios.filter((f) => f.activo).length;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setEditando("nuevo")}
          disabled={formularios.length >= LIMITES.formularios}
          className={`${botonPrimario} pointer-coarse:h-11`}
          title={formularios.length >= LIMITES.formularios ? `Máximo ${LIMITES.formularios} formularios` : undefined}
        >
          <Plus className="h-4 w-4" />
          Nuevo formulario
        </button>
        {formularios.length >= LIMITES.formularios && (
          <p className="hidden pointer-coarse:block order-first self-center mr-3 text-[13px] text-muted-foreground">Máximo {LIMITES.formularios} formularios</p>
        )}
      </div>

      {!loading && formularios.length > 0 && activos === 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-100">
          Ningún formulario está activo: en Prestadores el módulo aparece vacío.
        </div>
      )}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-200">
          {error}
        </div>
      ) : loading && formularios.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-2" />
          <p className="text-sm text-muted-foreground">Cargando formularios…</p>
        </div>
      ) : formularios.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <p className="text-base font-medium text-foreground">No hay formularios</p>
          <p className="mt-1 text-sm text-muted-foreground">Crea el primero para que los prestadores puedan escribir.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {formularios.map((f, i) => {
            const color = COLOR_FORMULARIO_UI[f.color];
            const visibles = f.campos.filter((c) => c.activo);
            return (
              <li
                key={f.id}
                className={`rounded-xl border border-border border-l-4 ${color.borde} bg-card shadow-sm ${f.activo ? "" : "opacity-75"}`}
              >
                <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className={`grid h-12 w-12 flex-shrink-0 place-items-center rounded-xl ring-1 ${color.chip}`} aria-hidden>
                    <IconoPqrs nombre={f.icono} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-foreground">{f.nombre}</h3>
                      {f.activo ? (
                        <span className={`${chipClass} bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 ring-emerald-400/40`}>Activo</span>
                      ) : (
                        <span className={`${chipClass} bg-muted text-muted-foreground ring-border`}>Inactivo</span>
                      )}
                      {f.permiteAnonimo && (
                        <span className={`${chipClass} bg-violet-500/10 text-violet-700 dark:text-violet-300 ring-violet-400/30`}>
                          <EyeOff className="h-3.5 w-3.5" />
                          Permite anónimo
                        </span>
                      )}
                    </div>
                    {f.descripcion && <p className="mt-0.5 text-sm text-muted-foreground">{f.descripcion}</p>}
                    <p className="mt-1 text-[13px] text-muted-foreground">
                      <FileText className="mr-1 inline h-3.5 w-3.5" />
                      {visibles.length} campo{visibles.length === 1 ? "" : "s"}:{" "}
                      {visibles.map((c) => c.etiqueta).join(" · ") || "ninguno visible"}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      {f.totalEnvios} envío{f.totalEnvios === 1 ? "" : "s"} recibido{f.totalEnvios === 1 ? "" : "s"}
                    </p>
                    {f.totalEnvios > 0 && (
                      <p className="hidden pointer-coarse:block mt-0.5 text-[13px] text-muted-foreground">Tiene envíos: desactívalo en vez de eliminarlo.</p>
                    )}
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-1 movil:w-full movil:flex-wrap">
                    <button type="button" onClick={() => mover(f.id, -1)} disabled={i === 0} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Subir ${f.nombre}`} title="Subir">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => mover(f.id, 1)} disabled={i === formularios.length - 1} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Bajar ${f.nombre}`} title="Bajar">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => alternarActivo(f)}
                      disabled={ocupado === f.id}
                      className={`${botonSecundarioCompacto} pointer-coarse:h-11`}
                    >
                      {ocupado === f.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
                      {f.activo ? "Desactivar" : "Activar"}
                    </button>
                    <button type="button" onClick={() => setEditando(f)} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
                      <Pencil className="h-4 w-4" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => borrar(f)}
                      disabled={f.totalEnvios > 0 || ocupado === f.id}
                      className={botonIcono + " hover:text-red-600! pointer-coarse:h-11 pointer-coarse:w-11"}
                      aria-label={`Eliminar ${f.nombre}`}
                      title={f.totalEnvios > 0 ? "Tiene envíos: desactívalo en vez de eliminarlo" : "Eliminar"}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
