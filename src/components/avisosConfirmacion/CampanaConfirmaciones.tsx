"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BellRing,
  Clock,
  ExternalLink,
  History,
  Loader2,
  MessageSquareText,
  MousePointerClick,
  Search,
  Timer,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import type { AvisoAbierto, EstadoAvisosConfirmacion } from "@/hooks/useAvisosConfirmacion";
import { MINUTOS_VISIBLE_TRAS_ABRIR, type AreaAviso, type AvisoConfirmacion } from "@/lib/avisos-confirmacion/tipos";
import { capitalizar, cuentaRegresiva, fechaServicioTexto, haceCuanto } from "@/lib/avisos-confirmacion/formato";
import { serviceIcon } from "@/app/dashboard/modules/calendarioComun/utils/servicio";

const VISIBLE_TRAS_ABRIR_MS = MINUTOS_VISIBLE_TRAS_ABRIR * 60000;

function LineaServicio({ aviso, apagada = false }: { aviso: AvisoConfirmacion; apagada?: boolean }) {
  const { Icon, className } = serviceIcon(aviso.servicio ?? undefined);
  const partes = [capitalizar(aviso.servicio), fechaServicioTexto(aviso.fechaServicio)].filter(Boolean);
  if (partes.length === 0) return null;
  return (
    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
      <Icon className={`h-3.5 w-3.5 shrink-0 ${apagada ? "" : className}`} aria-hidden="true" />
      <span className="truncate">{partes.join(" · ")}</span>
    </div>
  );
}

function ItemPendiente({
  aviso,
  ahora,
  etiquetaAsesorias,
  onAbrir,
}: {
  aviso: AvisoConfirmacion;
  ahora: number;
  etiquetaAsesorias: string;
  onAbrir: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onAbrir}
        className="relative block w-full px-4 py-3 pl-6 text-left transition-colors hover:bg-muted/50 cursor-pointer"
      >
        <span className="absolute left-2.5 top-[18px] h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-snug">
              {aviso.cotizacion}
              {aviso.cliente && (
                <>
                  <span className="font-normal text-muted-foreground"> · </span>
                  {aviso.cliente}
                </>
              )}
            </div>
            <LineaServicio aviso={aviso} />
            <div className="mt-1 text-xs">
              Confirmó <span className="font-medium">{aviso.confirmadoPor ?? etiquetaAsesorias}</span>
              <span className="text-muted-foreground"> · {haceCuanto(aviso.confirmadoEn, ahora)}</span>
            </div>
            {aviso.comentario && (
              <div className="mt-1 flex items-start gap-1 text-xs text-muted-foreground">
                <MessageSquareText className="mt-px h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                <span className="truncate">{aviso.comentario}</span>
              </div>
            )}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium">
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir
          </span>
        </div>
      </button>
    </li>
  );
}

