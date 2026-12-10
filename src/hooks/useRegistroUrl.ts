"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { reemplazarParametroUrl, type ParametroDelModulo } from "@/lib/parametro-url";

export function useRegistroUrl(clave: ParametroDelModulo): [string | null, (id: string | null) => void] {
  const searchParams = useSearchParams();
  const [id, setId] = useState<string | null>(() => searchParams.get(clave) || null);

  const cambiar = useCallback(
    (nuevo: string | null) => {
      setId(nuevo);
      reemplazarParametroUrl(clave, nuevo);
    },
    [clave]
  );

  return [id, cambiar];
}

export function useRegistroAbiertoEnUrl(
  clave: ParametroDelModulo,
  idAbierto: string | null,
  reabrir: (id: string) => boolean,
  listo: boolean
): void {
  const [enUrl, setEnUrl] = useRegistroUrl(clave);
  const pendiente = useRef(enUrl);
  const reabrirActual = useRef(reabrir);
  useLayoutEffect(() => {
    reabrirActual.current = reabrir;
  });

  useEffect(() => {
    const id = pendiente.current;
    if (!id || !listo) return;
    if (!reabrirActual.current(id)) {
      pendiente.current = null;
      setEnUrl(null);
    }
  }, [listo, setEnUrl]);

  useEffect(() => {
    if (pendiente.current && idAbierto === null) return;
    pendiente.current = null;
    setEnUrl(idAbierto);
  }, [idAbierto, setEnUrl]);
}
