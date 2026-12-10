"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Check, ChevronDown, Clock, Copy, Flag, HeartHandshake, Lightbulb, Loader2, MessageSquare, Pin, Wrench,
  type LucideIcon,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  FOCOS_MEJORA, MAX_OTRO_FOCO, MAX_TEXTO_PLAN, ORDEN_FOCOS, guionReunion, type DatosNuevoPlan, type FocoMejora,
} from "@/lib/dotacion-disciplinario";
import { inputClass, labelClass, textareaClass } from "../../../agendaLogistica/inventario/components/formStyles";
import { botonPrimario, botonSecundarioCompacto, botonTexto } from "../../../agendaLogistica/rutas/components/ui";
import { Aviso } from "../comunes";
import BuscarPrestador, { type OpcionPrestador } from "./BuscarPrestador";

export const ICONO_FOCO: Record<FocoMejora, LucideIcon> = {
  actitud: HeartHandshake,
  comunicacion: MessageSquare,
  habilidades: Wrench,
  puntualidad: Clock,
  otro: Pin,
};

const requerido = <span className="text-rose-600 dark:text-rose-400"> *</span>;

export default function NuevoPlan({
  prestadores, prestadorFijo = false, prestadorInicial = null, planesAbiertos, onCrear, onCancelar, onVerPlan,
}: {
  prestadores: OpcionPrestador[];
  prestadorFijo?: boolean;
  prestadorInicial?: number | null;
  planesAbiertos: Map<number, number>;
  onCrear: (datos: DatosNuevoPlan) => Promise<void>;
  onCancelar: () => void;
  onVerPlan: (planId: number) => void;
}) {
  const id = useId();
  const { toast } = useToast();
  const [dotacionId, setDotacionId] = useState(prestadorInicial ? String(prestadorInicial) : "");
  const [focos, setFocos] = useState<FocoMejora[]>([]);
  const [otro, setOtro] = useState("");
  const [antecedentes, setAntecedentes] = useState("");
  const [version, setVersion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const esperaCopiado = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (esperaCopiado.current) clearTimeout(esperaCopiado.current);
  }, []);

  const prestador = prestadores.find((p) => String(p.id) === dotacionId) ?? null;
  const planAbiertoId = prestador ? planesAbiertos.get(prestador.id) ?? null : null;
  const guion = useMemo(
    () => guionReunion(focos, otro, prestador?.nombreContacto || prestador?.nombre || ""),
    [focos, otro, prestador]
  );
  const alternarFoco = (foco: FocoMejora) =>
    setFocos((actuales) =>
      actuales.includes(foco) ? actuales.filter((f) => f !== foco) : ORDEN_FOCOS.filter((f) => f === foco || actuales.includes(f))
    );

  const copiarGuion = async () => {
    if (!guion) return;
    try {
      await navigator.clipboard.writeText(guion);
      setCopiado(true);
      if (esperaCopiado.current) clearTimeout(esperaCopiado.current);
      esperaCopiado.current = setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast({ variant: "destructive", title: "No se pudo copiar", description: "Selecciona el texto y cópialo a mano." });
    }
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!prestador) return setError("Selecciona un prestador.");
    if (planAbiertoId) return setError("Este prestador ya tiene un plan abierto: ábrelo para registrar la evaluación.");
    if (focos.length === 0) return setError("Selecciona al menos un foco de mejora.");
    if (focos.includes("otro") && !otro.trim()) return setError("Escribe cuál es el otro foco de mejora.");
    if (!antecedentes.trim() || !version.trim()) return setError("Completa los antecedentes y la versión del prestador.");
    setGuardando(true);
    setError(null);
    try {
      await onCrear({
        dotacionId: prestador.id,
        focos,
        otroFoco: focos.includes("otro") ? otro.trim() : null,
        antecedentes: antecedentes.trim(),
        versionPrestador: version.trim(),
      });
    } catch (err: any) {
      setError(err?.message || "No se pudo iniciar el plan.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="@container space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onCancelar} disabled={guardando} className={botonTexto}>
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>
        <h3 className="text-base font-semibold text-foreground">Nuevo plan de alineación de habilidades</h3>
      </div>

      <form onSubmit={enviar} noValidate className="space-y-5 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
        {prestadorFijo ? (
          <div>
            <span className={labelClass}>Prestador</span>
            <p className="text-sm font-semibold text-foreground">{prestador?.nombre ?? "—"}</p>
          </div>
        ) : (
          <div className="max-w-xl">
            <label htmlFor={`${id}-prestador`} className={labelClass}>
              Prestador{requerido}
            </label>
            <BuscarPrestador
              opciones={prestadores}
              valor={dotacionId ? Number(dotacionId) : null}
              onElegir={(elegido) => {
                setDotacionId(elegido === null ? "" : String(elegido));
                setError(null);
              }}
              planesAbiertos={planesAbiertos}
              idEntrada={`${id}-prestador`}
              autoFocus={!prestadorInicial}
            />
          </div>
        )}

        {planAbiertoId && (
          <Aviso>
            <p>
              {prestador?.nombre} ya tiene un plan abierto. Solo puede tener uno a la vez.{" "}
              <button type="button" onClick={() => onVerPlan(planAbiertoId)} className="cursor-pointer font-medium underline">
                Ver el plan
              </button>
            </p>
          </Aviso>
        )}

        <fieldset>
          <legend className={labelClass}>
            Foco de la mejora{requerido}
          </legend>
          <div className="grid gap-2 @md:grid-cols-2">
            {ORDEN_FOCOS.map((foco) => {
              const Icono = ICONO_FOCO[foco];
              const marcado = focos.includes(foco);
              return (
                <label
                  key={foco}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm text-foreground transition-colors ${
                    marcado ? "border-primary/50 bg-primary/5" : "border-border hover:bg-muted/50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={marcado}
                    onChange={() => alternarFoco(foco)}
                    className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
                  />
                  <Icono aria-hidden className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                  {FOCOS_MEJORA[foco]}
                </label>
              );
            })}
          </div>
          {focos.includes("otro") && (
            <input
              type="text"
              autoComplete="off"
              value={otro}
              onChange={(e) => setOtro(e.target.value)}
              maxLength={MAX_OTRO_FOCO}
              placeholder="Especifica el otro foco de mejora…"
              aria-label="Otro foco de mejora"
              className={`${inputClass} mt-2 @md:max-w-md`}
            />
          )}
        </fieldset>

        <div>
          <label htmlFor={`${id}-antecedentes`} className={labelClass}>
            Antecedentes / hallazgos{requerido}
          </label>
          <textarea
            id={`${id}-antecedentes`}
            rows={4}
            value={antecedentes}
            onChange={(e) => setAntecedentes(e.target.value)}
            maxLength={MAX_TEXTO_PLAN}
            placeholder="Resumen de quejas o comentarios recopilados del entorno administrativo o de compañeros…"
            className={textareaClass}
          />
        </div>

        <div>
          <label htmlFor={`${id}-version`} className={labelClass}>
            Versión del prestador{requerido}
          </label>
          <textarea
            id={`${id}-version`}
            rows={3}
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            maxLength={MAX_TEXTO_PLAN}
            placeholder="Escribe aquí lo que el prestador respondió durante la reunión…"
            className={textareaClass}
          />
        </div>

        <details className="group rounded-lg border border-border bg-muted/30">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
            <Lightbulb aria-hidden className="h-4 w-4" />
            Ver guion sugerido para la reunión
            <ChevronDown aria-hidden className="ml-auto h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="border-t border-border px-3 py-3">
            {guion ? (
              <>
                <div className="mb-2 flex justify-end">
                  <button type="button" onClick={copiarGuion} className={botonSecundarioCompacto}>
                    {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiado ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{guion}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Selecciona al menos un foco de mejora para ver el guion sugerido.
              </p>
            )}
          </div>
        </details>

        {error && <Aviso tono="rojo">{error}</Aviso>}

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={guardando || !!planAbiertoId} className={botonPrimario}>
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
            Iniciar plan
          </button>
          <button type="button" onClick={onCancelar} disabled={guardando} className={botonTexto}>
            Cancelar
          </button>
          <span className="text-[12px] text-muted-foreground">
            El plan arranca en periodo de observación.
          </span>
        </div>
      </form>
    </div>
  );
}
