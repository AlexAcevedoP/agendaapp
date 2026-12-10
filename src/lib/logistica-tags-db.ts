import { NextResponse } from "next/server";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  MAX_NOMBRE_TAG_LOGISTICA,
  type ConteoUsoTagLogistica,
  type TagLogistica,
  type TextoTagLogistica,
  esColorTagLogistica,
  esTextoTagLogistica,
  mismoTagLogistica,
  normalizarTagLogistica,
} from "@/lib/logistica-tags";

export class ErrorTagsLogistica extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function respuestaErrorTagsLogistica(err: unknown, porDefecto: string) {
  if (err instanceof ErrorTagsLogistica) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(`logistica-tags: ${porDefecto}:`, err);
  return NextResponse.json({ error: porDefecto }, { status: 500 });
}

interface Usuario {
  email: string;
  nombre: string | null;
}

export interface EntradaLogistica {
  tags: string[];
  colorTag: string | null;
}

interface FilaCatalogo extends RowDataPacket {
  id: number;
  clave: string;
  nombre: string;
  color: string;
  texto: string;
  en_columna: number;
  en_fila: number;
  orden: number;
}

interface FilaEntrada extends RowDataPacket {
  event_key: string;
  tags: string | null;
}

type DatosTag = { nombre?: unknown; color?: unknown; texto?: unknown; enColumna?: unknown; enFila?: unknown };
type CambiosTag = Partial<Pick<TagLogistica, "nombre" | "color" | "texto" | "enColumna" | "enFila">>;

const SEMILLA: { nombre: string; color: string; texto: TextoTagLogistica }[] = [
  { nombre: "Listo", color: "#a1c384", texto: "negro" },
  { nombre: "Novedad", color: "#fdd87d", texto: "negro" },
  { nombre: "Virtual", color: "#c084fc", texto: "blanco" },
  { nombre: "Registro + Votación", color: "#60a5fa", texto: "blanco" },
  { nombre: "Indumentaria", color: "#713f12", texto: "blanco" },
  { nombre: "Cancelada", color: "#f87171", texto: "blanco" },
  { nombre: "Video beam, pantalla", color: "#f78dcc", texto: "negro" },
  { nombre: "Grabación", color: "#443f42", texto: "blanco" },
  { nombre: "Sonido doble", color: "#ec7e1d", texto: "blanco" },
  { nombre: "Segunda convocatoria", color: "#791359", texto: "blanco" },
  { nombre: "SISTEVOT", color: "#5c76bf", texto: "blanco" },
  { nombre: "Doble pantalla", color: "#2dd4bf", texto: "negro" },
  { nombre: "Reseller", color: "#d946ef", texto: "blanco" },
  { nombre: "Solo sonido", color: "#06b6d4", texto: "blanco" },
  { nombre: "Actas", color: "#84cc16", texto: "negro" },
  { nombre: "Solo pantalla", color: "#38bdf8", texto: "negro" },
  { nombre: "Solo video beam", color: "#fb7185", texto: "blanco" },
  { nombre: "Mixta", color: "#8b5cf6", texto: "blanco" },
  { nombre: "Módulos", color: "#4338ca", texto: "blanco" },
];

let entradasListas: Promise<void> | null = null;
let catalogoListo: Promise<void> | null = null;

export function asegurarTablaEntradas(pool: Pool): Promise<void> {
  if (!entradasListas) {
    entradasListas = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS candelario_logistica_tags (
          event_key VARCHAR(64) PRIMARY KEY,
          tags TEXT,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
    })().catch((err) => {
      entradasListas = null;
      throw err;
    });
  }
  return entradasListas;
}

