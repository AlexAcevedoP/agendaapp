"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useSearchParams } from "next/navigation";

const PREFIJO = "appagenda:estado:";

function aJson(this: unknown, clave: string, valor: unknown): unknown {
  const original = (this as Record<string, unknown>)[clave];
  if (original instanceof Date) return { $fecha: original.getTime() };
  if (original instanceof Set) return { $conjunto: Array.from(original) };
  return valor;
}

function deJson(_clave: string, valor: unknown): unknown {
  if (valor && typeof valor === "object") {
    const v = valor as { $fecha?: unknown; $conjunto?: unknown };
    if (typeof v.$fecha === "number") return new Date(v.$fecha);
    if (Array.isArray(v.$conjunto)) return new Set(v.$conjunto);
  }
  return valor;
}

const esObjetoPlano = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;

function leer(llave: string): unknown {
  try {
    const crudo = window.sessionStorage.getItem(llave);
    return crudo === null ? undefined : JSON.parse(crudo, deJson);
  } catch {
    return undefined;
  }
}

export function soltarEstadoDeOtrosModulos(modulo: string): void {
  try {
    const propio = `${PREFIJO}${modulo}:`;
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const llave = window.sessionStorage.key(i);
      if (llave?.startsWith(PREFIJO) && !llave.startsWith(propio)) window.sessionStorage.removeItem(llave);
    }
  } catch {}
}

export function useEstadoSesion<T>(clave: string, inicial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const modulo = useSearchParams().get("module") || "Dashboard";
  const llave = `${PREFIJO}${modulo}:${clave}`;

  const [valor, setValor] = useState<T>(() => {
    const porDefecto = typeof inicial === "function" ? (inicial as () => T)() : inicial;
    const guardado = typeof window === "undefined" ? undefined : leer(llave);
    if (guardado === undefined) return porDefecto;
    if (esObjetoPlano(porDefecto) && esObjetoPlano(guardado)) return { ...porDefecto, ...guardado } as T;
    return guardado as T;
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(llave, JSON.stringify(valor, aJson));
    } catch {}
  }, [llave, valor]);

  useEffect(
    () => () => {
      try {
        window.sessionStorage.removeItem(llave);
      } catch {}
    },
    [llave]
  );

  return [valor, setValor];
}
