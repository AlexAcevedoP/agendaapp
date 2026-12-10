import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { Pool } from "mysql2/promise";
import {
  GRUPO_TAGS,
  TAGS_FIJOS,
  type TagServicio,
  chocaConTagFijo,
  codigoDesdeEtiqueta,
  colorPorDefecto,
  esColorValido,
  normalizarCodigo,
  normalizarEtiqueta,
  tagFijo,
} from "@/lib/tags-servicio";

export class ErrorTags extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function respuestaErrorTags(err: unknown, porDefecto: string) {
  if (err instanceof ErrorTags) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(`tags-servicio: ${porDefecto}:`, err);
  return NextResponse.json({ error: porDefecto }, { status: 500 });
}

interface Usuario {
  email: string;
  nombre: string | null;
}

interface FilaCatalogo {
  id: string;
  c_label: string | null;
  c_value: string | null;
}

const MAX_NOMBRE = 60;

let tablasListas: Promise<void> | null = null;

export function asegurarTablasTags(pool: Pool): Promise<void> {
  if (!tablasListas) {
    tablasListas = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS tags_servicio_colores (
          dropdown_id VARCHAR(255) NOT NULL PRIMARY KEY,
          color CHAR(7) NOT NULL,
          actualizado_por VARCHAR(255) NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS tags_servicio_historial (
          id INT AUTO_INCREMENT PRIMARY KEY,
          accion VARCHAR(20) NOT NULL,
          dropdown_id VARCHAR(255) NULL,
          valor VARCHAR(255) NOT NULL,
          antes TEXT NULL,
          despues TEXT NULL,
          afectados MEDIUMTEXT NULL,
          usuario VARCHAR(255) NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
    })().catch((err) => {
      tablasListas = null;
      throw err;
    });
  }
  return tablasListas;
}

function tokens(raw: unknown): string[] {
  return String(raw ?? "").split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
}

async function leerFilas(pool: Pool): Promise<FilaCatalogo[]> {
  const [filas] = await pool.query(
    `SELECT id, c_label, c_value FROM app_fd_dropdowns WHERE c_grouping = ?`,
    [GRUPO_TAGS]
  );
  return (filas as FilaCatalogo[]).filter((f) => String(f.c_value ?? "").trim());
}

async function leerColores(pool: Pool, id?: string): Promise<Map<string, string>> {
  await asegurarTablasTags(pool);
  const [filas] = id
    ? await pool.query(`SELECT dropdown_id, color FROM tags_servicio_colores WHERE dropdown_id = ?`, [id])
    : await pool.query(`SELECT dropdown_id, color FROM tags_servicio_colores`);
  return new Map((filas as any[]).map((f) => [String(f.dropdown_id), String(f.color)]));
}

function aTag(fila: FilaCatalogo, colores: Map<string, string>): TagServicio {
  const value = String(fila.c_value ?? "");
  const fijo = tagFijo(value);
  const guardado = colores.get(String(fila.id));
  return {
    id: String(fila.id),
    label: String(fila.c_label ?? "").trim() || value,
    value,
    color: fijo ? fijo.color : esColorValido(guardado) ? guardado.toLowerCase() : colorPorDefecto(value),
    editable: !fijo,
  };
}

export async function leerCatalogoTags(pool: Pool): Promise<TagServicio[]> {
  const [filas, colores] = await Promise.all([leerFilas(pool), leerColores(pool)]);
  return filas.map((f) => aTag(f, colores)).sort((a, b) => a.label.localeCompare(b.label, "es"));
}

async function usoPorCodigo(pool: Pool): Promise<Map<string, number>> {
  const [filas] = await pool.query(
    `SELECT c_service_tags FROM app_fd_sol_cot_service WHERE c_service_tags IS NOT NULL AND c_service_tags <> ''`
  );
  const uso = new Map<string, number>();
  for (const f of filas as any[]) {
    for (const c of new Set(tokens(f.c_service_tags).map(normalizarCodigo))) {
      uso.set(c, (uso.get(c) || 0) + 1);
    }
  }
  return uso;
}

export async function contarUsoTags(pool: Pool, tags: TagServicio[]): Promise<Record<string, number>> {
  const uso = await usoPorCodigo(pool);
  return Object.fromEntries(tags.map((t) => [t.value, uso.get(normalizarCodigo(t.value)) || 0]));
}

