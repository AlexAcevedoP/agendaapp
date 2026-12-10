"use client";

import { useState, useEffect, useCallback } from "react";
import { useEstadoSesion } from "@/hooks/useEstadoSesion";

export interface Corte {
  id: number;
  name: string;
}

export interface UseCortesReturn {
  cortes: Corte[];
  corteFilter: string;
  setCorteFilter: (v: string) => void;
  corteMode: boolean;
  setCorteMode: (v: boolean) => void;
  selectedForCorte: Set<string>;
  setSelectedForCorte: (v: Set<string>) => void;
  toggleSelectForCorte: (id: string) => void;
  corteModal: { open: boolean; mode: "assign" | "manage" };
  setCorteModal: (v: { open: boolean; mode: "assign" | "manage" }) => void;
  newCorteName: string;
  setNewCorteName: (v: string) => void;
  selectedCorteId: string;
  setSelectedCorteId: (v: string) => void;
  createCorte: (name: string) => Promise<Corte | null>;
  deleteCorte: (corteId: number) => Promise<void>;
  assignCorteToItems: (
    ids: string[],
    corteId: number | null,
    patchFn: (id: string, corteId: number | null) => Promise<void>
  ) => Promise<void>;
  refreshCortes: () => Promise<void>;
}

export function useCortes(): UseCortesReturn {
  const [cortes, setCortes] = useState<Corte[]>([]);
  const [corteFilter, setCorteFilter] = useEstadoSesion<string>("cortes:filtro", "all");
  const [corteMode, setCorteMode] = useState(false);
  const [selectedForCorte, setSelectedForCorte] = useState<Set<string>>(new Set());
  const [corteModal, setCorteModal] = useState<{ open: boolean; mode: "assign" | "manage" }>({ open: false, mode: "assign" });
  const [newCorteName, setNewCorteName] = useState("");
  const [selectedCorteId, setSelectedCorteId] = useState<string>("");

  const loadCortes = useCallback(async () => {
    try {
      const res = await fetch("/api/cortes", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCortes(Array.isArray(data) ? data : []);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadCortes();
  }, [loadCortes]);

  const toggleSelectForCorte = useCallback((id: string) => {
    setSelectedForCorte((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const createCorte = useCallback(async (name: string): Promise<Corte | null> => {
    try {
      const res = await fetch("/api/cortes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al crear corte");
      }
      const created = await res.json();
      setCortes((prev) => [created, ...prev]);
      return created as Corte;
    } catch (e: any) {
      alert("Error al crear corte: " + (e?.message || String(e)));
      return null;
    }
  }, []);

  const deleteCorte = useCallback(async (corteId: number) => {
    try {
      const res = await fetch(`/api/cortes?id=${corteId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al eliminar corte");
      setCortes((prev) => prev.filter((c) => c.id !== corteId));
      if (corteFilter === String(corteId)) setCorteFilter("all");
    } catch (e: any) {
      alert("Error al eliminar corte: " + (e?.message || String(e)));
    }
  }, [corteFilter]);

  const assignCorteToItems = useCallback(
    async (
      ids: string[],
      corteId: number | null,
      patchFn: (id: string, corteId: number | null) => Promise<void>
    ) => {
      if (ids.length === 0) return;
      try {
        await Promise.all(ids.map((id) => patchFn(id, corteId)));
        setSelectedForCorte(new Set());
      } catch (e: any) {
        alert("Error al asignar corte: " + (e?.message || String(e)));
      }
    },
    []
  );

  return {
    cortes,
    corteFilter,
    setCorteFilter,
    corteMode,
    setCorteMode,
    selectedForCorte,
    setSelectedForCorte,
    toggleSelectForCorte,
    corteModal,
    setCorteModal,
    newCorteName,
    setNewCorteName,
    selectedCorteId,
    setSelectedCorteId,
    createCorte,
    deleteCorte,
    assignCorteToItems,
    refreshCortes: loadCortes,
  };
}
