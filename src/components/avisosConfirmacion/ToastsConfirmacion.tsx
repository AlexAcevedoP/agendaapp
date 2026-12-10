"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BellRing, CalendarCheck2, ExternalLink, MessageSquareText, Volume2, X } from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import type { EstadoAvisosConfirmacion, ToastAviso } from "@/hooks/useAvisosConfirmacion";
import type { AvisoConfirmacion } from "@/lib/avisos-confirmacion/tipos";
import { capitalizar, fechaServicioTexto, haceCuanto } from "@/lib/avisos-confirmacion/formato";
import { serviceIcon } from "@/app/dashboard/modules/calendarioComun/utils/servicio";

const DURACION_MS = 20000;
const MAXIMO_VISIBLES = 3;

function useTemporizador(alTerminar: () => void) {
  const barra = useRef<HTMLDivElement | null>(null);
  const animacion = useRef<Animation | null>(null);
  const terminar = useRef(alTerminar);
  const [encima, setEncima] = useState(false);
  const [oculto, setOculto] = useState(() => typeof document !== "undefined" && document.visibilityState === "hidden");

  useLayoutEffect(() => {
    terminar.current = alTerminar;
  });

  useEffect(() => {
    const elemento = barra.current;
    if (!elemento || typeof elemento.animate !== "function") {
      const temporizador = setTimeout(() => terminar.current(), DURACION_MS);
      return () => clearTimeout(temporizador);
    }
    const nueva = elemento.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
      duration: DURACION_MS,
      easing: "linear",
      fill: "forwards",
    });
    nueva.onfinish = () => terminar.current();
    animacion.current = nueva;
    return () => {
      nueva.onfinish = null;
      nueva.cancel();
      animacion.current = null;
    };
  }, []);

  useEffect(() => {
    const alCambiar = () => setOculto(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", alCambiar);
    return () => document.removeEventListener("visibilitychange", alCambiar);
  }, []);

  useEffect(() => {
    const actual = animacion.current;
    if (!actual) return;
    if (encima || oculto) actual.pause();
    else actual.play();
  }, [encima, oculto]);

  return {
    barra,
    eventos: {
      onMouseEnter: () => setEncima(true),
      onMouseLeave: () => setEncima(false),
    },
  };
}

function Marco({
  children,
  alTerminar,
  className = "",
}: {
  children: React.ReactNode;
  alTerminar: () => void;
  className?: string;
}) {
  const { barra, eventos } = useTemporizador(alTerminar);
  return (
    <div
      {...eventos}
      className={`pointer-events-auto relative overflow-hidden rounded-xl border border-emerald-300/70 bg-card text-card-foreground shadow-2xl ring-1 ring-emerald-500/10 animate-in fade-in slide-in-from-right-4 duration-300 dark:border-emerald-700/60 ${className}`}
    >
      <div className="absolute inset-y-0 left-0 w-1 bg-emerald-500" />
      {children}
      <div className="h-1 bg-emerald-100 dark:bg-emerald-950/60">
        <div ref={barra} className="h-full w-full origin-left bg-emerald-500" />
      </div>
    </div>
  );
}

function ToastDeAviso({
  aviso,
  compacto,
  etiquetaArea,
  etiquetaAsesorias,
  sonidoActivo,
  onAbrir,
  onCerrar,
}: {
  aviso: AvisoConfirmacion;
  compacto: boolean;
  etiquetaArea: string;
  etiquetaAsesorias: string;
  sonidoActivo: boolean;
  onAbrir: () => void;
  onCerrar: () => void;
}) {
  const { Icon, className: claseIcono } = serviceIcon(aviso.servicio ?? undefined);
  const servicio = capitalizar(aviso.servicio);
  const fecha = fechaServicioTexto(aviso.fechaServicio);
  const titulo = `${aviso.cotizacion}${aviso.cliente ? ` · ${aviso.cliente}` : ""}`;

  if (compacto) {
    return (
      <Marco alTerminar={onCerrar}>
        <div className="flex items-center gap-3 p-3 pl-5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/60">
            <CalendarCheck2 className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold" title={titulo}>{titulo}</div>
            <div className="truncate text-[11px] text-muted-foreground">
              Confirmó {aviso.confirmadoPor ?? etiquetaAsesorias} · {haceCuanto(aviso.confirmadoEn, Date.now())}
            </div>
          </div>
          <button
            type="button"
            onClick={onAbrir}
            className="shrink-0 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted cursor-pointer area-tactil"
          >
            Abrir
          </button>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar aviso"
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer area-tactil"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </Marco>
    );
  }

  return (
    <Marco alTerminar={onCerrar}>
      <div className="p-4 pl-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/60">
            <CalendarCheck2 className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                {etiquetaAsesorias} confirmó · {haceCuanto(aviso.confirmadoEn, Date.now())}
              </span>
              <div className="flex shrink-0 items-center gap-1 text-muted-foreground">
                {sonidoActivo && <Volume2 className="h-4 w-4" aria-hidden="true" />}
                <button
                  type="button"
                  onClick={onCerrar}
                  aria-label="Cerrar aviso"
                  className="rounded-md p-0.5 hover:bg-muted hover:text-foreground cursor-pointer area-tactil"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="mt-0.5 text-[15px] font-semibold leading-snug">{titulo}</div>
            {(servicio || fecha) && (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon className={`h-3.5 w-3.5 shrink-0 ${claseIcono}`} aria-hidden="true" />
                <span className="truncate">{[servicio, fecha].filter(Boolean).join(" · ")}</span>
              </div>
            )}
            <div className="mt-1 text-xs text-foreground/90">
              Confirmó <span className="font-medium">{aviso.confirmadoPor ?? etiquetaAsesorias}</span>
            </div>
            {aviso.comentario && (
              <div className="mt-2 flex items-start gap-1.5 rounded-md bg-muted/70 px-2.5 py-2 text-xs leading-snug text-foreground/90">
                <MessageSquareText className="mt-px h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                <span className="line-clamp-3 break-words">{aviso.comentario}</span>
              </div>
            )}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={onAbrir}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer area-tactil"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir en {etiquetaArea}
              </button>
              <button
                type="button"
                onClick={onCerrar}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer area-tactil"
              >
                Ver luego
              </button>
            </div>
          </div>
        </div>
      </div>
    </Marco>
  );
}