function limpiarNombre(raw: unknown): string {
  return String(raw ?? "").replace(/\s+/g, " ").trim();
}

function validarNombre(label: string, filas: FilaCatalogo[], idPropio?: string) {
  if (!label) throw new ErrorTags("Escribe el nombre del tag");
  if (label.length > MAX_NOMBRE) throw new ErrorTags(`El nombre puede tener hasta ${MAX_NOMBRE} caracteres`);
  if (/[\u{10000}-\u{10FFFF}]/u.test(label)) throw new ErrorTags("El nombre no puede llevar emojis");
  if (!codigoDesdeEtiqueta(label)) throw new ErrorTags("El nombre necesita al menos una letra o un número");
  const n = normalizarEtiqueta(label);
  const repetido = filas.some((f) => String(f.id) !== idPropio && normalizarEtiqueta(String(f.c_label ?? "")) === n);
  if (repetido || chocaConTagFijo(label)) throw new ErrorTags("Ya existe un tag con ese nombre", 409);
}

function validarColor(color: unknown): string {
  if (!esColorValido(color)) throw new ErrorTags("Elige un color válido");
  return color.toLowerCase();
}

async function filaEditable(pool: Pool, id: string): Promise<FilaCatalogo> {
  const [filas] = await pool.query(
    `SELECT id, c_label, c_value FROM app_fd_dropdowns WHERE id = ? AND c_grouping = ?`,
    [id, GRUPO_TAGS]
  );
  const fila = (filas as FilaCatalogo[])[0];
  if (!fila) throw new ErrorTags("Ese tag ya no existe", 404);
  if (tagFijo(String(fila.c_value ?? ""))) {
    throw new ErrorTags("Los tags originales no se pueden modificar ni eliminar", 403);
  }
  return fila;
}

async function guardarColor(pool: Pool, id: string, color: string, usuario: Usuario) {
  await pool.query(
    `INSERT INTO tags_servicio_colores (dropdown_id, color, actualizado_por) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE color = VALUES(color), actualizado_por = VALUES(actualizado_por)`,
    [id, color, usuario.email]
  );
}

