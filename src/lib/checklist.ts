export type GrupoChecklist = "checklist" | "comercial";

export type ColumnaChecklist =
  | "poliza"
  | "citacion"
  | "hojaVida"
  | "informeCliente"
  | "informeAprobacion"
  | "whatsapp";

export type ColumnaComercial =
  | "comercialAnticipo"
  | "comercialCitacion"
  | "comercialBaseDatos"
  | "comercialIndumentaria"
  | "comercialRefrigeriosCafe";

export type ColumnaItem = ColumnaChecklist | ColumnaComercial;

export interface ItemChecklist {
  id: string;
  clave: string;
  nombre: string;
  corto: string | null;
  columna: ColumnaItem | null;
  orden: number;
  reversible: boolean;
}

export interface GestionChecklist {
  items: ItemChecklist[];
  eliminados: ItemChecklist[];
  marcas: Record<string, number>;
}

export const MAX_NOMBRE_CHECKLIST = 40;
export const MAX_CORTO_CHECKLIST = 20;

export const GRUPOS_CHECKLIST: readonly GrupoChecklist[] = ["checklist", "comercial"];

export const COLUMNAS_CHECKLIST: readonly ColumnaChecklist[] = [
  "poliza",
  "citacion",
  "hojaVida",
  "informeCliente",
  "informeAprobacion",
  "whatsapp",
];

export const COLUMNAS_COMERCIAL: readonly ColumnaComercial[] = [
  "comercialAnticipo",
  "comercialCitacion",
  "comercialBaseDatos",
  "comercialIndumentaria",
  "comercialRefrigeriosCafe",
];

export const COLUMNAS_COMERCIAL_FIJAS: readonly ColumnaComercial[] = [
  "comercialAnticipo",
  "comercialCitacion",
  "comercialBaseDatos",
];

export const COLUMNA_AUTOMATICA_CHECKLIST: ColumnaChecklist = "informeAprobacion";

export const CHECKLIST_BASE: ItemChecklist[] = [
  { id: "1", clave: "poliza", nombre: "Póliza", corto: null, columna: "poliza", orden: 0, reversible: false },
  { id: "2", clave: "citacion", nombre: "Citación", corto: null, columna: "citacion", orden: 1, reversible: false },
  { id: "3", clave: "hojaVida", nombre: "Hoja de Vida", corto: "HV", columna: "hojaVida", orden: 2, reversible: false },
  {
    id: "4",
    clave: "informeCliente",
    nombre: "Informe Cliente",
    corto: "Inf. cliente",
    columna: "informeCliente",
    orden: 3,
    reversible: false,
  },
  {
    id: "5",
    clave: "informeAprobacion",
    nombre: "Informe Aprobación",
    corto: "Inf. Prestadores",
    columna: "informeAprobacion",
    orden: 4,
    reversible: false,
  },
  { id: "6", clave: "whatsapp", nombre: "WhatsApp", corto: null, columna: "whatsapp", orden: 5, reversible: false },
];

export const COMERCIAL_BASE: ItemChecklist[] = [
  {
    id: "comercialAnticipo",
    clave: "comercialAnticipo",
    nombre: "Anticipo",
    corto: null,
    columna: "comercialAnticipo",
    orden: 0,
    reversible: false,
  },
  {
    id: "comercialCitacion",
    clave: "comercialCitacion",
    nombre: "Citación",
    corto: null,
    columna: "comercialCitacion",
    orden: 1,
    reversible: false,
  },
  {
    id: "comercialBaseDatos",
    clave: "comercialBaseDatos",
    nombre: "Base de Datos",
    corto: null,
    columna: "comercialBaseDatos",
    orden: 2,
    reversible: false,
  },
  {
    id: "comercialIndumentaria",
    clave: "comercialIndumentaria",
    nombre: "Indumentaria",
    corto: null,
    columna: "comercialIndumentaria",
    orden: 3,
    reversible: true,
  },
  {
    id: "comercialRefrigeriosCafe",
    clave: "comercialRefrigeriosCafe",
    nombre: "Refrigerios/Café",
    corto: null,
    columna: "comercialRefrigeriosCafe",
    orden: 4,
    reversible: true,
  },
];

export const BASE_POR_GRUPO: Record<GrupoChecklist, ItemChecklist[]> = {
  checklist: CHECKLIST_BASE,
  comercial: COMERCIAL_BASE,
};

const PREFIJO_CLAVE: Record<GrupoChecklist, string> = {
  checklist: "item",
  comercial: "comercial",
};

const PATRON_CLAVE: Record<GrupoChecklist, RegExp> = {
  checklist: /^item([1-9]\d{0,9})$/,
  comercial: /^comercial([1-9]\d{0,9})$/,
};

export function claveItemChecklist(id: string | number, grupo: GrupoChecklist = "checklist"): string {
  return `${PREFIJO_CLAVE[grupo]}${id}`;
}

export function idItemDeClave(clave: string, grupo: GrupoChecklist = "checklist"): number | null {
  const m = PATRON_CLAVE[grupo].exec(clave);
  return m ? Number(m[1]) : null;
}

export function esGrupoChecklist(v: unknown): v is GrupoChecklist {
  return typeof v === "string" && (GRUPOS_CHECKLIST as readonly string[]).includes(v);
}

export function esColumnaChecklist(v: unknown): v is ColumnaChecklist {
  return typeof v === "string" && (COLUMNAS_CHECKLIST as readonly string[]).includes(v);
}

export function esColumnaComercial(v: unknown): v is ColumnaComercial {
  return typeof v === "string" && (COLUMNAS_COMERCIAL as readonly string[]).includes(v);
}

export function esColumnaItem(v: unknown): v is ColumnaItem {
  return esColumnaChecklist(v) || esColumnaComercial(v);
}

export function esItemFijo(item: Pick<ItemChecklist, "columna">): boolean {
  return (COLUMNAS_COMERCIAL_FIJAS as readonly string[]).includes(item.columna ?? "");
}

export function etiquetaListaChecklist(item: Pick<ItemChecklist, "nombre" | "corto">): string {
  return item.corto || item.nombre;
}

export function limpiarTextoChecklist(s: unknown): string {
  return String(s ?? "").replace(/\s+/g, " ").trim();
}

export function normalizarTextoChecklist(s: unknown): string {
  return limpiarTextoChecklist(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}