function asegurarCatalogo(pool: Pool): Promise<void> {
  if (!catalogoListo) {
    catalogoListo = (async () => {
      await asegurarTablaEntradas(pool);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS candelario_logistica_tags_catalogo (
          id INT AUTO_INCREMENT PRIMARY KEY,
          clave VARCHAR(80) NOT NULL,
          nombre VARCHAR(80) NOT NULL,
          color CHAR(7) NOT NULL,
          texto VARCHAR(10) NOT NULL DEFAULT 'auto',
          en_columna TINYINT(1) NOT NULL DEFAULT 1,
          en_fila TINYINT(1) NOT NULL DEFAULT 1,
          orden INT NOT NULL DEFAULT 0,
          creado_por VARCHAR(255) NULL,
          actualizado_por VARCHAR(255) NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uq_clave (clave)
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS candelario_logistica_tags_historial (
          id INT AUTO_INCREMENT PRIMARY KEY,
          accion VARCHAR(20) NOT NULL,
          tag_id INT NULL,
          clave VARCHAR(80) NULL,
          antes TEXT NULL,
          despues TEXT NULL,
          afectados MEDIUMTEXT NULL,
          usuario VARCHAR(255) NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      await sembrarSiHaceFalta(pool);
    })().catch((err) => {
      catalogoListo = null;
      throw err;
    });
  }
  return catalogoListo;
}

async function contar(pool: Pool, sql: string): Promise<number> {
  const [filas] = await pool.query<RowDataPacket[]>(sql);
  return Number(filas[0]?.n) || 0;
}

async function sembrarSiHaceFalta(pool: Pool) {
  if ((await contar(pool, `SELECT COUNT(*) AS n FROM candelario_logistica_tags_catalogo`)) > 0) return;
  if ((await contar(pool, `SELECT COUNT(*) AS n FROM candelario_logistica_tags_historial WHERE accion = 'sembrar'`)) > 0) return;
  const filas = SEMILLA.map((t, i) => [i + 1, t.nombre, t.nombre, t.color, t.texto, 1, 1, i, "sistema", "sistema"]);
  const [r] = await pool.query<ResultSetHeader>(
    `INSERT IGNORE INTO candelario_logistica_tags_catalogo
       (id, clave, nombre, color, texto, en_columna, en_fila, orden, creado_por, actualizado_por)
     VALUES ?`,
    [filas]
  );
  if (r.affectedRows > 0) {
    await registrarSinFallar(pool, "sembrar", null, null, null, { tags: SEMILLA.map((t) => t.nombre) }, "sistema");
  }
}

export function parsearEntradaLogistica(raw: unknown): EntradaLogistica {
  if (!raw) return { tags: [], colorTag: null };
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed)) {
      return { tags: parsed.filter((t): t is string => typeof t === "string"), colorTag: null };
    }
    if (parsed && typeof parsed === "object") {
      const p = parsed as { tags?: unknown; colorTag?: unknown };
      const tags = Array.isArray(p.tags) ? p.tags.filter((t): t is string => typeof t === "string") : [];
      return { tags, colorTag: typeof p.colorTag === "string" ? p.colorTag : null };
    }
    return { tags: [], colorTag: null };
  } catch {
    return { tags: [], colorTag: null };
  }
}

function aTag(f: FilaCatalogo): TagLogistica {
  return {
    id: String(f.id),
    clave: String(f.clave),
    nombre: String(f.nombre),
    color: esColorTagLogistica(f.color) ? f.color.toLowerCase() : "#9ca3af",
    texto: esTextoTagLogistica(f.texto) ? f.texto : "auto",
    enColumna: Number(f.en_columna) === 1,
    enFila: Number(f.en_fila) === 1,
    orden: Number(f.orden) || 0,
  };
}

const COLUMNAS_CATALOGO = "id, clave, nombre, color, texto, en_columna, en_fila, orden";

export async function leerCatalogoLogistica(pool: Pool): Promise<TagLogistica[]> {
  await asegurarCatalogo(pool);
  const [filas] = await pool.query<FilaCatalogo[]>(
    `SELECT ${COLUMNAS_CATALOGO} FROM candelario_logistica_tags_catalogo ORDER BY orden, id`
  );
  return filas.map(aTag);
}

async function tagPorId(pool: Pool, id: string): Promise<TagLogistica> {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new ErrorTagsLogistica("Ese tag no existe", 404);
  await asegurarCatalogo(pool);
  const [filas] = await pool.query<FilaCatalogo[]>(
    `SELECT ${COLUMNAS_CATALOGO} FROM candelario_logistica_tags_catalogo WHERE id = ?`,
    [n]
  );
  if (!filas[0]) throw new ErrorTagsLogistica("Ese tag ya no existe", 404);
  return aTag(filas[0]);
}

