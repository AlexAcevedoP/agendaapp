"use client";

import React, { useState } from "react";
import { ArrowDown, ArrowUp, FileText, Loader2, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useRegistroAbiertoEnUrl } from "@/hooks/useRegistroUrl";
import { LIMITES_HV, type FormularioHv } from "@/lib/hojas-vida/tipos";
import { botonIcono, botonPrimario, botonSecundarioCompacto, chipClass } from "../../agendaLogistica/rutas/components/ui";
import EditorHojaVida from "./EditorHojaVida";
import type { useFormulariosHv } from "./useHojasVida";

type Api = ReturnType<typeof useFormulariosHv>;

export default function ListaHojasVida({ api }: { api: Api }) {
  const { toast } = useToast();
  const { formularios, loading, error, guardar, eliminar, ordenar } = api;
  const [editando, setEditando] = useState<FormularioHv | "nueva" | null>(null);
  const [ocupado, setOcupado] = useState<number | null>(null);

  useRegistroAbiertoEnUrl(
    "hojaVida",
    editando === null ? null : editando === "nueva" ? "nueva" : String(editando.id),
    (id) => {
      if (id === "nueva") {
        if (formularios.length >= LIMITES_HV.formularios) return false;
        setEditando("nueva");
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
      <EditorHojaVida
        key={editando === "nueva" ? "nueva" : editando.id}
        formulario={editando === "nueva" ? null : editando}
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

  const alternarActivo = async (f: FormularioHv) => {
    setOcupado(f.id);
    try {
      const { id: _i, clave: _c, orden: _o, totalEnvios: _t, updatedAt: _u, ...resto } = f;
      await guardar({ ...resto, activo: !f.activo }, f.id);
      toast({ variant: "success", title: f.activo ? "Hoja de vida desactivada" : "Hoja de vida activada", description: `«${f.titulo}» ${f.activo ? "ya no aparece" : "ya aparece"} en Prestadores.` });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo cambiar", description: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  };

  const borrar = async (f: FormularioHv) => {
    if (!window.confirm(`¿Eliminar «${f.titulo}» y todos sus campos? No se puede deshacer.`)) return;
    setOcupado(f.id);
    try {
      await eliminar(f.id);
      toast({ variant: "success", title: "Hoja de vida eliminada", description: `Se eliminó «${f.titulo}».` });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo eliminar", description: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4 movil:flex-wrap">
        <p className="text-sm text-muted-foreground">
          Cualquier prestador puede subir cualquiera de las activas a uno de sus servicios; no depende de su función.
        </p>
        <button type="button" onClick={() => setEditando("nueva")} disabled={formularios.length >= LIMITES_HV.formularios} className={`${botonPrimario} pointer-coarse:h-11`}>
          <Plus className="h-4 w-4" />
          Nueva hoja de vida
        </button>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">{error}</div>
      ) : loading && formularios.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Cargando hojas de vida…</p>
        </div>
      ) : formularios.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <p className="text-base font-medium text-foreground">No hay hojas de vida</p>
          <p className="mt-1 text-sm text-muted-foreground">Crea la primera para que los prestadores puedan diligenciarla.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {formularios.map((f, i) => {
            const preguntas = f.campos.filter((c) => c.activo && c.tipo !== "seccion" && c.tipo !== "texto_fijo");
            const fotos = preguntas.filter((c) => c.tipo === "imagen").length;
            return (
              <li key={f.id} className={`rounded-xl border border-border bg-card shadow-sm ${f.activo ? "" : "opacity-75"}`}>
                <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="grid h-14 w-24 flex-shrink-0 place-items-center overflow-hidden rounded-lg bg-[#eceefb] px-2">
                    {f.logoIzquierdo ? <img src={f.logoIzquierdo} alt="" className="max-h-11 max-w-full object-contain" /> : <FileText className="h-6 w-6 text-muted-foreground" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-foreground">{f.titulo}</h3>
                      {f.activo ? (
                        <span className={`${chipClass} bg-emerald-500/10 text-emerald-800 ring-emerald-400/40 dark:text-emerald-300`}>Activa</span>
                      ) : (
                        <span className={`${chipClass} bg-muted text-muted-foreground ring-border`}>Inactiva</span>
                      )}
                    </div>
                    {f.descripcion && <p className="mt-0.5 text-sm text-muted-foreground">{f.descripcion}</p>}
                    <p className="mt-1 text-[13px] text-muted-foreground">
                      {preguntas.length} preguntas{fotos ? ` · ${fotos} foto${fotos === 1 ? "" : "s"}` : ""} ·{" "}
                      {f.totalEnvios} diligenciada{f.totalEnvios === 1 ? "" : "s"}
                    </p>
                    {f.totalEnvios > 0 && (
                      <p className="hidden pointer-coarse:block mt-0.5 text-[13px] text-muted-foreground">Ya se diligenció: desactívala en vez de eliminarla.</p>
                    )}
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-1 movil:w-full movil:flex-wrap">
                    <button type="button" onClick={() => mover(f.id, -1)} disabled={i === 0} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Subir ${f.titulo}`} title="Subir"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" onClick={() => mover(f.id, 1)} disabled={i === formularios.length - 1} className={`${botonIcono} pointer-coarse:h-11 pointer-coarse:w-11`} aria-label={`Bajar ${f.titulo}`} title="Bajar"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" onClick={() => alternarActivo(f)} disabled={ocupado === f.id} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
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
                      aria-label={`Eliminar ${f.titulo}`}
                      title={f.totalEnvios > 0 ? "Ya se diligenció: desactívala en vez de eliminarla" : "Eliminar"}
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
