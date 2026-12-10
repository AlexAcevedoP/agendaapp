"use client";

import React, { useId, useState } from 'react';
import { CheckCircle2, Clock, Loader2, MessageSquareText, Undo2, UserCheck } from 'lucide-react';
import { fechaColombia } from '@/lib/hora-colombia';
import { MAX_COMENTARIO_CONFIRMACION } from '@/lib/confirmacion-asesorias';

export function fechaConfirmacionTexto(valor: string | Date | null | undefined) {
  if (!valor) return '';
  const local = typeof valor === 'string' ? valor.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::\d{2})?$/) : null;
  const fecha = local ? fechaColombia(+local[1], +local[2], +local[3], +local[4], +local[5]) : new Date(valor);
  if (isNaN(fecha.getTime())) return '';
  return fecha.toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function ConfirmacionAsesoriasCelda({ meta }: { meta?: Record<string, any> | null }) {
  if (meta?.confirmadoCalendario !== 'si') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 whitespace-nowrap"
        title="Asesorías aún no confirma esta cotización"
      >
        <Clock className="w-3.5 h-3.5 shrink-0" />
        Pendiente
      </span>
    );
  }

  const quien = meta.confirmadoPor || '—';
  const cuando = fechaConfirmacionTexto(meta.fechaConfirmacion);
  const comentario = typeof meta.comentarioConfirmacion === 'string' ? meta.comentarioConfirmacion.trim() : '';

  return (
    <div className="flex min-w-[180px] max-w-[260px] flex-col items-start gap-1 movil:min-w-0">
      <span
        className="inline-flex max-w-full items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
        title={`Confirmada por ${quien}${cuando ? ` · ${cuando}` : ''}`}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate pointer-coarse:whitespace-normal pointer-coarse:break-words">{quien}</span>
      </span>
      {cuando && <span className="text-[11px] opacity-70 whitespace-nowrap">{cuando}</span>}
      {comentario && (
        <span className="flex items-start gap-1 text-[11px] leading-snug" title={comentario}>
          <MessageSquareText className="w-3.5 h-3.5 shrink-0 opacity-70" />
          <span className="line-clamp-3 break-words pointer-coarse:line-clamp-none">{comentario}</span>
        </span>
      )}
    </div>
  );
}

