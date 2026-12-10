"use client";

import React from 'react';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import type { InformesConfirmacionEstado } from '@/hooks/useInformesConfirmacion';

function fmtFecha(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function tituloConfirmacion(estado: InformesConfirmacionEstado) {
  if (!estado.confirmado) return 'Informes pendientes de confirmar';
  const quien = estado.confirmadoPorNombre || estado.confirmadoPorEmail || 'usuario desconocido';
  const cuando = fmtFecha(estado.confirmadoEn);
  return `Informes confirmados por ${quien}${cuando ? ` · ${cuando}` : ''}`;
}

export function ConfirmarInformesBoton({
  estado,
  cargado = true,
  puedeConfirmar = false,
  confirmando = false,
  onConfirm,
}: {
  estado: InformesConfirmacionEstado;
  cargado?: boolean;
  puedeConfirmar?: boolean;
  confirmando?: boolean;
  onConfirm?: () => void;
}) {
  if (!cargado) {
    return (
      <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 text-white/70 text-sm border border-white/20">
        <Loader2 className="w-4 h-4 animate-spin" />
        Informes...
      </span>
    );
  }

  if (estado.confirmado) {
    const quien = estado.confirmadoPorNombre || estado.confirmadoPorEmail || '—';
    const cuando = fmtFecha(estado.confirmadoEn);
    return (
      <span
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-sm border border-emerald-300/50 shadow-sm"
        title={tituloConfirmacion(estado)}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span className="flex flex-col leading-tight text-left">
          <span className="font-semibold">Informes confirmados</span>
          <span className="text-[11px] text-white/90">
            por {quien}{cuando ? ` · ${cuando}` : ''}
          </span>
        </span>
      </span>
    );
  }

  if (!puedeConfirmar) {
    return (
      <span
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-400 text-amber-950 text-sm font-semibold border border-amber-300/60 shadow-sm"
        title={tituloConfirmacion(estado)}
      >
        <Clock className="w-4 h-4 shrink-0" />
        Informes pendientes
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onConfirm}
      disabled={confirmando}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${confirmando
        ? 'bg-white/40 text-slate-600 border-white/30 cursor-not-allowed'
        : 'bg-white text-slate-900 border-white hover:bg-white/90 cursor-pointer'
        } area-tactil`}
      title="Marcar los informes de esta cotización como confirmados (no se puede deshacer)"
    >
      {confirmando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
      {confirmando ? 'Confirmando...' : 'Confirmar informes'}
    </button>
  );
}

export function InformesConfirmadoSello({
  estado,
  compact = false,
}: {
  estado?: InformesConfirmacionEstado;
  compact?: boolean;
}) {
  if (!estado?.confirmado) return null;
  const quien = estado.confirmadoPorNombre || estado.confirmadoPorEmail || '—';
  const cuando = fmtFecha(estado.confirmadoEn);
  return (
    <>
      <div
        className={`mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-600 font-semibold text-white shadow-sm ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'}`}
        title={tituloConfirmacion(estado)}
      >
        <CheckCircle2 className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
        <span className="truncate">Informes confirmados</span>
      </div>
      {!compact && (
        <div className="hidden movil-md:block mt-0.5 text-[11px] leading-snug text-muted-foreground break-words">
          por {quien}{cuando ? ` · ${cuando}` : ''}
        </div>
      )}
    </>
  );
}

export function InformesConfirmacionBadge({
  estado,
  cargado = true,
}: {
  estado: InformesConfirmacionEstado;
  cargado?: boolean;
}) {
  if (!cargado) {
    return <span className="text-muted-foreground text-xs">Cargando...</span>;
  }

  if (estado.confirmado) {
    const quien = estado.confirmadoPorNombre || estado.confirmadoPorEmail || '—';
    const cuando = fmtFecha(estado.confirmadoEn);
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 max-w-[220px] pointer-coarse:max-w-none pointer-coarse:rounded-xl"
        title={tituloConfirmacion(estado)}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate pointer-coarse:whitespace-normal pointer-coarse:break-words">
          {quien}
          {cuando && <span className="hidden pointer-coarse:inline"> · {cuando}</span>}
        </span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700"
      title={tituloConfirmacion(estado)}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Pendiente
    </span>
  );
}
