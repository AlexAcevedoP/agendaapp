import { NextResponse } from "next/server";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  BASE_POR_GRUPO,
  COLUMNAS_COMERCIAL_FIJAS,
  MAX_CORTO_CHECKLIST,
  MAX_NOMBRE_CHECKLIST,
  claveItemChecklist,
  esColumnaChecklist,
  esColumnaComercial,
  esGrupoChecklist,
  esItemFijo,
  etiquetaListaChecklist,
  idItemDeClave,
  limpiarTextoChecklist,
  normalizarTextoChecklist,
  type GrupoChecklist,
  type ItemChecklist,
} from "@/lib/checklist";

export class ErrorChecklist extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function respuestaErrorChecklist(err: unknown, porDefecto: string) {
  if (err instanceof ErrorChecklist) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(`checklist: ${porDefecto}:`, err);
  return NextResponse.json({ error: porDefecto }, { status: 500 });
}

interface ConfigGrupo {
  items: string;
  marcas: string;
  historial: string;
  columnas: string;
  modulo: string;
  nombre: string;
  esColumna: (v: unknown) => boolean;
}

const GRUPOS: Record<GrupoChecklist, ConfigGrupo> = {
  checklist: {
    items: "candelario_checklist_items",
    marcas: "candelario_checklist_marcas",
    historial: "candelario_checklist_historial",
    columnas: "id, nombre, corto, columna, orden, eliminado, 0 AS reversible",
    modulo: "agenda-rh",
    nombre: "la checklist",
    esColumna: esColumnaChecklist,
  },
  comercial: {
    items: "candelario_comercial_items",
    marcas: "candelario_comercial_marcas",
    historial: "candelario_comercial_historial",
    columnas: "id, nombre, corto, columna, orden, eliminado, reversible",
    modulo: "agendas-asesorias",
    nombre: "Comercial",
    esColumna: esColumnaComercial,
  },
};

export function moduloDeGrupo(grupo: GrupoChecklist): string {
  return GRUPOS[grupo].modulo;
}

export function grupoDeSolicitud(req: Request): GrupoChecklist {
  const valor = new URL(req.url).searchParams.get("grupo");
  if (!valor) return "checklist";
  if (!esGrupoChecklist(valor)) throw new ErrorChecklist("Esa lista no existe", 404);
  return valor;
}

interface Usuario {
  email: string;
  nombre: string | null;
}

interface FilaItem extends RowDataPacket {
  id: number;
  nombre: string;
  corto: string | null;
  columna: string | null;
  orden: number;
  eliminado: number;
  reversible: number;
}

type DatosItem = { nombre?: unknown; corto?: unknown; reversible?: unknown };
type Accion = "sembrar" | "crear" | "editar" | "eliminar" | "restaurar" | "ordenar";

const listos: Partial<Record<GrupoChecklist, Promise<void>>> = {};

export function asegurarChecklist(pool: Pool, grupo: GrupoChecklist = "checklist"): Promise<void> {
  let listo = listos[grupo];
  if (!listo) {
    listo = crearTablas(pool, grupo).catch((err) => {
      delete listos[grupo];
      throw err;
    });
    listos[grupo] = listo;
  }
  return listo;
}