async function leerEntradas(pool: Pool): Promise<FilaEntrada[]> {
  await asegurarTablaEntradas(pool);
  const [filas] = await pool.query<FilaEntrada[]>(
    `SELECT event_key, tags FROM candelario_logistica_tags WHERE tags IS NOT NULL AND tags <> ''`
  );
  return filas;
}

export async function contarUsoTagsLogistica(
  pool: Pool,
  tags: TagLogistica[]
): Promise<Record<string, ConteoUsoTagLogistica>> {
  const conteo = new Map<string, ConteoUsoTagLogistica>();
  const sumar = (token: string, campo: keyof ConteoUsoTagLogistica) => {
    if (!token) return;
    const actual = conteo.get(token) ?? { columna: 0, fila: 0 };
    actual[campo]++;
    conteo.set(token, actual);
  };
  for (const f of await leerEntradas(pool)) {
    const entrada = parsearEntradaLogistica(f.tags);
    for (const t of new Set(entrada.tags.map(normalizarTagLogistica))) sumar(t, "columna");
    if (entrada.colorTag) sumar(normalizarTagLogistica(entrada.colorTag), "fila");
  }
  return Object.fromEntries(
    tags.map((t) => [t.id, conteo.get(normalizarTagLogistica(t.clave)) ?? { columna: 0, fila: 0 }])
  );
}

function limpiarNombre(raw: unknown): string {
  return String(raw ?? "").replace(/\s+/g, " ").trim();
}

function validarNombre(nombre: string, tags: TagLogistica[], idPropio?: string) {
  if (!nombre) throw new ErrorTagsLogistica("Escribe el nombre del tag");
  if (nombre.length > MAX_NOMBRE_TAG_LOGISTICA) {
    throw new ErrorTagsLogistica(`El nombre puede tener hasta ${MAX_NOMBRE_TAG_LOGISTICA} caracteres`);
  }
  if (/[\u{10000}-\u{10FFFF}]/u.test(nombre)) throw new ErrorTagsLogistica("El nombre no puede llevar emojis");
  if (/[\u0000-\u001f\u007f]/.test(nombre)) throw new ErrorTagsLogistica("El nombre tiene caracteres no válidos");
  if (!/[\p{L}\p{N}]/u.test(nombre)) throw new ErrorTagsLogistica("El nombre necesita al menos una letra o un número");
  const n = normalizarTagLogistica(nombre);
  if (tags.some((t) => t.id !== idPropio && normalizarTagLogistica(t.nombre) === n)) {
    throw new ErrorTagsLogistica("Ya existe un tag con ese nombre", 409);
  }
}

function validarColor(color: unknown): string {
  if (!esColorTagLogistica(color)) throw new ErrorTagsLogistica("Elige un color válido");
  return color.toLowerCase();
}

function validarTexto(texto: unknown): TextoTagLogistica {
  if (!esTextoTagLogistica(texto)) throw new ErrorTagsLogistica("Elige cómo se ve el texto del tag");
  return texto;
}

function validarUso(valor: unknown, nombre: string): boolean {
  if (typeof valor !== "boolean") throw new ErrorTagsLogistica(`Valor no válido para «${nombre}»`);
  return valor;
}

function resumen(t: TagLogistica) {
  return { nombre: t.nombre, color: t.color, texto: t.texto, enColumna: t.enColumna, enFila: t.enFila };
}