function ToastResumen({ cantidad, onVer, onCerrar }: { cantidad: number; onVer: () => void; onCerrar: () => void }) {
  return (
    <Marco alTerminar={onCerrar}>
      <div className="flex items-start gap-3 p-4 pl-5">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/60">
          <BellRing className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold leading-snug">Tienes {cantidad} confirmaciones sin abrir</div>
          <div className="mt-0.5 text-xs text-muted-foreground">Llegaron mientras no tenías la app abierta.</div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onVer}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 cursor-pointer area-tactil"
            >
              <BellRing className="h-3.5 w-3.5" />
              Ver en la campana
            </button>
            <button
              type="button"
              onClick={onCerrar}
              className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer area-tactil"
            >
              Ver luego
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar aviso"
          className="shrink-0 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer area-tactil"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </Marco>
  );
}

export default function ToastsConfirmacion({ estado }: { estado: EstadoAvisosConfirmacion }) {
  const { getNombreMenu } = usePermissions();
  const { toasts, cerrarToast, abrir, area, setPanelAbierto, sonido } = estado;
  if (!area || toasts.length === 0) return null;

  const visibles = toasts.slice(0, MAXIMO_VISIBLES);
  const restantes = toasts.length - visibles.length;
  const etiquetaArea = getNombreMenu(area);
  const etiquetaAsesorias = getNombreMenu("agendas-asesorias");

  const pintar = (toast: ToastAviso, indice: number) => {
    if (toast.tipo === "resumen") {
      return (
        <ToastResumen
          key={toast.clave}
          cantidad={toast.cantidad}
          onVer={() => {
            cerrarToast(toast.clave);
            setPanelAbierto(true);
          }}
          onCerrar={() => cerrarToast(toast.clave)}
        />
      );
    }
    return (
      <ToastDeAviso
        key={toast.clave}
        aviso={toast.aviso}
        compacto={indice > 0}
        etiquetaArea={etiquetaArea}
        etiquetaAsesorias={etiquetaAsesorias}
        sonidoActivo={sonido.activo}
        onAbrir={() => abrir(toast.aviso, "toast")}
        onCerrar={() => cerrarToast(toast.clave)}
      />
    );
  };

  return (
    <div
      className="pointer-events-none fixed right-4 top-[76px] z-[95] flex w-[400px] max-w-[calc(100vw-2rem)] flex-col gap-2.5 pointer-coarse:z-40 movil:[&>*:nth-child(n+3):not([data-mas-movil])]:hidden"
      aria-live="polite"
    >
      {visibles.map(pintar)}
      {toasts.length > 2 && (
        <button
          type="button"
          data-mas-movil=""
          onClick={() => setPanelAbierto(true)}
          className="pointer-events-auto hidden self-end rounded-full border border-border bg-card px-3 py-1 text-xs font-medium shadow-md cursor-pointer area-tactil movil:inline-flex"
        >
          +{toasts.length - 2} {toasts.length - 2 === 1 ? "aviso más" : "avisos más"} en la campana
        </button>
      )}
      {restantes > 0 && (
        <button
          type="button"
          onClick={() => setPanelAbierto(true)}
          className="pointer-events-auto self-end rounded-full border border-border bg-card px-3 py-1 text-xs font-medium shadow-md hover:bg-muted cursor-pointer area-tactil"
        >
          +{restantes} {restantes === 1 ? "aviso más" : "avisos más"} en la campana
        </button>
      )}
    </div>
  );
}
