"use client";

import React from "react";
import { Paperclip, Phone, ClipboardCheck } from "lucide-react";
import { MuestraColor } from "../../rutas/components/ColorCanasta";
import {
  ESTADO_NOVEDAD_LABELS,
  ORIGEN_NOVEDAD_LABELS,
  etiquetaCategoria,
  type NovedadEquipo,
} from "../types/novedades";

const BADGE_ESTADO = {
  resuelto: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  por_resolver: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
} as const;

const fechaHora = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("es-CO", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/Bogota",
      })
    : null;

interface NovedadTarjetaProps {
  novedad: NovedadEquipo;
  equipo?: { nombre: string; detalle?: string; onAbrir?: () => void };
  onGestionar?: (n: NovedadEquipo) => void;
}

export default function NovedadTarjeta({ novedad: n, equipo, onGestionar }: NovedadTarjetaProps) {
  const categoria = etiquetaCategoria(n.categoria);
  return (
    <article className="border border-border rounded-lg bg-card p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {equipo && (
            <button
              type="button"
              onClick={equipo.onAbrir}
              disabled={!equipo.onAbrir}
              className="block text-sm font-semibold text-foreground text-left hover:underline cursor-pointer disabled:no-underline disabled:cursor-default area-tactil"
            >
              <MuestraColor nombreUnidad={equipo.nombre} className="mr-1.5" />
              {equipo.nombre}
              {equipo.detalle && <span className="font-normal text-muted-foreground"> · {equipo.detalle}</span>}
            </button>
          )}
          <p className="text-xs text-muted-foreground">
            {n.radicado && <span className="font-mono font-medium text-foreground/80">{n.radicado} · </span>}
            {n.fechaReporte || fechaHora(n.creadoEn) || "Sin fecha"}
            {n.operario ? ` · ${n.operario}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="inline-flex items-center rounded-full bg-secondary text-secondary-foreground px-2 py-0.5 text-[10px] font-medium">
            {ORIGEN_NOVEDAD_LABELS[n.origen]}
          </span>
          {n.estado && (
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE_ESTADO[n.estado]}`}>
              {ESTADO_NOVEDAD_LABELS[n.estado]}
            </span>
          )}
        </div>
      </div>

      {categoria && (
        <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">{categoria}</span>
      )}
      {n.descripcion && <p className="text-sm text-foreground whitespace-pre-line break-words">{n.descripcion}</p>}

      {n.fotos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {n.fotos.map((f, i) => (
            <a
              key={f.path}
              href={f.url}
              target="_blank"
              rel="noreferrer"
              title="Ver foto completa"
              className="block w-20 h-20 rounded-md overflow-hidden border border-border bg-muted hover:opacity-90"
            >
              <img src={f.url} alt={`Foto ${i + 1} de la novedad`} className="w-full h-full object-cover" loading="lazy" />
            </a>
          ))}
        </div>
      )}
      {n.evidencias.length > 0 && (
        <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
          <Paperclip className="w-3 h-3 mt-0.5 shrink-0" />
          <span>
            {n.evidencias.join(", ")} <span className="italic">(archivos en Joget)</span>
          </span>
        </p>
      )}
      {n.contacto && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Phone className="w-3 h-3 shrink-0" /> {n.contacto}
        </p>
      )}

      {(n.tecnico || n.fechaSolucion || n.observaciones) && (
        <div className="text-xs text-muted-foreground border-t border-border/60 pt-2 space-y-1">
          {(n.tecnico || n.fechaSolucion) && (
            <p>
              Solución{n.fechaSolucion ? ` ${n.fechaSolucion}` : ""}
              {n.tecnico ? ` · técnico ${n.tecnico}` : ""}
            </p>
          )}
          {n.observaciones && <p className="whitespace-pre-line text-foreground/80">{n.observaciones}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">
          {n.gestionadaEn ? `Gestionada ${fechaHora(n.gestionadaEn)}${n.gestionadaPor ? ` por ${n.gestionadaPor}` : ""}` : ""}
        </p>
        {onGestionar && (
          <button
            type="button"
            onClick={() => onGestionar(n)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-input bg-background hover:bg-muted cursor-pointer pointer-coarse:min-h-11"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            {n.estado === "resuelto" ? "Editar solución" : "Gestionar"}
          </button>
        )}
      </div>
    </article>
  );
}
