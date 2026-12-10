"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { alCambiarEntradasLogistica } from "./useCatalogoLogistica";

const SYNC_EVENT = 'logistica-tags-updated';

export interface LogisticaEntry {
  tags: string[];
  colorTag: string | null;
}

const EMPTY: LogisticaEntry = { tags: [], colorTag: null };

export function useLogisticaTags() {
  const [byKey, setByKey] = useState<Record<string, LogisticaEntry>>({});
  const { toast } = useToast();

  const byKeyRef = useRef<Record<string, LogisticaEntry>>({});
  useEffect(() => { byKeyRef.current = byKey; }, [byKey]);

  const normalizeKey = useCallback((k: string) => String(k || '').trim().toUpperCase(), []);

  const getEntry = useCallback((key: string): LogisticaEntry => {
    const id = normalizeKey(key);
    if (!id) return EMPTY;
    return byKey[id] ?? EMPTY;
  }, [byKey, normalizeKey]);

  const getTags = useCallback((key: string): string[] => getEntry(key).tags, [getEntry]);
  const getColorTag = useCallback((key: string): string | null => getEntry(key).colorTag, [getEntry]);
  const isLoaded = useCallback((key: string): boolean => normalizeKey(key) in byKey, [byKey, normalizeKey]);

  const loadKeys = useCallback(async (keys: string[]) => {
    const uniq = Array.from(new Set(keys.map(normalizeKey).filter(Boolean)));
    if (uniq.length === 0) return;
    try {
      const res = await fetch(`/api/candelario/logistica-tags?keys=${encodeURIComponent(uniq.join(','))}`);
      if (!res.ok) return;
      const json = await res.json();
      const data = (json?.data || {}) as Record<string, Partial<LogisticaEntry>>;
      setByKey((prev) => {
        const next = { ...prev };
        for (const k of uniq) {
          const v = data[k];
          next[k] = {
            tags: Array.isArray(v?.tags) ? (v!.tags as string[]) : [],
            colorTag: typeof v?.colorTag === 'string' ? v!.colorTag! : null,
          };
        }
        return next;
      });
    } catch { }
  }, [normalizeKey]);

  const putWithRetry = useCallback(async (id: string, entry: LogisticaEntry, attempts = 3): Promise<boolean> => {
    for (let i = 0; i < attempts; i++) {
      try {
        const res = await fetch('/api/candelario/logistica-tags', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: id, tags: entry.tags, colorTag: entry.colorTag }),
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          if (json?.ok && json?.persisted) return true;
        }
      } catch {}
      if (i < attempts - 1) await new Promise(r => setTimeout(r, 400 * (i + 1)));
    }
    return false;
  }, []);

  const persist = useCallback(async (id: string, entry: LogisticaEntry) => {
    const prev = byKeyRef.current[id] ?? EMPTY;

    setByKey((p) => ({ ...p, [id]: entry }));

    const ok = await putWithRetry(id, entry);

    if (ok) {
      try {
        window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { key: id, entry } }));
      } catch { }
    } else {
      setByKey((p) => ({ ...p, [id]: prev }));
      toast({
        variant: 'destructive',
        title: 'No se pudo guardar',
        description: `Los tags de ${id} no se guardaron. Revisa tu conexión e inténtalo de nuevo.`,
        duration: 6000,
      });
    }
  }, [putWithRetry, toast]);

  const setTags = useCallback((key: string, tags: string[]) => {
    const id = normalizeKey(key);
    if (!id) return;
    const clean = Array.from(new Set(tags.filter(t => typeof t === 'string')));
    const cur = byKeyRef.current[id] ?? EMPTY;
    persist(id, { tags: clean, colorTag: cur.colorTag });
  }, [normalizeKey, persist]);

  const setColorTag = useCallback((key: string, colorTag: string | null) => {
    const id = normalizeKey(key);
    if (!id) return;
    const cur = byKeyRef.current[id] ?? EMPTY;
    persist(id, { tags: cur.tags, colorTag: colorTag || null });
  }, [normalizeKey, persist]);

  useEffect(() => {
    const handler = (ev: any) => {
      const detail = ev?.detail || {};
      const key = normalizeKey(detail?.key);
      const entry = detail?.entry as LogisticaEntry | undefined;
      if (!key || !entry) return;
      setByKey((prev) => ({ ...prev, [key]: entry }));
    };
    window.addEventListener(SYNC_EVENT, handler as any);
    return () => window.removeEventListener(SYNC_EVENT, handler as any);
  }, [normalizeKey]);

  useEffect(
    () =>
      alCambiarEntradasLogistica(() => {
        const keys = Object.keys(byKeyRef.current);
        if (keys.length > 0) void loadKeys(keys);
      }),
    [loadKeys]
  );

  return { getTags, getColorTag, setTags, setColorTag, loadKeys, isLoaded };
}