async function registrar(
  pool: Pool,
  accion: "sembrar" | "crear" | "editar" | "eliminar" | "ordenar",
  tagId: string | null,
  clave: string | null,
  antes: object | null,
  despues: object | null,
  usuario: string,
  afectados?: object
) {
  await pool.query(
    `INSERT INTO candelario_logistica_tags_historial (accion, tag_id, clave, antes, despues, afectados, usuario)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      accion,
      tagId === null ? null : Number(tagId),
      clave,
      antes ? JSON.stringify(antes) : null,
      despues ? JSON.stringify(despues) : null,
      afectados ? JSON.stringify(afectados) : null,
      usuario,
    ]
  );
}

async function registrarSinFallar(...args: Parameters<typeof registrar>) {
  try {
    await registrar(...args);
  } catch (err) {
    console.error("logistica-tags: no se pudo guardar el historial:", err);
  }
}

export async function crearTagLogistica(pool: Pool, datos: DatosTag, usuario: Usuario): Promise<TagLogistica> {
  const actuales = await leerCatalogoLogistica(pool);
  const nombre = limpiarNombre(datos.nombre);
  validarNombre(nombre, actuales);
  const color = validarColor(datos.color);
  const texto = datos.texto === undefined ? "auto" : validarTexto(datos.texto);
  const enColumna = datos.enColumna === undefined ? true : validarUso(datos.enColumna, "Columna");
  const enFila = datos.enFila === undefined ? true : validarUso(datos.enFila, "Fila");

  const ocupadas = new Set(actuales.map((t) => normalizarTagLogistica(t.clave)));
  let clave = nombre;
  for (let i = 2; ocupadas.has(normalizarTagLogistica(clave)); i++) clave = `${nombre} (${i})`;
  const orden = actuales.reduce((max, t) => Math.max(max, t.orden), -1) + 1;

  let id: string;
  try {
    const [r] = await pool.query<ResultSetHeader>(
      `INSERT INTO candelario_logistica_tags_catalogo
         (clave, nombre, color, texto, en_columna, en_fila, orden, creado_por, actualizado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [clave, nombre, color, texto, enColumna ? 1 : 0, enFila ? 1 : 0, orden, usuario.email, usuario.email]
    );
    id = String(r.insertId);
  } catch (err) {
    if ((err as { code?: string }).code === "ER_DUP_ENTRY") {
      throw new ErrorTagsLogistica("Ya existe un tag con un nombre muy parecido", 409);
    }
    throw err;
  }
  const tag: TagLogistica = { id, clave, nombre, color, texto, enColumna, enFila, orden };
  await registrarSinFallar(pool, "crear", id, clave, null, resumen(tag), usuario.email);
  return tag;
}

export async function actualizarTagLogistica(
  pool: Pool,
  id: string,
  datos: DatosTag,
  usuario: Usuario
): Promise<TagLogistica> {
  const antes = await tagPorId(pool, id);
  const cambios: CambiosTag = {};

  if (datos.nombre !== undefined) {
    const nombre = limpiarNombre(datos.nombre);
    if (nombre !== antes.nombre) {
      validarNombre(nombre, await leerCatalogoLogistica(pool), antes.id);
      cambios.nombre = nombre;
    }
  }
  if (datos.color !== undefined) {
    const color = validarColor(datos.color);
    if (color !== antes.color) cambios.color = color;
  }
  if (datos.texto !== undefined) {
    const texto = validarTexto(datos.texto);
    if (texto !== antes.texto) cambios.texto = texto;
  }
  if (datos.enColumna !== undefined) {
    const enColumna = validarUso(datos.enColumna, "Columna");
    if (enColumna !== antes.enColumna) cambios.enColumna = enColumna;
  }
  if (datos.enFila !== undefined) {
    const enFila = validarUso(datos.enFila, "Fila");
    if (enFila !== antes.enFila) cambios.enFila = enFila;
  }
  if (Object.keys(cambios).length === 0) return antes;

  const asignaciones: string[] = [];
  const valores: unknown[] = [];
  const asignar = (columna: string, valor: unknown) => {
    asignaciones.push(`${columna} = ?`);
    valores.push(valor);
  };
  if (cambios.nombre !== undefined) asignar("nombre", cambios.nombre);
  if (cambios.color !== undefined) asignar("color", cambios.color);
  if (cambios.texto !== undefined) asignar("texto", cambios.texto);
  if (cambios.enColumna !== undefined) asignar("en_columna", cambios.enColumna ? 1 : 0);
  if (cambios.enFila !== undefined) asignar("en_fila", cambios.enFila ? 1 : 0);
  asignar("actualizado_por", usuario.email);

  await pool.query(
    `UPDATE candelario_logistica_tags_catalogo SET ${asignaciones.join(", ")} WHERE id = ?`,
    [...valores, Number(antes.id)]
  );
  const despues = { ...antes, ...cambios };
  await registrarSinFallar(pool, "editar", antes.id, antes.clave, resumen(antes), resumen(despues), usuario.email);
  return despues;
}

