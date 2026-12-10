"use client";

import { useCallback, useMemo } from "react";
import type { LucideIcon } from "lucide-react";
import { usePermissions } from "@/contexts/PermissionsContext";
import { ALL_MODULES, GRUPOS_MENU_UI } from "@/config/modules";
import { GRUPOS_MENU, MODULOS_SUELTOS, grupoDeModulo, type GrupoMenu } from "@/lib/menu";
import { getModuleIdFromName, getModuleNameFromId, type ClaveMenu, type ModuleId } from "@/types/permissions";

const CLAVE_ULTIMA_PESTANA = "appagenda:ultimaPestana";

const MODULO_POR_NOMBRE = new Map(ALL_MODULES.map((m) => [m.name, m]));

export interface EntradaMenu {
  clave: ClaveMenu;
  nombre: string;
  icon: LucideIcon;
  desc: string;
  grupo: GrupoMenu | null;
  miembros: string[];
  accesibles: string[];
}

export function idsDeEntrada(entrada: EntradaMenu): ModuleId[] {
  return entrada.grupo ? entrada.grupo.modulos : [entrada.clave as ModuleId];
}

function leerUltimasPestanas(): Record<string, string> {
  try {
    const guardado = JSON.parse(window.localStorage.getItem(CLAVE_ULTIMA_PESTANA) || "{}");
    return guardado && typeof guardado === "object" && !Array.isArray(guardado) ? guardado : {};
  } catch {
    return {};
  }
}

export function useMenu() {
  const { loading, isActive, needsSetup, hasModuleAccess, getNombreMenu } = usePermissions();

  const entradas = useMemo<EntradaMenu[]>(() => {
    if (loading || !isActive) return [];
    const puede = (id: ModuleId) => (needsSetup ? id === "admin-panel" : hasModuleAccess(id));
    const lista: EntradaMenu[] = [];

    for (const id of MODULOS_SUELTOS) {
      const nombre = getModuleNameFromId(id);
      const modulo = MODULO_POR_NOMBRE.get(nombre);
      if (!modulo || !puede(id)) continue;
      lista.push({
        clave: id,
        nombre: getNombreMenu(id),
        icon: modulo.icon,
        desc: modulo.desc,
        grupo: null,
        miembros: [nombre],
        accesibles: [nombre],
      });
    }

    for (const grupo of GRUPOS_MENU) {
      const accesibles = grupo.modulos.filter(puede).map(getModuleNameFromId);
      if (accesibles.length === 0) continue;
      const ui = GRUPOS_MENU_UI[grupo.id];
      const desc = accesibles.length === 1
        ? MODULO_POR_NOMBRE.get(accesibles[0])?.desc ?? ui.desc
        : grupo.pestanas
          ? grupo.modulos.filter(puede).map((id) => getNombreMenu(id)).join(" · ")
          : ui.desc;
      lista.push({
        clave: grupo.id,
        nombre: getNombreMenu(grupo.id),
        icon: ui.icon,
        desc,
        grupo,
        miembros: grupo.modulos.map(getModuleNameFromId),
        accesibles,
      });
    }

    return lista;
  }, [loading, isActive, needsSetup, hasModuleAccess, getNombreMenu]);

  const destinoDe = useCallback((entrada: EntradaMenu): string => {
    if (entrada.grupo?.pestanas) {
      const ultima = leerUltimasPestanas()[entrada.grupo.id];
      if (ultima && entrada.accesibles.includes(ultima)) return ultima;
    }
    return entrada.accesibles[0];
  }, []);

  const recordarPestana = useCallback((moduleName: string) => {
    const grupo = grupoDeModulo(getModuleIdFromName(moduleName));
    if (!grupo?.pestanas) return;
    try {
      window.localStorage.setItem(
        CLAVE_ULTIMA_PESTANA,
        JSON.stringify({ ...leerUltimasPestanas(), [grupo.id]: moduleName })
      );
    } catch {}
  }, []);

  const entradaDe = useCallback(
    (moduleName: string) => entradas.find((entrada) => entrada.miembros.includes(moduleName)) ?? null,
    [entradas]
  );

  return { entradas, destinoDe, recordarPestana, entradaDe };
}
