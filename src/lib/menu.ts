import { MODULE_ID_TO_NAME, type ClaveMenu, type GrupoMenuId, type ModuleId, type ModuleNames } from "@/types/permissions";
import { claveNombreModulo } from "@/lib/nombres-modulos";

export interface GrupoMenu {
  id: GrupoMenuId;
  nombre: string;
  modulos: ModuleId[];
  pestanas: Partial<Record<ModuleId, string>> | null;
}

export const GRUPOS_MENU: GrupoMenu[] = [
  {
    id: "grupo:agendas",
    nombre: "Agendas",
    modulos: ["agendas-asesorias", "agenda-rh", "calendario-contabilidad", "agendas-lectura", "agenda-logistica"],
    pestanas: {
      "agendas-asesorias": "Asesorías",
      "agenda-rh": "RH",
      "calendario-contabilidad": "Contabilidad",
      "agendas-lectura": "Solo lectura",
      "agenda-logistica": "Logística",
    },
  },
  {
    id: "grupo:cuentas-cobro",
    nombre: "Cuentas de cobro",
    modulos: ["cuentas-cobro", "cuentas-cobro-aprobacion", "cuentas-cobro-pagos"],
    pestanas: null,
  },
  {
    id: "grupo:fopagos",
    nombre: "Fopagos",
    modulos: ["control-pagos", "fopagos-contabilidad"],
    pestanas: { "control-pagos": "Fopagos", "fopagos-contabilidad": "Contabilidad" },
  },
  {
    id: "grupo:informes",
    nombre: "Informes",
    modulos: ["informes", "informes-aprobados"],
    pestanas: { informes: "Informes", "informes-aprobados": "Aprobados" },
  },
  {
    id: "grupo:relatorias",
    nombre: "Relatorias de Actas",
    modulos: ["relatorias-actas", "relatorias-actas-readonly"],
    pestanas: null,
  },
];

const MODULOS_FUERA_DEL_MENU: ModuleId[] = ["dashboard"];

const GRUPO_DE_MODULO = new Map<ModuleId, GrupoMenu>(
  GRUPOS_MENU.flatMap((grupo) => grupo.modulos.map((id) => [id, grupo] as const))
);

export const MODULOS_SUELTOS: ModuleId[] = (Object.keys(MODULE_ID_TO_NAME) as ModuleId[]).filter(
  (id) => !GRUPO_DE_MODULO.has(id) && !MODULOS_FUERA_DEL_MENU.includes(id)
);

export const CLAVES_DEL_MENU: ClaveMenu[] = [...MODULOS_SUELTOS, ...GRUPOS_MENU.map((grupo) => grupo.id)];

export const CLAVES_RENOMBRABLES: ClaveMenu[] = [
  ...CLAVES_DEL_MENU,
  ...GRUPOS_MENU.flatMap((grupo) => (grupo.pestanas ? grupo.modulos : [])),
];

export function esGrupoMenu(clave: string): clave is GrupoMenuId {
  return GRUPOS_MENU.some((grupo) => grupo.id === clave);
}

export function grupoDeModulo(id: ModuleId | null | undefined): GrupoMenu | null {
  return (id && GRUPO_DE_MODULO.get(id)) || null;
}

export function nombrePorDefecto(clave: ClaveMenu): string {
  const grupo = GRUPOS_MENU.find((g) => g.id === clave);
  if (grupo) return grupo.nombre;
  const id = clave as ModuleId;
  return grupoDeModulo(id)?.pestanas?.[id] ?? MODULE_ID_TO_NAME[id] ?? clave;
}

export function nombreMenu(clave: ClaveMenu, nombres: ModuleNames): string {
  return nombres[clave] || nombrePorDefecto(clave);
}

export function clavesConNombreRepetido(nombres: ModuleNames): Set<ClaveMenu> {
  const repetidas = new Set<ClaveMenu>();
  const revisar = (claves: ClaveMenu[]) => {
    const porNombre = new Map<string, ClaveMenu[]>();
    for (const clave of claves) {
      const llave = claveNombreModulo(nombreMenu(clave, nombres));
      porNombre.set(llave, [...(porNombre.get(llave) ?? []), clave]);
    }
    for (const iguales of porNombre.values()) {
      if (iguales.length > 1) iguales.forEach((clave) => repetidas.add(clave));
    }
  };
  revisar(CLAVES_DEL_MENU);
  for (const grupo of GRUPOS_MENU) {
    if (grupo.pestanas) revisar(grupo.modulos);
  }
  return repetidas;
}
