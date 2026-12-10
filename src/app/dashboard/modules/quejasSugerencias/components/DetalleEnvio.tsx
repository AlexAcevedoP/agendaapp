"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle, EyeOff, History, Loader2, Lock, Mail, MessageCircleReply, Send, StickyNote, UserRound,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  COLOR_FORMULARIO_UI, ESTADO_ENVIO_UI, ESTADOS_ENVIO, LIMITES, valorLegible,
  type EntradaSeguimiento, type EnvioDetalle, type EstadoEnvio,
} from "@/lib/pqrs/tipos";
import { textareaClass } from "../../agendaLogistica/inventario/components/formStyles";
import {
  botonPrimario, botonSecundarioCompacto, chipClass, rotuloClass,
} from "../../agendaLogistica/rutas/components/ui";
import { useEnvio } from "../hooks/usePqrs";
import { fechaHoraLarga, haceCuanto } from "../utils";
import IconoPqrs from "./IconoPqrs";

export default function DetalleEnvio({ id, onCambio }: { id: number; onCambio: (envio: EnvioDetalle) => void }) {
  const { toast } = useToast();
  const { envio, loading, error, actualizar, agregarNota } = useEnvio(id);
  const [respuesta, setRespuesta] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState<"estado" | "respuesta" | "nota" | null>(null);

  useEffect(() => {
    setRespuesta(envio?.respuestaPublica ?? "");
  }, [envio?.id, envio?.respuestaPublica]);

  if (loading && !envio) {
    return (
      <div className="rounded-xl border border-border bg-card flex flex-col items-center justify-center py-16">
        <Loader2 className="w-6 h-6 text-primary animate-spin mb-2" />
        <p className="text-sm text-muted-foreground">Abriendo envío…</p>
      </div>
    );
  }
  if (error || !envio) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-200">
        {error || "No se encontró el envío."}
      </div>
    );
  }

  const color = COLOR_FORMULARIO_UI[envio.formularioColor];
  const respuestaCambio = respuesta.trim() !== (envio.respuestaPublica ?? "");

  const cambiarEstado = async (estado: EstadoEnvio) => {
    if (estado === envio.estado || guardando) return;
    setGuardando("estado");
    try {
      onCambio(await actualizar({ estado }));
      toast({ variant: "success", title: "Estado actualizado", description: `${envio.codigo} quedó ${ESTADO_ENVIO_UI[estado].label.toLowerCase()}.` });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo cambiar el estado", description: (e as Error).message });
    } finally {
      setGuardando(null);
    }
  };

  const guardarRespuesta = async (resolver: boolean) => {
    setGuardando("respuesta");
    try {
      const cambios: { respuestaPublica: string; estado?: EstadoEnvio } = { respuestaPublica: respuesta };
      if (resolver) cambios.estado = "resuelto";
      onCambio(await actualizar(cambios));
      toast({
        variant: "success",
        title: respuesta.trim() ? "Respuesta guardada" : "Respuesta quitada",
        description: respuesta.trim()
          ? "El prestador la verá en Mis envíos, en su app."
          : "El prestador ya no verá ninguna respuesta.",
      });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo guardar la respuesta", description: (e as Error).message });
    } finally {
      setGuardando(null);
    }
  };

  const guardarNota = async () => {
    if (!nota.trim()) return;
    setGuardando("nota");
    try {
      onCambio(await agregarNota(nota));
      setNota("");
      toast({ variant: "success", title: "Nota agregada", description: "Solo la ve el equipo en el panel." });
    } catch (e) {
      toast({ variant: "destructive", title: "No se pudo guardar la nota", description: (e as Error).message });
    } finally {
      setGuardando(null);
    }
  };

  return (
    <article className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <header className={`border-b border-border border-l-4 ${color.borde} px-4 sm:px-6 py-3`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${chipClass} ${color.chip}`}>
            <IconoPqrs nombre={envio.formularioIcono} className="h-3.5 w-3.5" />
            {envio.formularioNombre}
          </span>
          <span className={`${chipClass} ${ESTADO_ENVIO_UI[envio.estado].clase}`}>
            {ESTADO_ENVIO_UI[envio.estado].label}
          </span>
          {envio.urgente && (
            <span className={`${chipClass} bg-red-500/10 text-red-700 dark:text-red-300 ring-red-400/40`}>
              <AlertTriangle className="h-3.5 w-3.5" />
              Urgente
            </span>
          )}
        </div>
        <h3 className="mt-2 font-mono text-lg font-semibold text-foreground">{envio.codigo}</h3>
        <p className="text-sm text-muted-foreground">Recibido el {fechaHoraLarga(envio.createdAt)}</p>
      </header>

      <div className="divide-y divide-border">
        <section className="px-6 py-4">
          <span className={rotuloClass}>Enviado por</span>
          {envio.anonimo ? (
            <div className="mt-1.5 flex items-start gap-2.5 rounded-lg bg-muted/60 px-3 py-2.5">
              <EyeOff className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
              <p className="text-sm text-foreground">
                <strong className="font-semibold">Anónimo.</strong>{" "}
                <span className="text-muted-foreground">
                  No se guardó el nombre ni el correo de quien lo envió, así que tampoco puede ver una respuesta.
                </span>
              </p>
            </div>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-foreground">
                <UserRound className="h-4 w-4 text-muted-foreground" />
                {envio.contactoNombre || "Prestador sin nombre registrado"}
              </span>
              {envio.contactoEmail && (
                <a
                  href={`mailto:${envio.contactoEmail}?subject=${encodeURIComponent(`${envio.formularioNombre} ${envio.codigo}`)}`}
                  className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <Mail className="h-4 w-4" />
                  {envio.contactoEmail}
                </a>
              )}
            </div>
          )}
        </section>

        <section className="px-6 py-4">
          <dl className="space-y-4">
            {envio.respuestas.map((r) => (
              <div key={r.clave}>
                <dt className={rotuloClass}>{r.etiqueta}</dt>
                <dd className="mt-0.5 text-[15px] text-foreground whitespace-pre-wrap break-words">
                  {r.tipo === "correo" ? (
                    <a href={`mailto:${r.valor}`} className="text-primary hover:underline">{r.valor}</a>
                  ) : r.tipo === "si_no" && r.valor === "si" && envio.urgente ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-red-700 dark:text-red-300">
                      <AlertTriangle className="h-4 w-4" />
                      Sí
                    </span>
                  ) : (
                    valorLegible(r)
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="px-6 py-4">
          <span className={rotuloClass} id={`estado-${envio.id}`}>
            Estado
            {guardando === "estado" && <Loader2 className="ml-1.5 inline h-3.5 w-3.5 animate-spin" />}
          </span>
          <div
            role="radiogroup"
            aria-labelledby={`estado-${envio.id}`}
            className="mt-2 inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted p-1"
          >
            {ESTADOS_ENVIO.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={envio.estado === s}
                disabled={guardando !== null}
                onClick={() => cambiarEstado(s)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer disabled:cursor-wait pointer-coarse:min-h-11 ${
                  envio.estado === s ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {ESTADO_ENVIO_UI[s].label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {envio.estado === "nuevo" || envio.estado === "en_revision"
              ? "Sigue contando en el menú hasta que lo marques Resuelto o, si no se puede solucionar, Sin solución."
              : "Cerrado: ya no cuenta en el menú."}
          </p>
        </section>

        <section className="px-6 py-4">
          <div className="flex items-center gap-2">
            <MessageCircleReply className="h-4 w-4 text-muted-foreground" />
            <h4 className="text-sm font-semibold text-foreground">Respuesta al prestador</h4>
          </div>
          {envio.anonimo ? (
            <p className="mt-1.5 text-sm text-muted-foreground">
              Al ser anónimo no hay a quién mostrársela. Deja lo que se hizo como nota interna.
            </p>
          ) : (
            <>
              <p className="mt-1 text-[13px] text-muted-foreground">
                La verá en su app, en Quejas y sugerencias → Mis envíos.
                {envio.respondidoAt && ` Última vez el ${fechaHoraLarga(envio.respondidoAt)}.`}
              </p>
              <textarea
                value={respuesta}
                onChange={(e) => setRespuesta(e.target.value)}
                maxLength={LIMITES.respuestaPublica}
                rows={4}
                className={`${textareaClass} mt-2`}
                placeholder="Ej.: Gracias por avisarnos. Hablamos con el equipo de logística y…"
                aria-label="Respuesta al prestador"
              />
              <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                {respuestaCambio && envio.estado !== "resuelto" && respuesta.trim() && (
                  <button
                    type="button"
                    disabled={guardando !== null}
                    onClick={() => guardarRespuesta(true)}
                    className={`${botonSecundarioCompacto} pointer-coarse:h-11`}
                  >
                    Guardar y marcar resuelto
                  </button>
                )}
                <button
                  type="button"
                  disabled={!respuestaCambio || guardando !== null}
                  onClick={() => guardarRespuesta(false)}
                  className={`${botonPrimario} pointer-coarse:h-11`}
                >
                  {guardando === "respuesta" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {envio.respuestaPublica && !respuesta.trim() ? "Quitar respuesta" : "Guardar respuesta"}
                </button>
              </div>
            </>
          )}
        </section>

        <section className="px-6 py-4">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-muted-foreground" />
            <h4 className="text-sm font-semibold text-foreground">Nota interna</h4>
            <span className="inline-flex items-center gap-1 text-[13px] text-muted-foreground">
              <Lock className="h-3.5 w-3.5" />
              Solo la ve el equipo
            </span>
          </div>
          <textarea
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={LIMITES.nota}
            rows={2}
            className={`${textareaClass} mt-2`}
            placeholder="Qué se hizo, con quién se habló, qué falta…"
            aria-label="Nota interna"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              disabled={!nota.trim() || guardando !== null}
              onClick={guardarNota}
              className={`${botonSecundarioCompacto} pointer-coarse:h-11`}
            >
              {guardando === "nota" && <Loader2 className="h-4 w-4 animate-spin" />}
              Agregar nota
            </button>
          </div>
        </section>

        <section className="px-6 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" />
            <h4 className="text-sm font-semibold text-foreground">Historial</h4>
          </div>
          {envio.seguimiento.length === 0 ? (
            <p className="mt-1.5 text-sm text-muted-foreground">Todavía nadie lo ha gestionado.</p>
          ) : (
            <ol className="mt-3 space-y-3 border-l border-border pl-4">
              {envio.seguimiento.map((s) => (
                <EntradaHistorial key={s.id} entrada={s} />
              ))}
            </ol>
          )}
        </section>
      </div>
    </article>
  );
}

function EntradaHistorial({ entrada }: { entrada: EntradaSeguimiento }) {
  const autor = entrada.autorNombre || entrada.autorEmail || "Alguien del equipo";
  let titulo: React.ReactNode;
  if (entrada.tipo === "estado") {
    titulo = (
      <>
        Cambió el estado a <strong className="font-semibold">{entrada.estadoNuevo ? ESTADO_ENVIO_UI[entrada.estadoNuevo].label : "—"}</strong>
      </>
    );
  } else if (entrada.tipo === "respuesta") {
    titulo = "Respondió al prestador";
  } else {
    titulo = "Dejó una nota";
  }

  return (
    <li className="relative">
      <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-muted-foreground/60" />
      <p className="text-sm text-foreground">
        <span className="font-medium">{autor}</span> · {titulo}
      </p>
      {entrada.tipo !== "estado" && entrada.detalle && (
        <p className="mt-1 rounded-lg bg-muted/60 px-3 py-2 text-sm text-foreground whitespace-pre-wrap break-words">
          {entrada.detalle}
        </p>
      )}
      <p className="mt-0.5 text-[13px] text-muted-foreground" title={fechaHoraLarga(entrada.createdAt)}>
        {haceCuanto(entrada.createdAt)}
        <span className="hidden pointer-coarse:inline"> · {fechaHoraLarga(entrada.createdAt)}</span>
      </p>
    </li>
  );
}