function DialogoAsesorias({
  titulo,
  icono,
  pregunta,
  guardando,
  error,
  onCancelar,
  accion,
  enfocarCancelar = false,
  children,
}: {
  titulo: string;
  icono: React.ReactNode;
  pregunta: string;
  guardando: boolean;
  error?: string | null;
  onCancelar: () => void;
  accion: React.ReactNode;
  enfocarCancelar?: boolean;
  children?: React.ReactNode;
}) {
  const idTitulo = useId();
  const cancelar = () => {
    if (!guardando) onCancelar();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      onKeyDown={(ev) => { if (ev.key === 'Escape') cancelar(); }}
    >
      <div className="absolute inset-0 bg-black/70" onClick={cancelar} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className="relative w-full max-w-lg bg-card text-foreground border rounded-xl shadow-2xl p-5 hoja:max-h-[calc(100dvh_-_2rem)] hoja:overflow-y-auto"
      >
        <h4 id={idTitulo} className="text-lg font-semibold inline-flex items-center gap-2">
          {icono} {titulo}
        </h4>
        <p className="mt-1 text-sm text-muted-foreground">{pregunta}</p>
        {children}
        {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            autoFocus={enfocarCancelar}
            onClick={cancelar}
            disabled={guardando}
            className="px-4 py-2 text-sm rounded-lg bg-muted hover:bg-muted/70 transition-colors disabled:opacity-60 pointer-coarse:min-h-11"
          >
            Cancelar
          </button>
          {accion}
        </div>
      </div>
    </div>
  );
}

export function ConfirmarCotizacionDialogo({
  cotizacion,
  guardando = false,
  error,
  onCancelar,
  onConfirmar,
}: {
  cotizacion: string;
  guardando?: boolean;
  error?: string | null;
  onCancelar: () => void;
  onConfirmar: (comentario: string) => void;
}) {
  const [comentario, setComentario] = useState('');

  return (
    <DialogoAsesorias
      titulo="Confirmar cotización"
      icono={<CheckCircle2 className="w-5 h-5 text-green-600" />}
      pregunta={`¿Está seguro que desea confirmar la cotización ${cotizacion}?`}
      guardando={guardando}
      error={error}
      onCancelar={onCancelar}
      accion={
        <button
          type="button"
          onClick={() => onConfirmar(comentario.trim())}
          disabled={guardando}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors font-medium disabled:opacity-60 pointer-coarse:min-h-11"
        >
          {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          {guardando ? 'Confirmando...' : 'Confirmar'}
        </button>
      }
    >
      <label htmlFor="confirmar-cotizacion-comentario" className="mt-4 block text-sm font-medium">
        Comentario <span className="font-normal text-muted-foreground">(opcional)</span>
      </label>
      <textarea
        id="confirmar-cotizacion-comentario"
        autoFocus={typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches}
        value={comentario}
        onChange={(ev) => setComentario(ev.target.value)}
        maxLength={MAX_COMENTARIO_CONFIRMACION}
        rows={4}
        disabled={guardando}
        placeholder="Lo que los demás equipos deban saber de esta confirmación"
        className="mt-1 w-full p-3 border border-border rounded-lg bg-background text-sm resize-y"
      />
      <div className="mt-1 flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
        <span>Se verá en la vista Lista de todos los calendarios.</span>
        <span className="shrink-0">{comentario.length}/{MAX_COMENTARIO_CONFIRMACION}</span>
      </div>
    </DialogoAsesorias>
  );
}

export function ConfirmarClienteDialogo({
  cotizacion,
  guardando = false,
  error,
  onCancelar,
  onConfirmar,
}: {
  cotizacion: string;
  guardando?: boolean;
  error?: string | null;
  onCancelar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <DialogoAsesorias
      titulo="Confirmación al cliente"
      icono={<UserCheck className="w-5 h-5 text-violet-600" />}
      pregunta={`¿Está seguro que desea marcar la cotización ${cotizacion} como confirmada al cliente?`}
      guardando={guardando}
      error={error}
      onCancelar={onCancelar}
      accion={
        <button
          type="button"
          autoFocus
          onClick={onConfirmar}
          disabled={guardando}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors font-medium disabled:opacity-60 pointer-coarse:min-h-11"
        >
          {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
          {guardando ? 'Confirmando...' : 'Confirmar'}
        </button>
      }
    />
  );
}

export function DeshacerConfirmacionDialogo({
  cotizacion,
  guardando = false,
  error,
  onCancelar,
  onDeshacer,
  titulo = 'Deshacer confirmación',
  pregunta,
}: {
  cotizacion: string;
  guardando?: boolean;
  error?: string | null;
  onCancelar: () => void;
  onDeshacer: () => void;
  titulo?: string;
  pregunta?: string;
}) {
  return (
    <DialogoAsesorias
      titulo={titulo}
      icono={<Undo2 className="w-5 h-5 text-red-600" />}
      pregunta={pregunta ?? `¿Está seguro que desea deshacer la confirmación de la cotización ${cotizacion}?`}
      guardando={guardando}
      error={error}
      onCancelar={onCancelar}
      enfocarCancelar
      accion={
        <button
          type="button"
          onClick={onDeshacer}
          disabled={guardando}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors font-medium disabled:opacity-60 pointer-coarse:min-h-11"
        >
          {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Undo2 className="w-4 h-4" />}
          {guardando ? 'Deshaciendo...' : 'Deshacer'}
        </button>
      }
    />
  );
}
