"use client";

import { useCallback, useEffect, useState } from 'react';

export interface InformesConfirmacionEstado {
  confirmado: boolean;
  confirmadoPorNombre: string | null;
  confirmadoPorEmail: string | null;
  confirmadoEn: string | null;
}

const VACIO: InformesConfirmacionEstado = {
  confirmado: false,
  confirmadoPorNombre: null,
  confirmadoPorEmail: null,
  confirmadoEn: null,
};

const EVENTO_SYNC = 'candelario:informes-confirmacion-updated';

export function normalizeCotKey(raw: string) {
  const k = String(raw || '').trim().toUpperCase();
  if (!k) return '';
  return k.startsWith('COT-') ? k : `COT-${k}`;
}

export function getUsuarioActual(): { email: string | null; nombre: string | null } {
  if (typeof window === 'undefined') return { email: null, nombre: null };
  const perm = (window as any).__userPermission;
  const user = (window as any).__currentUser;
  const email = perm?.email || user?.email || null;
  const nombre = perm?.displayName || user?.displayName || email || null;
  return { email, nombre };
}

export function useInformesConfirmacion() {
  const [estados, setEstados] = useState<Record<string, InformesConfirmacionEstado>>({});
  const [cargadas, setCargadas] = useState<Set<string>>(new Set());
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const get = useCallback((key: string): InformesConfirmacionEstado => {
    const k = normalizeCotKey(key);
    if (!k) return VACIO;
    return estados[k] ?? VACIO;
  }, [estados]);

  const isLoaded = useCallback((key: string) => {
    const k = normalizeCotKey(key);
    return !!k && cargadas.has(k);
  }, [cargadas]);

  const loadKeys = useCallback(async (keys: string[]) => {
    const uniq = Array.from(new Set(keys.map(normalizeCotKey).filter(Boolean)));
    if (uniq.length === 0) return;
    try {
      const lotes: string[][] = [];
      for (let i = 0; i < uniq.length; i += 100) lotes.push(uniq.slice(i, i + 100));

      for (const lote of lotes) {
        const res = await fetch(`/api/candelario/informes-confirmacion?keys=${encodeURIComponent(lote.join(','))}`);
        if (!res.ok) continue;
        const json = await res.json();
        const data = (json?.data || {}) as Record<string, InformesConfirmacionEstado>;
        setEstados(prev => {
          const next = { ...prev };
          lote.forEach(k => { next[k] = data[k] ? { ...VACIO, ...data[k] } : VACIO; });
          return next;
        });
        setCargadas(prev => {
          const next = new Set(prev);
          lote.forEach(k => next.add(k));
          return next;
        });
      }
    } catch { }
  }, []);

  const confirm = useCallback(async (key: string): Promise<boolean> => {
    const k = normalizeCotKey(key);
    if (!k) return false;
    const { email, nombre } = getUsuarioActual();
    if (!nombre) return false;

    setConfirmando(k);
    try {
      const res = await fetch('/api/candelario/informes-confirmacion', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: k, confirmadoPorEmail: email, confirmadoPorNombre: nombre }),
      });
      if (!res.ok) return false;
      const json = await res.json();
      const data = (json?.data || null) as InformesConfirmacionEstado | null;
      if (!data) return false;

      setEstados(prev => ({ ...prev, [k]: { ...VACIO, ...data } }));
      setCargadas(prev => new Set(prev).add(k));
      window.dispatchEvent(new CustomEvent(EVENTO_SYNC, { detail: { key: k, data } }));
      return true;
    } catch {
      return false;
    } finally {
      setConfirmando(null);
    }
  }, []);

  useEffect(() => {
    const handler = (ev: any) => {
      const k = normalizeCotKey(ev?.detail?.key);
      const data = ev?.detail?.data as InformesConfirmacionEstado | undefined;
      if (!k || !data) return;
      setEstados(prev => ({ ...prev, [k]: { ...VACIO, ...data } }));
      setCargadas(prev => new Set(prev).add(k));
    };
    window.addEventListener(EVENTO_SYNC, handler as any);
    return () => window.removeEventListener(EVENTO_SYNC, handler as any);
  }, []);

  return { get, isLoaded, loadKeys, confirm, confirmando };
}