async function crearTablas(pool: Pool, grupo: GrupoChecklist) {
  const t = GRUPOS[grupo];
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${t.items} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nombre VARCHAR(80) NOT NULL,
      corto VARCHAR(40) NULL,
      columna VARCHAR(32) NULL,
      orden INT NOT NULL DEFAULT 0,${grupo === "comercial" ? "\n      reversible TINYINT(1) NOT NULL DEFAULT 0," : ""}
      eliminado TINYINT(1) NOT NULL DEFAULT 0,
      eliminado_por VARCHAR(255) NULL,
      eliminado_en DATETIME NULL,
      creado_por VARCHAR(255) NULL,
      actualizado_por VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_columna (columna)
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${t.marcas} (
      event_key VARCHAR(64) NOT NULL,
      item_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (event_key, item_id),
      KEY idx_item (item_id)
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${t.historial} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      accion VARCHAR(20) NOT NULL,
      item_id INT NULL,
      antes TEXT NULL,
      despues TEXT NULL,
      usuario VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
  await sembrarSiHaceFalta(pool, grupo);
  if (grupo === "comercial") await restaurarFijos(pool);
}

async function contar(pool: Pool, sql: string): Promise<number> {
  const [filas] = await pool.query<RowDataPacket[]>(sql);
  return Number(filas[0]?.n) || 0;
}

async function sembrarSiHaceFalta(pool: Pool, grupo: GrupoChecklist) {
  const t = GRUPOS[grupo];
  if ((await contar(pool, `SELECT COUNT(*) AS n FROM ${t.items}`)) > 0) return;
  if ((await contar(pool, `SELECT COUNT(*) AS n FROM ${t.historial} WHERE accion = 'sembrar'`)) > 0) return;
  const base = BASE_POR_GRUPO[grupo];
  const [r] =
    grupo === "comercial"
      ? await pool.query<ResultSetHeader>(
          `INSERT IGNORE INTO ${t.items}
             (id, nombre, corto, columna, orden, reversible, creado_por, actualizado_por)
           VALUES ?`,
          [base.map((item, i) => [i + 1, item.nombre, item.corto, item.columna, i, item.reversible ? 1 : 0, "sistema", "sistema"])]
        )
      : await pool.query<ResultSetHeader>(
          `INSERT IGNORE INTO ${t.items}
             (id, nombre, corto, columna, orden, creado_por, actualizado_por)
           VALUES ?`,
          [base.map((item, i) => [Number(item.id), item.nombre, item.corto, item.columna, i, "sistema", "sistema"])]
        );
  if (r.affectedRows > 0) {
    await registrarSinFallar(pool, grupo, "sembrar", null, null, { items: base.map((i) => i.nombre) }, "sistema");
  }
}

async function restaurarFijos(pool: Pool) {
  const t = GRUPOS.comercial;
  const [filas] = await pool.query<FilaItem[]>(
    `SELECT ${t.columnas} FROM ${t.items} WHERE eliminado = 1 AND columna IN (?)`,
    [COLUMNAS_COMERCIAL_FIJAS]
  );
  if (filas.length === 0) return;
  await pool.query(
    `UPDATE ${t.items}
     SET eliminado = 0, eliminado_por = NULL, eliminado_en = NULL, actualizado_por = ?
     WHERE id IN (?)`,
    ["sistema", filas.map((f) => Number(f.id))]
  );
  for (const f of filas) {
    const item = aItem("comercial", f);
    await registrarSinFallar(pool, "comercial", "restaurar", item.id, null, resumen("comercial", item), "sistema");
  }
}

function aItem(grupo: GrupoChecklist, f: FilaItem): ItemChecklist {
  const columna = GRUPOS[grupo].esColumna(f.columna) ? (f.columna as ItemChecklist["columna"]) : null;
  return {
    id: String(f.id),
    clave: columna ?? claveItemChecklist(f.id, grupo),
    nombre: String(f.nombre),
    corto: f.corto ? String(f.corto) : null,
    columna,
    orden: Number(f.orden) || 0,
    reversible: Number(f.reversible) === 1,
  };
}

async function leerItems(pool: Pool, grupo: GrupoChecklist, eliminados: boolean): Promise<ItemChecklist[]> {
  await asegurarChecklist(pool, grupo);
  const t = GRUPOS[grupo];
  const [filas] = await pool.query<FilaItem[]>(
    `SELECT ${t.columnas} FROM ${t.items}
     WHERE eliminado = ?
     ORDER BY ${eliminados ? "eliminado_en DESC, id DESC" : "orden, id"}`,
    [eliminados ? 1 : 0]
  );
  return filas.map((f) => aItem(grupo, f));
}

export function leerChecklist(pool: Pool, grupo: GrupoChecklist = "checklist"): Promise<ItemChecklist[]> {
  return leerItems(pool, grupo, false);
}

export function leerChecklistEliminados(pool: Pool, grupo: GrupoChecklist = "checklist"): Promise<ItemChecklist[]> {
  return leerItems(pool, grupo, true);
}

async function itemPorId(
  pool: Pool,
  grupo: GrupoChecklist,
  id: string
): Promise<{ item: ItemChecklist; eliminado: boolean }> {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new ErrorChecklist("Ese ítem no existe", 404);
  await asegurarChecklist(pool, grupo);
  const t = GRUPOS[grupo];
  const [filas] = await pool.query<FilaItem[]>(`SELECT ${t.columnas} FROM ${t.items} WHERE id = ?`, [n]);
  if (!filas[0]) throw new ErrorChecklist("Ese ítem ya no existe", 404);
  return { item: aItem(grupo, filas[0]), eliminado: Number(filas[0].eliminado) === 1 };
}

export async function contarMarcasChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  items: ItemChecklist[]
): Promise<Record<string, number>> {
  await asegurarChecklist(pool, grupo);
  const conteo = new Map<string, number>();
  const [porItem] = await pool.query<RowDataPacket[]>(
    `SELECT item_id, COUNT(*) AS n FROM ${GRUPOS[grupo].marcas} GROUP BY item_id`
  );
  for (const f of porItem) conteo.set(String(f.item_id), Number(f.n) || 0);

  const conColumna = items.filter((i) => i.columna !== null);
  if (conColumna.length > 0) {
    try {
      const [filas] = await pool.query<RowDataPacket[]>(
        `SELECT ${conColumna.map((i) => `COALESCE(SUM(\`${i.columna}\` = 1), 0) AS \`${i.columna}\``).join(", ")}
         FROM candelario_checks`
      );
      for (const i of conColumna) conteo.set(i.id, Number(filas[0]?.[i.columna as string]) || 0);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code !== "ER_NO_SUCH_TABLE" && code !== "ER_BAD_FIELD_ERROR") throw err;
    }
  }
  return Object.fromEntries(items.map((i) => [i.id, conteo.get(i.id) ?? 0]));
}

function validarTexto(texto: string, campo: string, max: number) {
  if (texto.length > max) throw new ErrorChecklist(`${campo} puede tener hasta ${max} caracteres`);
  if (/[\u{10000}-\u{10FFFF}]/u.test(texto)) throw new ErrorChecklist(`${campo} no puede llevar emojis`);
  if (/[\u0000-\u001f\u007f]/.test(texto)) throw new ErrorChecklist(`${campo} tiene caracteres no válidos`);
  if (!/[\p{L}\p{N}]/u.test(texto)) throw new ErrorChecklist(`${campo} necesita al menos una letra o un número`);
}

function limpiarCorto(grupo: GrupoChecklist, raw: unknown, nombre: string): string | null {
  if (grupo !== "checklist") return null;
  const corto = limpiarTextoChecklist(raw);
  return corto && corto !== nombre ? corto : null;
}

function validarItem(
  grupo: GrupoChecklist,
  nombre: string,
  corto: string | null,
  activos: ItemChecklist[],
  idPropio?: string
) {
  if (!nombre) throw new ErrorChecklist("Escribe el nombre del ítem");
  validarTexto(nombre, "El nombre", MAX_NOMBRE_CHECKLIST);
  if (corto) validarTexto(corto, "El nombre corto", MAX_CORTO_CHECKLIST);
  const otros = activos.filter((i) => i.id !== idPropio);
  const n = normalizarTextoChecklist(nombre);
  if (otros.some((i) => normalizarTextoChecklist(i.nombre) === n)) {
    throw new ErrorChecklist(`Ya hay un ítem con ese nombre en ${GRUPOS[grupo].nombre}`, 409);
  }
  const etiqueta = etiquetaListaChecklist({ nombre, corto });
  const e = normalizarTextoChecklist(etiqueta);
  if (otros.some((i) => normalizarTextoChecklist(etiquetaListaChecklist(i)) === e)) {
    throw new ErrorChecklist(`En la lista ya hay un ítem que se ve como «${etiqueta}»`, 409);
  }
}

function siguienteOrden(activos: ItemChecklist[]): number {
  return activos.reduce((max, i) => Math.max(max, i.orden), -1) + 1;
}

function resumen(grupo: GrupoChecklist, i: ItemChecklist) {
  return grupo === "comercial"
    ? { nombre: i.nombre, columna: i.columna, reversible: i.reversible }
    : { nombre: i.nombre, corto: i.corto, columna: i.columna };
}

async function registrar(
  pool: Pool,
  grupo: GrupoChecklist,
  accion: Accion,
  itemId: string | null,
  antes: object | null,
  despues: object | null,
  usuario: string
) {
  await pool.query(
    `INSERT INTO ${GRUPOS[grupo].historial} (accion, item_id, antes, despues, usuario)
     VALUES (?, ?, ?, ?, ?)`,
    [
      accion,
      itemId === null ? null : Number(itemId),
      antes ? JSON.stringify(antes) : null,
      despues ? JSON.stringify(despues) : null,
      usuario,
    ]
  );
}

async function registrarSinFallar(...args: Parameters<typeof registrar>) {
  try {
    await registrar(...args);
  } catch (err) {
    console.error("checklist: no se pudo guardar el historial:", err);
  }
}

export async function crearItemChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  datos: DatosItem,
  usuario: Usuario
): Promise<ItemChecklist> {
  const activos = await leerChecklist(pool, grupo);
  const nombre = limpiarTextoChecklist(datos.nombre);
  const corto = limpiarCorto(grupo, datos.corto, nombre);
  const reversible = grupo === "comercial" && datos.reversible !== false;
  validarItem(grupo, nombre, corto, activos);
  const orden = siguienteOrden(activos);
  const t = GRUPOS[grupo];
  const [r] =
    grupo === "comercial"
      ? await pool.query<ResultSetHeader>(
          `INSERT INTO ${t.items} (nombre, corto, orden, reversible, creado_por, actualizado_por)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [nombre, corto, orden, reversible ? 1 : 0, usuario.email, usuario.email]
        )
      : await pool.query<ResultSetHeader>(
          `INSERT INTO ${t.items} (nombre, corto, orden, creado_por, actualizado_por)
           VALUES (?, ?, ?, ?, ?)`,
          [nombre, corto, orden, usuario.email, usuario.email]
        );
  const item: ItemChecklist = {
    id: String(r.insertId),
    clave: claveItemChecklist(r.insertId, grupo),
    nombre,
    corto,
    columna: null,
    orden,
    reversible,
  };
  await registrarSinFallar(pool, grupo, "crear", item.id, null, resumen(grupo, item), usuario.email);
  return item;
}

export async function actualizarItemChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  id: string,
  datos: DatosItem,
  usuario: Usuario
): Promise<ItemChecklist> {
  const { item: antes, eliminado } = await itemPorId(pool, grupo, id);
  if (eliminado) throw new ErrorChecklist("Ese ítem está eliminado; restáuralo para editarlo", 409);
  const nombre = datos.nombre === undefined ? antes.nombre : limpiarTextoChecklist(datos.nombre);
  const corto = limpiarCorto(grupo, datos.corto === undefined ? antes.corto : datos.corto, nombre);
  const reversible =
    grupo === "comercial" && typeof datos.reversible === "boolean" ? datos.reversible : antes.reversible;
  if (reversible !== antes.reversible && antes.columna !== null) {
    throw new ErrorChecklist(`«${antes.nombre}» es uno de los ítems de siempre: no se puede cambiar si se desmarca`, 409);
  }
  if (nombre !== antes.nombre && esItemFijo(antes)) {
    throw new ErrorChecklist(`«${antes.nombre}» es fijo: no se le puede cambiar el nombre`, 409);
  }
  if (nombre === antes.nombre && corto === antes.corto && reversible === antes.reversible) return antes;
  validarItem(grupo, nombre, corto, await leerChecklist(pool, grupo), antes.id);

  const t = GRUPOS[grupo];
  if (grupo === "comercial") {
    await pool.query(`UPDATE ${t.items} SET nombre = ?, corto = ?, reversible = ?, actualizado_por = ? WHERE id = ?`, [
      nombre,
      corto,
      reversible ? 1 : 0,
      usuario.email,
      Number(antes.id),
    ]);
  } else {
    await pool.query(`UPDATE ${t.items} SET nombre = ?, corto = ?, actualizado_por = ? WHERE id = ?`, [
      nombre,
      corto,
      usuario.email,
      Number(antes.id),
    ]);
  }
  const despues: ItemChecklist = { ...antes, nombre, corto, reversible };
  await registrarSinFallar(pool, grupo, "editar", antes.id, resumen(grupo, antes), resumen(grupo, despues), usuario.email);
  return despues;
}

export async function eliminarItemChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  id: string,
  usuario: Usuario
): Promise<void> {
  const { item, eliminado } = await itemPorId(pool, grupo, id);
  if (esItemFijo(item)) throw new ErrorChecklist(`«${item.nombre}» es fijo: no se puede eliminar`, 409);
  if (eliminado) return;
  await pool.query(
    `UPDATE ${GRUPOS[grupo].items}
     SET eliminado = 1, eliminado_por = ?, eliminado_en = ?, actualizado_por = ?
     WHERE id = ?`,
    [usuario.email, new Date(), usuario.email, Number(item.id)]
  );
  await registrarSinFallar(pool, grupo, "eliminar", item.id, resumen(grupo, item), null, usuario.email);
}

