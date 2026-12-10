import { fechaColombia } from "@/lib/hora-colombia";
import type { CandelarioEvent } from "../types";

export function dayKey(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
}

export function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function capitalizeFirst(s?: string) {
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function cleanBrackets(text?: string) {
  if (!text) return '';
  return text.replace(/\[[^\]]+\]\s*/g, '').trim();
}

export function getMeta<T = any>(e: CandelarioEvent, keys: string[], fallback?: T): T | undefined {
  for (const k of keys) {
    const v = (e.meta as any)?.[k];
    if (v !== undefined && v !== null && v !== '') return v as T;
  }
  return fallback;
}

export function extractCotizacion(e: CandelarioEvent): string {
  const fromMeta = getMeta<string>(e, ['cot', 'cotizacion', 'codigo', 'quoteId']);
  if (fromMeta) return String(fromMeta);
  const m = /#?COT[-\s]?([A-Za-z0-9]+)/i.exec(e.title || '');
  return m ? `${m[1]}` : '';
}

export function extractCliente(e: CandelarioEvent): string {
  return String(getMeta<string>(e, ['cliente', 'empresa', 'nombreCliente', 'account'], '') || '');
}

export function extractPrimeraConvocatoria(e: CandelarioEvent): Date | null {
  const raw = getMeta<any>(e, ['primeraConvocatoria', 'fechaPrimeraConvocatoria', 'firstCall']);
  if (raw) {
    if (typeof raw === 'string') {
      const mDate = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const mDateTime = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})$/);

      const mDbFormat = raw.match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2})\s+(am|pm)$/i);

      if (mDateTime) {
        const [, y, mo, d, hh, mm] = mDateTime;
        const dt = fechaColombia(Number(y), Number(mo), Number(d), Number(hh), Number(mm));
        if (!isNaN(dt.getTime())) return dt;
      } else if (mDate) {
        const [, y, mo, d] = mDate;
        const dt = fechaColombia(Number(y), Number(mo), Number(d));
        if (!isNaN(dt.getTime())) return dt;
      } else if (mDbFormat) {
        const [, dd, mm, yyyy, hh, min, ampm] = mDbFormat;
        let hour = parseInt(hh, 10);
        if (ampm.toLowerCase() === 'pm' && hour !== 12) hour += 12;
        if (ampm.toLowerCase() === 'am' && hour === 12) hour = 0;
        const dt = fechaColombia(Number(yyyy), Number(mm), Number(dd), hour, parseInt(min, 10));
        if (!isNaN(dt.getTime())) return dt;
      }
    }
    const d = new Date(raw);
    if (!isNaN(d.getTime())) return d;
  }
  return e.start ? new Date(e.start) : null;
}

export function extractUsuariosCotizados(e: CandelarioEvent): string {
  const raw = getMeta<any>(e, ['c_cantidad_participantes']);
  if (Array.isArray(raw)) return raw.join(', ');
  if (typeof raw === 'number') return `${raw}`;
  if (typeof raw === 'string') return raw;
  return '';
}

export function extractModalidad(e: CandelarioEvent): string {
  return String(getMeta<string>(e, ['modalidad', 'mode', 'tipoModalidad'], ''));
}

export function getStableId(e: CandelarioEvent): string {
  const id = String(e.id || '').trim();
  if (/^COT-/i.test(id)) return id.toUpperCase();
  const cotFromText = extractCotizacion(e);
  if (cotFromText) {
    const c = String(cotFromText).trim();
    return (c.toUpperCase().startsWith('COT-') ? c.toUpperCase() : `COT-${c.toUpperCase()}`);
  }
  if (id) return `COT-${id}`.toUpperCase();
  return 'COT-UNKNOWN';
}
