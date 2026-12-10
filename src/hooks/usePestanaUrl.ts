"use client";

import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { reemplazarParametroUrl, type ParametroDelModulo } from "@/lib/parametro-url";

export function usePestanaUrl<T extends string>(
  clave: ParametroDelModulo,
  opciones: readonly T[],
  porDefecto: T
): [T, (pestana: T) => void] {
  const searchParams = useSearchParams();
  const [pestana, setPestana] = useState<T>(() => {
    const enUrl = searchParams.get(clave);
    return opciones.find((o) => o === enUrl) ?? porDefecto;
  });

  const cambiar = useCallback(
    (nueva: T) => {
      setPestana(nueva);
      const guardar = nueva !== porDefecto && opciones.includes(nueva);
      reemplazarParametroUrl(clave, guardar ? nueva : null);
    },
    [clave, opciones, porDefecto]
  );

  return [pestana, cambiar];
}