export async function restaurarItemChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  id: string,
  usuario: Usuario
): Promise<ItemChecklist> {
  const { item, eliminado } = await itemPorId(pool, grupo, id);
  if (!eliminado) return item;
  const activos = await leerChecklist(pool, grupo);
  try {
    validarItem(grupo, item.nombre, item.corto, activos, item.id);
  } catch (err) {
    if (err instanceof ErrorChecklist && err.status === 409) {
      throw new ErrorChecklist(
        `No se puede restaurar «${item.nombre}»: ya hay otro ítem con ese nombre. Cámbiale el nombre al otro primero.`,
        409
      );
    }
    throw err;
  }
  const orden = siguienteOrden(activos);
  await pool.query(
    `UPDATE ${GRUPOS[grupo].items}
     SET eliminado = 0, eliminado_por = NULL, eliminado_en = NULL, orden = ?, actualizado_por = ?
     WHERE id = ?`,
    [orden, usuario.email, Number(item.id)]
  );
  const restaurado: ItemChecklist = { ...item, orden };
  await registrarSinFallar(pool, grupo, "restaurar", item.id, null, resumen(grupo, restaurado), usuario.email);
  return restaurado;
}

export async function ordenarChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  ids: unknown,
  usuario: Usuario
): Promise<ItemChecklist[]> {
  if (!Array.isArray(ids) || ids.length > 200 || ids.some((x) => typeof x !== "string" && typeof x !== "number")) {
    throw new ErrorChecklist("El orden enviado no es válido");
  }
  const actuales = await leerChecklist(pool, grupo);
  const existentes = new Set(actuales.map((i) => i.id));
  const pedidos = [...new Set(ids.map(String))].filter((id) => existentes.has(id));
  const final = [...pedidos, ...actuales.map((i) => i.id).filter((id) => !pedidos.includes(id))];
  if (final.length === 0 || final.every((id, i) => actuales[i]?.id === id)) return actuales;

  await pool.query(
    `UPDATE ${GRUPOS[grupo].items}
     SET orden = CASE id ${final.map(() => "WHEN ? THEN ?").join(" ")} ELSE orden END
     WHERE id IN (?)`,
    [...final.flatMap((id, i) => [Number(id), i]), final.map(Number)]
  );
  const nombres = new Map(actuales.map((i) => [i.id, i.nombre]));
  await registrarSinFallar(
    pool,
    grupo,
    "ordenar",
    null,
    { orden: actuales.map((i) => i.nombre) },
    { orden: final.map((id) => nombres.get(id)) },
    usuario.email
  );
  return leerChecklist(pool, grupo);
}