function ItemAbierto({ item, ahora, onAbrir }: { item: AvisoAbierto; ahora: number; onAbrir: () => void }) {
  const { aviso, apertura, venceEn } = item;
  const restante = Math.max(0, venceEn - ahora);
  return (
    <li>
      <button
        type="button"
        onClick={onAbrir}
        className="block w-full bg-muted/30 px-4 py-3 pl-6 text-left transition-colors hover:bg-muted/60 cursor-pointer"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 opacity-70">
            <div className="text-sm font-medium leading-snug">
              {aviso.cotizacion}
              {aviso.cliente ? ` · ${aviso.cliente}` : ""}
            </div>
            <LineaServicio aviso={aviso} apagada />
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
            <Timer className="h-3.5 w-3.5" />
            se oculta en {cuentaRegresiva(restante)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
          <MousePointerClick className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            Abierta por <span className="font-semibold">{apertura.mia ? "ti" : apertura.nombre ?? "otra persona"}</span>
            <span className="text-muted-foreground"> · {haceCuanto(apertura.en, ahora)}</span>
          </span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-zinc-400 dark:bg-zinc-500"
            style={{ width: `${Math.min(100, (restante / VISIBLE_TRAS_ABRIR_MS) * 100)}%` }}
          />
        </div>
      </button>
    </li>
  );
}

export default function CampanaConfirmaciones({ estado }: { estado: EstadoAvisosConfirmacion }) {
  const { getNombreMenu } = usePermissions();
  const {
    area,
    accesibles,
    elegirArea,
    pendientes,
    abiertas,
    desfase,
    cargado,
    abrir,
    llegada,
    panelAbierto,
    setPanelAbierto,
    setHistorialAbierto,
    sonido,
    alternarSonido,
    probarSonido,
  } = estado;
  const contenedor = useRef<HTMLDivElement | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    if (!panelAbierto) return;
    setAhora(Date.now());
    const intervalo = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, [panelAbierto]);

  useEffect(() => {
    if (!panelAbierto) return;
    const alPresionar = (evento: MouseEvent) => {
      const elemento = contenedor.current;
      if (elemento && evento.target instanceof Node && !elemento.contains(evento.target)) setPanelAbierto(false);
    };
    const alTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setPanelAbierto(false);
    };
    document.addEventListener("mousedown", alPresionar);
    document.addEventListener("keydown", alTecla);
    return () => {
      document.removeEventListener("mousedown", alPresionar);
      document.removeEventListener("keydown", alTecla);
    };
  }, [panelAbierto, setPanelAbierto]);

  useEffect(() => {
    const elemento = boton.current;
    if (!llegada || !elemento || typeof elemento.animate !== "function") return;
    elemento.animate(
      [
        { transform: "rotate(0deg)" },
        { transform: "rotate(16deg)" },
        { transform: "rotate(-13deg)" },
        { transform: "rotate(9deg)" },
        { transform: "rotate(-6deg)" },
        { transform: "rotate(3deg)" },
        { transform: "rotate(0deg)" },
      ],
      { duration: 900, iterations: 2, easing: "ease-in-out" }
    );
  }, [llegada]);

  if (!area) return null;

  const cantidad = pendientes.length;
  const etiquetaArea = getNombreMenu(area);
  const etiquetaAsesorias = getNombreMenu("agendas-asesorias");
  const ahoraServidor = ahora + desfase;

  const abrirDesdeCampana = (aviso: AvisoConfirmacion) => {
    setPanelAbierto(false);
    abrir(aviso, "campana");
  };

  const verHistorial = () => {
    setPanelAbierto(false);
    setHistorialAbierto(true);
  };

  return (
    <div className="relative" ref={contenedor}>
      <button
        ref={boton}
        type="button"
        onClick={() => setPanelAbierto(!panelAbierto)}
        aria-label={cantidad > 0 ? `Confirmaciones de ${etiquetaAsesorias}: ${cantidad} sin abrir` : `Confirmaciones de ${etiquetaAsesorias}`}
        aria-expanded={panelAbierto}
        title={`Confirmaciones de ${etiquetaAsesorias}`}
        className={`relative rounded-full border p-2 shadow transition-colors cursor-pointer area-tactil ${
          cantidad > 0
            ? "border-emerald-300 bg-emerald-50 text-emerald-700 ring-4 ring-emerald-400/20 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
            : "border-border bg-background hover:bg-accent"
        }`}
      >
        <BellRing className="h-5 w-5" />
        {cantidad > 0 && (
          <span className="pointer-events-none absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white">
            {cantidad > 99 ? "99+" : cantidad}
          </span>
        )}
      </button>

      {panelAbierto && (
        <div className="absolute right-0 top-12 z-50 flex max-h-[calc(100vh-5.5rem)] w-[440px] max-w-[calc(100vw-2rem)] flex-col rounded-xl border border-border bg-card text-card-foreground shadow-2xl cajon:fixed cajon:right-2 cajon:top-[4.5rem] cajon:max-h-[calc(100dvh-5rem)] movil:left-2 movil:w-auto movil:max-w-none">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 movil:flex-wrap">
            <div className="flex min-w-0 items-center gap-2 movil:order-1 movil:basis-0 movil:grow">
              <BellRing className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate text-sm font-semibold">Confirmaciones de {etiquetaAsesorias}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 pointer-coarse:gap-3 movil:order-3 movil:basis-full">
              {accesibles.length > 1 ? (
                <select
                  value={area}
                  onChange={(evento) => elegirArea(evento.target.value as AreaAviso)}
                  title="Área con la que recibes y abres los avisos"
                  aria-label="Área con la que recibes los avisos"
                  className="h-7 rounded-md border border-border bg-background px-1.5 text-xs font-medium cursor-pointer pointer-coarse:h-11"
                >
                  {accesibles.map((opcion) => (
                    <option key={opcion} value={opcion}>
                      {getNombreMenu(opcion)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="inline-flex h-7 items-center rounded-md border border-border bg-background px-2 text-xs font-medium">
                  {etiquetaArea}
                </span>
              )}
              <button
                type="button"
                onClick={alternarSonido}
                title={sonido.activo ? "Silenciar el sonido de los avisos" : "Activar el sonido de los avisos"}
                aria-label={sonido.activo ? "Silenciar el sonido de los avisos" : "Activar el sonido de los avisos"}
                aria-pressed={sonido.activo}
                className="rounded-md border border-border bg-background p-1.5 hover:bg-muted cursor-pointer area-tactil"
              >
                {sonido.activo ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-muted-foreground" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPanelAbierto(false)}
              aria-label="Cerrar"
              className="hidden size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer movil:order-2 movil:inline-flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {sonido.activo && sonido.estado === "bloqueado" && (
            <button
              type="button"
              onClick={probarSonido}
              className="flex w-full items-center gap-2 border-b border-border bg-amber-50 px-4 py-2 text-left text-xs text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer pointer-coarse:min-h-11"
            >
              <Volume2 className="h-4 w-4 shrink-0" />
              El navegador todavía no deja sonar los avisos. Toca aquí para activar el sonido.
            </button>
          )}

          <div className="flex gap-1 border-b border-border px-2">
            <span className="inline-flex items-center gap-1.5 border-b-2 border-primary px-3 py-2 text-sm font-medium">
              Pendientes
              {cantidad > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-semibold text-white">
                  {cantidad > 99 ? "99+" : cantidad}
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={verHistorial}
              className="inline-flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer pointer-coarse:min-h-11"
            >
              <History className="h-4 w-4" />
              Historial
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {!cargado ? (
              <div className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Cargando…
              </div>
            ) : cantidad === 0 && abiertas.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                No hay confirmaciones pendientes para {etiquetaArea}.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {pendientes.map((aviso) => (
                  <ItemPendiente
                    key={aviso.id}
                    aviso={aviso}
                    ahora={ahoraServidor}
                    etiquetaAsesorias={etiquetaAsesorias}
                    onAbrir={() => abrirDesdeCampana(aviso)}
                  />
                ))}
                {abiertas.length > 0 && (
                  <li className="flex items-center gap-2 bg-muted/60 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Ya abiertas · se ocultan {MINUTOS_VISIBLE_TRAS_ABRIR} min después del clic
                  </li>
                )}
                {abiertas.map((item) => (
                  <ItemAbierto
                    key={item.aviso.id}
                    item={item}
                    ahora={ahoraServidor}
                    onAbrir={() => abrirDesdeCampana(item.aviso)}
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-xs text-muted-foreground pointer-coarse:py-3.5">
            <span>De la más reciente a la más antigua</span>
            <button
              type="button"
              onClick={verHistorial}
              className="inline-flex items-center gap-1 font-medium text-foreground hover:underline cursor-pointer area-tactil"
            >
              <Search className="h-3.5 w-3.5" />
              Buscar quién abrió
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
