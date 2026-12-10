"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, FileSignature, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useRegistroAbiertoEnUrl } from "@/hooks/useRegistroUrl";
import { fetchPanel, jsonOError } from "@/lib/fetch-panel";
import { anioColombia, diaColombia } from "@/lib/hora-colombia";
import { LIMITES_CONTRATO, PRIMER_ANIO_CONTRATO, type PlantillaContrato, type PlantillaContratoEntrada } from "@/lib/contratos-prestadores/tipos";
import { botonIcono, botonPrimario, botonSecundarioCompacto, chipClass } from "../agendaLogistica/rutas/components/ui";
import { fechaHoraLarga } from "../quejasSugerencias/utils";
import EditorContrato from "./EditorContrato";

/**
 * Contactos Prestadores › Contratos: un contrato por año. El habilitado del año en
 * curso es el que el prestador llena y firma en Prestadores (Mi cuenta › Documentos);
 * el PDF queda en sus documentos. Se edita todo el texto y se escoge qué datos escribe.
 */
export default function ContratosPrestadores() {
  const { toast } = useToast();
  const [plantillas, setPlantillas] = useState<PlantillaContrato[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editando, setEditando] = useState<PlantillaContrato | "nuevo" | null>(null);
  const [borrando, setBorrando] = useState<number | null>(null);

  // El directorio de contactos tiene un atajo viejo: Escape lleva a una ruta que ya no existe
  // y se perdería lo que no se ha guardado. Aquí no se deja llegar hasta ese atajo.
  useEffect(() => {
    const frenar = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.stopPropagation();
    };
    document.addEventListener("keydown", frenar);
    return () => document.removeEventListener("keydown", frenar);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const data = await jsonOError<{ plantillas: PlantillaContrato[] }>(await fetchPanel("/api/contratos-prestadores"), "No se pudieron cargar los contratos");
        setPlantillas(data.plantillas);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  useRegistroAbiertoEnUrl(
    "contrato",
    editando === null ? null : editando === "nuevo" ? "nuevo" : String(editando.id),
    (id) => {
      if (id === "nuevo") {
        setEditando("nuevo");
        return true;
      }
      const p = plantillas.find((x) => String(x.id) === id);
      if (p) setEditando(p);
      return !!p;
    },
    !cargando && !error
  );

  const guardar = useCallback(async (p: PlantillaContratoEntrada, id: number | null) => {
    const res = await fetchPanel(id ? `/api/contratos-prestadores/${id}` : "/api/contratos-prestadores", {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
    const { plantilla } = await jsonOError<{ plantilla: PlantillaContrato }>(res, "No se pudo guardar el contrato");
    // Mismo orden que la API: el año más reciente primero
    setPlantillas((prev) => (id ? prev.map((x) => (x.id === id ? plantilla : x)) : [...prev, plantilla]).sort((x, y) => y.anio - x.anio || y.id - x.id));
    return plantilla;
  }, []);

  const eliminar = async (p: PlantillaContrato) => {
    if (!window.confirm(`¿Eliminar el contrato «${p.nombre}»? No se puede deshacer.`)) return;
    setBorrando(p.id);
    try {
      await jsonOError(await fetchPanel(`/api/contratos-prestadores/${p.id}`, { method: "DELETE" }), "No se pudo eliminar el contrato");
      setPlantillas((prev) => prev.filter((x) => x.id !== p.id));
      toast({ variant: "success", title: "Contrato eliminado", description: `Se eliminó «${p.nombre}».` });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo eliminar", description: (e as Error).message });
    } finally {
      setBorrando(null);
    }
  };

  const hoy = anioColombia();
  const habilitado = (anio: number) => plantillas.some((p) => p.anio === anio && p.activo);
  const avisos = cargando || error ? [] : [
    hoy >= PRIMER_ANIO_CONTRATO && !habilitado(hoy) && `No hay contrato habilitado para ${hoy}: los prestadores sin contrato de ${hoy} no tienen cuál firmar.`,
    diaColombia(new Date()).slice(5, 7) === "12" && hoy + 1 >= PRIMER_ANIO_CONTRATO && !habilitado(hoy + 1) &&
      `Todavía no hay contrato habilitado para ${hoy + 1}. Desde el 1 de enero nadie podrá marcar disponibilidad sin firmarlo.`,
  ].filter((a): a is string => Boolean(a));

  if (editando) {
    return (
      <EditorContrato
        key={editando === "nuevo" ? "nuevo" : editando.id}
        plantilla={editando === "nuevo" ? null : editando}
        anioNuevo={Math.max(PRIMER_ANIO_CONTRATO - 1, hoy - 1, ...plantillas.map((p) => p.anio)) + 1}
        onGuardar={guardar}
        onCerrar={() => setEditando(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4 movil:flex-wrap">
        <p className="text-sm text-muted-foreground">
          Cada contrato es de un año: los prestadores llenan y firman el habilitado del año en curso desde Mi cuenta › Documentos, y el PDF queda
          en su perfil. Sin el contrato del año no pueden marcar disponibilidad. Empieza el 1 de enero de {PRIMER_ANIO_CONTRATO}: en 2026 siguen
          subiendo el contrato como siempre, y el que ya tienen subido vale hasta el 31 de diciembre de 2026.
        </p>
        <button
          type="button"
          onClick={() => setEditando("nuevo")}
          disabled={cargando || plantillas.length >= LIMITES_CONTRATO.plantillas}
          className={`${botonPrimario} shrink-0 pointer-coarse:h-11`}
        >
          <Plus className="h-4 w-4" />
          Nuevo contrato
        </button>
      </div>

      {avisos.map((a) => (
        <div key={a} className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200" role="status">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          {a}
        </div>
      ))}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">{error}</div>
      ) : cargando ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader2 className="mb-2 h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Cargando contratos…</p>
        </div>
      ) : plantillas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-12 text-center">
          <p className="text-base font-medium text-foreground">No hay contratos</p>
          <p className="mt-1 text-sm text-muted-foreground">«Nuevo contrato» arranca con el texto del contrato de prestación de servicios.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {plantillas.map((p) => {
            const datos = p.campos.length;
            return (
              <li key={p.id} className={`rounded-xl border border-border bg-card shadow-sm ${p.activo ? "" : "opacity-75"}`}>
                <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <FileSignature className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-foreground">{p.nombre}</h3>
                      <span className={`${chipClass} bg-sky-500/10 text-sky-800 ring-sky-400/40 tabular-nums dark:text-sky-300`}>{p.anio}</span>
                      {p.activo ? (
                        <span className={`${chipClass} bg-emerald-500/10 text-emerald-800 ring-emerald-400/40 dark:text-emerald-300`}>Habilitado</span>
                      ) : (
                        <span className={`${chipClass} bg-muted text-muted-foreground ring-border`}>Sin habilitar</span>
                      )}
                    </div>
                    {p.descripcion && <p className="mt-0.5 text-sm text-muted-foreground">{p.descripcion}</p>}
                    <p className="mt-1 text-[13px] text-muted-foreground">
                      {datos === 0 ? "El prestador no llena datos" : `El prestador llena ${datos} dato${datos === 1 ? "" : "s"}: ${p.campos.map((c) => c.etiqueta).join(", ")}`}
                    </p>
                    {p.updatedAt && (
                      <p className="mt-0.5 text-[13px] text-muted-foreground">
                        Cambiado el {fechaHoraLarga(p.updatedAt)}
                        {p.updatedBy && p.updatedBy !== "sistema" ? ` por ${p.updatedBy}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-1 movil:w-full">
                    <button type="button" onClick={() => setEditando(p)} className={`${botonSecundarioCompacto} pointer-coarse:h-11`}>
                      <Pencil className="h-4 w-4" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => eliminar(p)}
                      disabled={borrando === p.id}
                      className={`${botonIcono} hover:text-red-600! pointer-coarse:h-11 pointer-coarse:w-11`}
                      aria-label={`Eliminar ${p.nombre}`}
                      title="Eliminar"
                    >
                      {borrando === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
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