async function registrar(
  pool: Pool,
  accion: "crear" | "editar" | "eliminar",
  id: string,
  valor: string,
  antes: object | null,
  despues: object | null,
  usuario: Usuario,
  afectados?: object
) {
  await pool.query(
    `INSERT INTO tags_servicio_historial (accion, dropdown_id, valor, antes, despues, afectados, usuario)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      accion,
      id,
      valor,
      antes ? JSON.stringify(antes) : null,
      despues ? JSON.stringify(despues) : null,
      afectados ? JSON.stringify(afectados) : null,
      usuario.email,
    ]
  );
}

async function registrarSinFallar(...args: Parameters<typeof registrar>) {
  try {
    await registrar(...args);
  } catch (err) {
    console.error("tags-servicio: no se pudo guardar el historial:", err);
  }
}

export async function crearTag(
  pool: Pool,
  datos: { label: unknown; color: unknown },
  usuario: Usuario
): Promise<TagServicio> {
  await asegurarTablasTags(pool);
  const label = limpiarNombre(datos.label);
  const color = validarColor(datos.color);
  const filas = await leerFilas(pool);
  validarNombre(label, filas);

  const ocupados = new Set([
    ...filas.map((f) => normalizarCodigo(String(f.c_value ?? ""))),
    ...Object.keys(TAGS_FIJOS),
    ...(await usoPorCodigo(pool)).keys(),
  ]);
  const base = codigoDesdeEtiqueta(label);
  let value = base;
  for (let i = 2; ocupados.has(normalizarCodigo(value)); i++) value = `${base}_${i}`;

  const id = randomUUID();
  const nombreUsuario = usuario.nombre || usuario.email;
  await pool.query(
    `INSERT INTO app_fd_dropdowns
       (id, dateCreated, dateModified, createdBy, createdByName, modifiedBy, modifiedByName, c_label, c_value, c_grouping)
     VALUES (?, NOW(), NOW(), ?, ?, ?, ?, ?, ?, ?)`,
    [id, usuario.email, nombreUsuario, usuario.email, nombreUsuario, label, value, GRUPO_TAGS]
  );
  await guardarColor(pool, id, color, usuario);
  await registrarSinFallar(pool, "crear", id, value, null, { label, color }, usuario);
  return { id, label, value, color, editable: true };
}

export async function actualizarTag(
  pool: Pool,
  id: string,
  datos: { label?: unknown; color?: unknown },
  usuario: Usuario
): Promise<TagServicio> {
  const fila = await filaEditable(pool, id);
  const antes = aTag(fila, await leerColores(pool, id));
  const cambios: { label?: string; color?: string } = {};

  if (datos.label !== undefined) {
    const label = limpiarNombre(datos.label);
    if (label !== antes.label) {
      validarNombre(label, await leerFilas(pool), antes.id);
      cambios.label = label;
    }
  }
  if (datos.color !== undefined) {
    const color = validarColor(datos.color);
    if (color !== antes.color) cambios.color = color;
  }
  if (cambios.label === undefined && cambios.color === undefined) return antes;

  if (cambios.label !== undefined) {
    await pool.query(
      `UPDATE app_fd_dropdowns SET c_label = ?, dateModified = NOW(), modifiedBy = ?, modifiedByName = ?
       WHERE id = ? AND c_grouping = ?`,
      [cambios.label, usuario.email, usuario.nombre || usuario.email, id, GRUPO_TAGS]
    );
  }
  if (cambios.color !== undefined) await guardarColor(pool, id, cambios.color, usuario);

  const despues = { ...antes, ...cambios };
  await registrarSinFallar(
    pool,
    "editar",
    id,
    antes.value,
    { label: antes.label, color: antes.color },
    { label: despues.label, color: despues.color },
    usuario
  );
  return despues;
}

async function quitarDeServicio(pool: Pool, servicioId: string, codigo: string, leido: unknown) {
  let actual = String(leido ?? "");
  for (let intento = 0; intento < 2; intento++) {
    const quedan = tokens(actual).filter((t) => normalizarCodigo(t) !== codigo).join(";");
    const [r]: any = await pool.query(
      `UPDATE app_fd_sol_cot_service SET c_service_tags = ? WHERE id = ? AND c_service_tags = ?`,
      [quedan, servicioId, actual]
    );
    if (r.affectedRows > 0) return;
    const [filas]: any = await pool.query(`SELECT c_service_tags FROM app_fd_sol_cot_service WHERE id = ?`, [servicioId]);
    if (!filas.length) return;
    actual = String(filas[0].c_service_tags ?? "");
    if (!tokens(actual).some((t) => normalizarCodigo(t) === codigo)) return;
  }
  console.warn(`tags-servicio: no se pudo quitar ${codigo} del servicio ${servicioId}`);
}

export async function eliminarTag(pool: Pool, id: string, usuario: Usuario): Promise<{ quitadoDe: number }> {
  const fila = await filaEditable(pool, id);
  const tag = aTag(fila, await leerColores(pool, id));
  const codigo = normalizarCodigo(tag.value);

  const patron = `%${tag.value.replace(/[\\%_]/g, "\\$&")}%`;
  const [candidatos] = await pool.query(
    `SELECT id, c_service_tags FROM app_fd_sol_cot_service WHERE c_service_tags LIKE ?`,
    [patron]
  );
  const servicios = (candidatos as any[]).filter((f) => tokens(f.c_service_tags).some((t) => normalizarCodigo(t) === codigo));
  const [contratos] = await pool.query(`SELECT id FROM app_fd_sol_cot WHERE c_contract_service_type = ?`, [tag.value]);

  await registrar(pool, "eliminar", id, tag.value, { label: tag.label, color: tag.color }, null, usuario, {
    servicios: servicios.map((f) => String(f.id)),
    contratos: (contratos as any[]).map((f) => String(f.id)),
  });

  for (const f of servicios) await quitarDeServicio(pool, String(f.id), codigo, f.c_service_tags);
  if ((contratos as any[]).length) {
    await pool.query(`UPDATE app_fd_sol_cot SET c_contract_service_type = NULL WHERE c_contract_service_type = ?`, [tag.value]);
  }
  await pool.query(`DELETE FROM app_fd_dropdowns WHERE id = ? AND c_grouping = ?`, [id, GRUPO_TAGS]);
  await pool.query(`DELETE FROM tags_servicio_colores WHERE dropdown_id = ?`, [id]);
  return { quitadoDe: servicios.length };
}