async function quitarDeEntrada(
  pool: Pool,
  key: string,
  clave: string,
  leido: string | null
): Promise<{ columna: boolean; fila: boolean } | null> {
  let actual = leido;
  for (let intento = 0; intento < 3; intento++) {
    const entrada = parsearEntradaLogistica(actual);
    const tags = entrada.tags.filter((t) => !mismoTagLogistica(t, clave));
    const quitarColor = mismoTagLogistica(entrada.colorTag, clave);
    if (actual === null || (tags.length === entrada.tags.length && !quitarColor)) return null;
    const [r] = await pool.query<ResultSetHeader>(
      `UPDATE candelario_logistica_tags SET tags = ? WHERE event_key = ? AND tags = ?`,
      [JSON.stringify({ tags, colorTag: quitarColor ? null : entrada.colorTag }), key, actual]
    );
    if (r.affectedRows > 0) return { columna: tags.length !== entrada.tags.length, fila: quitarColor };
    const [filas] = await pool.query<FilaEntrada[]>(
      `SELECT event_key, tags FROM candelario_logistica_tags WHERE event_key = ?`,
      [key]
    );
    if (!filas[0]) return null;
    actual = filas[0].tags;
  }
  console.warn(`logistica-tags: no se pudo quitar "${clave}" de ${key}`);
  return null;
}

export async function eliminarTagLogistica(
  pool: Pool,
  id: string,
  usuario: Usuario
): Promise<{ quitadoDe: ConteoUsoTagLogistica }> {
  const tag = await tagPorId(pool, id);
  const conTag = (await leerEntradas(pool)).filter((f) => {
    const entrada = parsearEntradaLogistica(f.tags);
    return entrada.tags.some((t) => mismoTagLogistica(t, tag.clave)) || mismoTagLogistica(entrada.colorTag, tag.clave);
  });

  await registrar(
    pool,
    "eliminar",
    tag.id,
    tag.clave,
    resumen(tag),
    null,
    usuario.email,
    conTag.map((f) => ({ eventKey: f.event_key, tags: f.tags }))
  );

  const quitadoDe: ConteoUsoTagLogistica = { columna: 0, fila: 0 };
  for (const f of conTag) {
    const r = await quitarDeEntrada(pool, f.event_key, tag.clave, f.tags);
    if (r?.columna) quitadoDe.columna++;
    if (r?.fila) quitadoDe.fila++;
  }
  await pool.query(`DELETE FROM candelario_logistica_tags_catalogo WHERE id = ?`, [Number(tag.id)]);
  return { quitadoDe };
}

export async function ordenarTagsLogistica(pool: Pool, ids: unknown, usuario: Usuario): Promise<TagLogistica[]> {
  if (!Array.isArray(ids) || ids.length > 500 || ids.some((x) => typeof x !== "string" && typeof x !== "number")) {
    throw new ErrorTagsLogistica("El orden enviado no es válido");
  }
  const actuales = await leerCatalogoLogistica(pool);
  const existentes = new Set(actuales.map((t) => t.id));
  const pedidos = [...new Set(ids.map(String))].filter((id) => existentes.has(id));
  const final = [...pedidos, ...actuales.map((t) => t.id).filter((id) => !pedidos.includes(id))];
  if (final.length === 0 || final.every((id, i) => actuales[i]?.id === id)) return actuales;

  await pool.query(
    `UPDATE candelario_logistica_tags_catalogo
     SET orden = CASE id ${final.map(() => "WHEN ? THEN ?").join(" ")} ELSE orden END
     WHERE id IN (?)`,
    [...final.flatMap((id, i) => [Number(id), i]), final.map(Number)]
  );
  const claves = new Map(actuales.map((t) => [t.id, t.clave]));
  await registrarSinFallar(
    pool,
    "ordenar",
    null,
    null,
    { orden: actuales.map((t) => t.clave) },
    { orden: final.map((id) => claves.get(id)) },
    usuario.email
  );
  return leerCatalogoLogistica(pool);
}