export async function leerMarcasChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  keys: string[]
): Promise<Record<string, Record<string, boolean>>> {
  const data: Record<string, Record<string, boolean>> = {};
  if (keys.length === 0) return data;
  await asegurarChecklist(pool, grupo);
  const [filas] = await pool.query<RowDataPacket[]>(
    `SELECT event_key, item_id FROM ${GRUPOS[grupo].marcas} WHERE event_key IN (?)`,
    [keys]
  );
  for (const f of filas) {
    const key = String(f.event_key).toUpperCase();
    if (!data[key]) data[key] = {};
    data[key][claveItemChecklist(f.item_id, grupo)] = true;
  }
  return data;
}

function idsDeClaves(grupo: GrupoChecklist, claves: string[]): number[] {
  return [...new Set(claves.map((c) => idItemDeClave(c, grupo)).filter((n): n is number => n !== null))];
}

export async function marcarItemsChecklist(
  pool: Pool,
  grupo: GrupoChecklist,
  key: string,
  claves: string[]
): Promise<string[]> {
  const ids = idsDeClaves(grupo, claves);
  if (ids.length === 0) return [];
  await asegurarChecklist(pool, grupo);
  const t = GRUPOS[grupo];
  const [activos] = await pool.query<RowDataPacket[]>(
    `SELECT id FROM ${t.items} WHERE id IN (?) AND eliminado = 0 AND columna IS NULL`,
    [ids]
  );
  const validos = new Set(activos.map((f) => Number(f.id)));
  if (ids.some((id) => !validos.has(id))) {
    throw new ErrorChecklist(`Ese ítem ya no está en ${t.nombre}. Actualiza la página.`, 409);
  }
  await pool.query(`INSERT IGNORE INTO ${t.marcas} (event_key, item_id) VALUES ?`, [ids.map((id) => [key, id])]);
  return ids.map((id) => claveItemChecklist(id, grupo));
}

export async function desmarcarItemsComercial(pool: Pool, key: string, claves: string[]): Promise<string[]> {
  const ids = idsDeClaves("comercial", claves);
  if (ids.length === 0) return [];
  await asegurarChecklist(pool, "comercial");
  const t = GRUPOS.comercial;
  const [activos] = await pool.query<RowDataPacket[]>(
    `SELECT id, reversible FROM ${t.items} WHERE id IN (?) AND eliminado = 0 AND columna IS NULL`,
    [ids]
  );
  const reversibles = new Map(activos.map((f) => [Number(f.id), Number(f.reversible) === 1]));
  if (ids.some((id) => !reversibles.has(id))) {
    throw new ErrorChecklist(`Ese ítem ya no está en ${t.nombre}. Actualiza la página.`, 409);
  }
  if (ids.some((id) => !reversibles.get(id))) {
    throw new ErrorChecklist("Ese ítem no se puede desmarcar", 409);
  }
  await pool.query(`DELETE FROM ${t.marcas} WHERE event_key = ? AND item_id IN (?)`, [key, ids]);
  return ids.map((id) => claveItemChecklist(id, "comercial"));
}
