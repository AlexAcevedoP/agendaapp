/**
 * Artículos de inventario de la dotación que no son chalecos ni camisas:
 * gorras, chaquetas, carnés, botas… Cada uno es un «submódulo» del inventario
 * que crea quien maneja la dotación, con sus variantes (tallas, colores o
 * «Única») y un mínimo por variante para avisar cuando hay que pedir más.
 *
 * La existencia no se escribe a mano: sale de sumar los movimientos.
 * - `entrada`: llegó un pedido, una compra o una devolución (+).
 * - `salida`: se entregó a un prestador, se dio de baja o se perdió (−).
 * - `ajuste`: se contó la bodega; se guarda el conteo y la diferencia contra
 *   lo que decía el sistema, para que quede a la vista cuánto faltaba o sobraba.
 *
 * Los movimientos no se borran: se anulan, y la existencia deja de contarlos.
 *
 * Este archivo no toca la base: lo usan la pantalla y el servidor.
 */

export const MAX_NOMBRE_ARTICULO = 80;
export const MAX_DESCRIPCION_ARTICULO = 300;
export const MAX_NOMBRE_VARIANTE = 40;
export const MAX_VARIANTES = 30;
export const MAX_NOTA_MOVIMIENTO = 500;
export const MAX_CANTIDAD_MOVIMIENTO = 99_999;
export const VARIANTE_UNICA = "Única";

