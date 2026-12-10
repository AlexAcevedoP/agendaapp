"use client";

import React, { useState } from "react";

export function useParticipantsCount() {
  const [participantsCounts, setParticipantsCounts] = useState<Record<string, number>>({});
  const [loadingCounts, setLoadingCounts] = useState<Set<string>>(new Set());
  const [batchLoading, setBatchLoading] = useState(false);

  const normalizeCot = React.useCallback((cot: string) => {
    const c = String(cot || '').trim();
    if (!c) return '';
    return c.toUpperCase().startsWith('COT-') ? c.toUpperCase() : `COT-${c.toUpperCase()}`;
  }, []);

  const loadParticipantsBatch = React.useCallback(async (cotizaciones: string[]) => {
    const uniq = Array.from(
      new Set(cotizaciones.map(normalizeCot).filter(Boolean))
    ).filter((c) => participantsCounts[c] === undefined);
    if (uniq.length === 0) return;

    try {
      setBatchLoading(true);
      const response = await fetch(`/api/candelario/participants?cotizaciones=${encodeURIComponent(uniq.join(','))}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      const data = await response.json();
      const results = (data?.results || {}) as Record<string, number>;
      setParticipantsCounts((prev) => ({ ...prev, ...results }));
    } catch {
      const fallback: Record<string, number> = {};
      uniq.forEach((c) => (fallback[c] = 0));
      setParticipantsCounts((prev) => ({ ...prev, ...fallback }));
    } finally {
      setBatchLoading(false);
    }
  }, [normalizeCot, participantsCounts]);

  const getParticipantsCount = React.useCallback(async (cotizacion: string): Promise<number> => {
    const cotKey = normalizeCot(cotizacion);
    if (!cotKey) return 0;
    if (participantsCounts[cotKey] !== undefined) return participantsCounts[cotKey];
    if (loadingCounts.has(cotKey)) return 0;

    try {
      setLoadingCounts((prev) => new Set([...prev, cotKey]));
      const response = await fetch(`/api/candelario/participants?cotizacion=${encodeURIComponent(cotKey)}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      const data = await response.json();
      const count = Number(data?.count || 0);
      setParticipantsCounts((prev) => ({ ...prev, [cotKey]: count }));
      return count;
    } catch {
      setParticipantsCounts((prev) => ({ ...prev, [cotKey]: 0 }));
      return 0;
    } finally {
      setLoadingCounts((prev) => {
        const next = new Set(prev);
        next.delete(cotKey);
        return next;
      });
    }
  }, [normalizeCot, participantsCounts, loadingCounts]);

  const getCount = React.useCallback((cotizacion: string): number => {
    const cotKey = normalizeCot(cotizacion);
    if (!cotKey) return 0;
    return participantsCounts[cotKey] ?? 0;
  }, [participantsCounts, normalizeCot]);

  const isLoading = React.useCallback((cotizacion: string): boolean => {
    const cotKey = normalizeCot(cotizacion);
    if (!cotKey) return false;
    return batchLoading || loadingCounts.has(cotKey);
  }, [normalizeCot, batchLoading, loadingCounts]);

  return { getParticipantsCount, getCount, isLoading, loadParticipantsBatch };
}
