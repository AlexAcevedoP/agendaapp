"use client";

import React, { useState } from "react";

export type CheckKey =
  | 'poliza'
  | 'citacion'
  | 'hojaVida'
  | 'informeCliente'
  | 'informeAprobacion'
  | 'whatsapp'
  | 'comercialAnticipo'
  | 'comercialCitacion'
  | 'comercialBaseDatos'
  | 'comercialIndumentaria'
  | 'comercialRefrigeriosCafe';

export function useIrreversibleChecks() {
  const emptyChecks = React.useCallback((): Record<string, boolean> => ({
    poliza: false,
    citacion: false,
    hojaVida: false,
    informeCliente: false,
    informeAprobacion: false,
    whatsapp: false,
    comercialAnticipo: false,
    comercialCitacion: false,
    comercialBaseDatos: false,
    comercialIndumentaria: false,
    comercialRefrigeriosCafe: false,
  }), []);

  const [checks, setChecks] = useState<Record<string, Record<string, boolean>>>({});

  const normalizeKey = React.useCallback((k: string) => String(k || '').trim().toUpperCase(), []);

  const get = React.useCallback((eventId: string, key: string) => {
    const id = normalizeKey(eventId);
    if (!id) return false;
    return !!checks[id]?.[key];
  }, [checks, normalizeKey]);

  const loadKeys = React.useCallback(async (keys: string[]) => {
    const uniq = Array.from(new Set(keys.map(normalizeKey).filter(Boolean)));
    if (uniq.length === 0) return;
    try {
      const res = await fetch(`/api/candelario/checks?keys=${encodeURIComponent(uniq.join(','))}`);
      if (!res.ok) return;
      const json = await res.json();
      const data = (json?.data || {}) as Record<string, Record<string, boolean>>;
      setChecks((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(data)) {
          const id = normalizeKey(k);
          const merged: Record<string, boolean> = { ...emptyChecks(), ...(v || {}) };
          next[id] = merged;
        }
        return next;
      });
    } catch { }
  }, [normalizeKey, emptyChecks]);

  const mark = React.useCallback(async (eventId: string, key: string) => {
    const id = normalizeKey(eventId);
    if (!id) return;

    setChecks((prev) => {
      const cur = prev[id] ?? emptyChecks();
      if (cur[key]) return prev;
      return prev;
    });

    try {
      const res = await fetch('/api/candelario/checks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: id, updates: { [key]: true } }),
      });
      if (!res.ok) return;
      await res.json();
      setChecks((prev) => {
        const cur = prev[id] ?? emptyChecks();
        if (cur[key]) return prev;
        const nextForId: Record<string, boolean> = { ...cur, [key]: true };
        return { ...prev, [id]: nextForId };
      });
    } catch { }
  }, [normalizeKey, emptyChecks]);

  React.useEffect(() => {
    const handler = (ev: any) => {
      const detail = ev?.detail || {};
      const key = normalizeKey(detail?.key);
      const updates = detail?.updates || {};
      if (!key) return;
      setChecks((prev) => {
        const cur = prev[key] ?? emptyChecks();
        const next: Record<string, boolean> = { ...cur };
        Object.keys(updates).forEach((k) => {
          const v = updates[k];
          if (v === true) next[k] = true;
          if (v === false && k === 'informeAprobacion') next[k] = false;
        });
        return { ...prev, [key]: next };
      });
    };
    window.addEventListener('candelario:checks-updated', handler as any);
    return () => window.removeEventListener('candelario:checks-updated', handler as any);
  }, [normalizeKey, emptyChecks]);

  return { get, mark, loadKeys };
}