/** Variantes que se ofrecen para empezar rápido al crear un artículo. */
export const PLANTILLAS_VARIANTES: { nombre: string; variantes: string[] }[] = [
  { nombre: "Talla única", variantes: [VARIANTE_UNICA] },
  { nombre: "Tallas XS a XXL", variantes: ["XS", "S", "M", "L", "XL", "XXL"] },
  { nombre: "Tallas dama y hombre", variantes: ["S DAMA", "M DAMA", "L DAMA", "XL DAMA", "S HOMBRE", "M HOMBRE", "L HOMBRE", "XL HOMBRE"] },
  { nombre: "Calzado 35 a 44", variantes: ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44"] },
];

export const TIPOS_MOVIMIENTO = ["entrada", "salida", "ajuste"] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

export const MOTIVOS: Record<TipoMovimiento, Record<string, string>> = {
  entrada: { compra: "Compra o pedido", devolucion: "Devolución de un prestador", otro: "Otro" },
  salida: { entrega: "Entrega a un prestador", baja: "Baja por daño", perdida: "Pérdida", otro: "Otro" },
  ajuste: { conteo: "Conteo de bodega" },
};

export const ETIQUETA_TIPO: Record<TipoMovimiento, string> = {
  entrada: "Entrada",
  salida: "Salida",
  ajuste: "Ajuste por conteo",
};

export interface VarianteArticulo {
  nombre: string;
  /** Por debajo de esto se avisa que hay que pedir más. 0 = sin aviso. */
  minimo: number;
}

export interface ArticuloInventario {
  id: number;
  nombre: string;
  descripcion: string;
  variantes: VarianteArticulo[];
  archivado: boolean;
  /** Existencia de cada variante, por nombre. */
  existencias: Record<string, number>;
  /** ISO UTC del último movimiento vigente, o null si no tiene. */
  ultimoMovimiento: string | null;
}

export interface MovimientoInventario {
  id: number;
  articuloId: number;
  variante: string;
  tipo: TipoMovimiento;
  motivo: string;
  /** Lo que cambió la existencia: positivo entra, negativo sale. */
  cantidad: number;
  /** En un ajuste, lo que se contó en bodega. */
  conteo: number | null;
  /** AAAA-MM-DD. */
  fecha: string;
  nota: string;
  /** A quién se le entregó o quién devolvió. */
  dotacionId: number | null;
  personaNombre: string | null;
  /** ISO UTC. */
  creadoAt: string;
  creadoPorNombre: string | null;
  anulado: boolean;
  anuladoPorNombre: string | null;
}

export interface DatosArticulo {
  nombre: string;
  descripcion: string;
  variantes: VarianteArticulo[];
}

export interface DatosMovimiento {
  tipo: TipoMovimiento;
  motivo: string;
  fecha: string;
  nota: string;
  dotacionId: number | null;
  /** Por variante. En entrada y salida es cuánto; en ajuste es lo que se contó. */
  lineas: { variante: string; cantidad: number }[];
}

// ─── Cálculos ────────────────────────────────────────────────────────────────

export function existenciaTotal(a: ArticuloInventario): number {
  return a.variantes.reduce((s, v) => s + (a.existencias[v.nombre] ?? 0), 0);
}

/** Variantes que están en el mínimo o por debajo (solo las que tienen mínimo). */
export function variantesBajas(a: ArticuloInventario): VarianteArticulo[] {
  return a.variantes.filter((v) => v.minimo > 0 && (a.existencias[v.nombre] ?? 0) <= v.minimo);
}

/** Existencia por variante a partir de los movimientos vigentes. */
export function sumarExistencias(movimientos: Pick<MovimientoInventario, "variante" | "cantidad" | "anulado">[]): Record<string, number> {
  const total: Record<string, number> = {};
  for (const m of movimientos) {
    if (m.anulado) continue;
    total[m.variante] = (total[m.variante] ?? 0) + m.cantidad;
  }
  return total;
}

/**
 * Convierte lo que se escribió en el formulario en los cambios de existencia.
 * En un ajuste, la diferencia entre lo contado y lo que había; las variantes
 * que quedan igual no generan movimiento.
 */
export function cambiosDeMovimiento(
  datos: Pick<DatosMovimiento, "tipo" | "lineas">,
  existencias: Record<string, number>
): { variante: string; cantidad: number; conteo: number | null }[] {
  const cambios: { variante: string; cantidad: number; conteo: number | null }[] = [];
  for (const l of datos.lineas) {
    if (datos.tipo === "ajuste") {
      const diferencia = l.cantidad - (existencias[l.variante] ?? 0);
      if (diferencia !== 0) cambios.push({ variante: l.variante, cantidad: diferencia, conteo: l.cantidad });
    } else if (l.cantidad > 0) {
      cambios.push({ variante: l.variante, cantidad: datos.tipo === "salida" ? -l.cantidad : l.cantidad, conteo: null });
    }
  }
  return cambios;
}

/** Las salidas que dejarían una variante en negativo, con lo que hay de cada una. */
export function faltantes(
  cambios: { variante: string; cantidad: number }[],
  existencias: Record<string, number>
): { variante: string; hay: number; pide: number }[] {
  return cambios
    .filter((c) => c.cantidad < 0 && (existencias[c.variante] ?? 0) + c.cantidad < 0)
    .map((c) => ({ variante: c.variante, hay: existencias[c.variante] ?? 0, pide: -c.cantidad }));
}

// ─── Validación ──────────────────────────────────────────────────────────────

function textoLimpio(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function entero(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** Misma variante escrita distinto (mayúsculas, tildes, espacios) cuenta como repetida. */
export function claveVariante(nombre: string): string {
  return nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
}

export function validarArticulo(body: unknown): { error: string } | { data: DatosArticulo } {
  const b = (body ?? {}) as Record<string, unknown>;
  const nombre = textoLimpio(b.nombre);
  if (!nombre) return { error: "Escribe el nombre del artículo." };
  if (nombre.length > MAX_NOMBRE_ARTICULO) return { error: `El nombre admite hasta ${MAX_NOMBRE_ARTICULO} caracteres.` };
  if (["CHALECO", "CHALECOS", "CAMISA", "CAMISAS"].includes(claveVariante(nombre))) {
    return { error: "Chalecos y camisas ya tienen su propio inventario." };
  }
  const descripcion = textoLimpio(b.descripcion);
  if (descripcion.length > MAX_DESCRIPCION_ARTICULO) {
    return { error: `La descripción admite hasta ${MAX_DESCRIPCION_ARTICULO} caracteres.` };
  }

  const recibidas = Array.isArray(b.variantes) ? (b.variantes as Record<string, unknown>[]) : [];
  const variantes: VarianteArticulo[] = [];
  const vistas = new Set<string>();
  for (const v of recibidas) {
    const n = textoLimpio(v?.nombre);
    if (!n) continue;
    if (n.length > MAX_NOMBRE_VARIANTE) return { error: `«${n.slice(0, 20)}…»: cada variante admite hasta ${MAX_NOMBRE_VARIANTE} caracteres.` };
    const clave = claveVariante(n);
    if (vistas.has(clave)) return { error: `La variante «${n}» está repetida.` };
    vistas.add(clave);
    const minimo = entero(v?.minimo);
    if (minimo === null || minimo > MAX_CANTIDAD_MOVIMIENTO) return { error: `El mínimo de «${n}» debe ser un número entero.` };
    variantes.push({ nombre: n, minimo });
  }
  if (variantes.length === 0) return { error: "Agrega al menos una variante (por ejemplo «Única» o las tallas)." };
  if (variantes.length > MAX_VARIANTES) return { error: `Un artículo admite hasta ${MAX_VARIANTES} variantes.` };
  return { data: { nombre, descripcion, variantes } };
}

export function validarMovimiento(body: unknown, variantes: VarianteArticulo[]): { error: string } | { data: DatosMovimiento } {
  const b = (body ?? {}) as Record<string, unknown>;
  const tipo = TIPOS_MOVIMIENTO.find((t) => t === b.tipo);
  if (!tipo) return { error: "El movimiento debe ser una entrada, una salida o un ajuste." };
  const motivo = typeof b.motivo === "string" && b.motivo in MOTIVOS[tipo] ? b.motivo : null;
  if (!motivo) return { error: "Escoge el motivo." };
  const fecha = typeof b.fecha === "string" ? b.fecha.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(Date.parse(`${fecha}T12:00:00Z`))) {
    return { error: "Escoge la fecha." };
  }
  const nota = textoLimpio(b.nota);
  if (nota.length > MAX_NOTA_MOVIMIENTO) return { error: `La nota admite hasta ${MAX_NOTA_MOVIMIENTO} caracteres.` };

  let dotacionId: number | null = null;
  if (b.dotacionId !== undefined && b.dotacionId !== null && b.dotacionId !== "") {
    const n = Number(b.dotacionId);
    if (!Number.isInteger(n) || n <= 0) return { error: "Ese prestador no existe." };
    dotacionId = n;
  }
  if (tipo === "salida" && motivo === "entrega" && !dotacionId) return { error: "Escoge a qué prestador se le entregó." };
  if (tipo === "entrada" && motivo === "devolucion" && !dotacionId) return { error: "Escoge qué prestador lo devolvió." };
  if (tipo === "ajuste") dotacionId = null;

  const recibidas = Array.isArray(b.lineas) ? (b.lineas as Record<string, unknown>[]) : [];
  const lineas: { variante: string; cantidad: number }[] = [];
  for (const l of recibidas) {
    const variante = variantes.find((v) => v.nombre === l?.variante);
    if (!variante) return { error: "Una de las variantes ya no existe. Actualiza la página." };
    if (lineas.some((x) => x.variante === variante.nombre)) return { error: `La variante «${variante.nombre}» está repetida.` };
    // En un ajuste, dejar la casilla vacía es «no lo conté»; en los demás es cero.
    if (tipo === "ajuste" && (l?.cantidad === "" || l?.cantidad === null || l?.cantidad === undefined)) continue;
    const cantidad = entero(l?.cantidad);
    if (cantidad === null || cantidad > MAX_CANTIDAD_MOVIMIENTO) {
      return { error: `Revisa la cantidad de «${variante.nombre}»: debe ser un número entero.` };
    }
    lineas.push({ variante: variante.nombre, cantidad });
  }
  if (tipo !== "ajuste" && !lineas.some((l) => l.cantidad > 0)) return { error: "Escribe al menos una cantidad." };
  if (tipo === "ajuste" && lineas.length === 0) return { error: "Escribe lo que contaste de al menos una variante." };
  return { data: { tipo, motivo, fecha, nota, dotacionId, lineas } };
}
