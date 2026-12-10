"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "@/lib/firebase";
import { listarGrupos } from "../services/fichasService";
import type { UnidadEquipo } from "../types/unidades";
import { claveNombreGrupo, compararNombresGrupo, type GrupoInventario } from "../types/grupos";

export function useGrupos(unidades: UnidadEquipo[]) {
  const [user, cargandoSesion] = useAuthState(auth);
  const [catalogo, setCatalogo] = useState<GrupoInventario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      setCatalogo(await listarGrupos());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los grupos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (cargandoSesion || !user) return;
    recargar();
  }, [cargandoSesion, user, recargar]);

  const nombres = useMemo(() => {
    const porClave = new Map<string, string>();
    for (const g of catalogo) porClave.set(claveNombreGrupo(g.nombre), g.nombre);
    for (const u of unidades) {
      if (u.grupo && !porClave.has(claveNombreGrupo(u.grupo))) porClave.set(claveNombreGrupo(u.grupo), u.grupo);
    }
    return Array.from(porClave.values()).sort(compararNombresGrupo);
  }, [catalogo, unidades]);

  return { catalogo, nombres, loading, error, recargar };
}
