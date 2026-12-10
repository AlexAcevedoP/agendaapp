import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  TIPOS_MOVIMIENTO,
  cambiosDeMovimiento,
  claveVariante,
  faltantes,
  type ArticuloInventario,
  type DatosArticulo,
  type DatosMovimiento,
  type MovimientoInventario,
  type TipoMovimiento,
  type VarianteArticulo,
} from "@/lib/dotacion-inventario";
import { ErrorDotacion, asegurarTablasDotacion, enTransaccion, type Autor, type Db } from "@/lib/dotacion-db";

/**
 * Tablas de los artículos de inventario (gorras, chaquetas, carnés…). Se crean
 * solas la primera vez que se usan, igual que las demás de la dotación.
 *
 * - `dotacion_inventario_articulos`: cada artículo con sus variantes y mínimos.
 * - `dotacion_inventario_movimientos`: entradas, salidas y ajustes. La
 *   existencia es la suma de `cantidad` de los que no están anulados.
 */
export const DDL_INVENTARIO_ARTICULOS = `CREATE TABLE IF NOT EXISTS dotacion_inventario_articulos (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL,
  descripcion VARCHAR(300) NOT NULL DEFAULT '',
  variantes LONGTEXT NOT NULL COMMENT 'JSON: [{nombre, minimo}]',
  creado_at DATETIME NOT NULL COMMENT 'UTC',
  creado_por VARCHAR(255) NOT NULL,
  creado_por_nombre VARCHAR(255) NULL,
  actualizado_at DATETIME NULL COMMENT 'UTC',
  actualizado_por VARCHAR(255) NULL,
  archivado_at DATETIME NULL COMMENT 'UTC',
  archivado_por VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_INVENTARIO_MOVIMIENTOS = `CREATE TABLE IF NOT EXISTS dotacion_inventario_movimientos (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  articulo_id INT NOT NULL,
  variante VARCHAR(40) NOT NULL,
  tipo VARCHAR(10) NOT NULL COMMENT 'entrada | salida | ajuste',
  motivo VARCHAR(20) NOT NULL,
  cantidad INT NOT NULL COMMENT 'Cambio en la existencia: + entra, - sale',
  conteo INT NULL COMMENT 'En un ajuste, lo que se contó',
  fecha DATE NOT NULL,
  nota VARCHAR(500) NOT NULL DEFAULT '',
  dotacion_id INT NULL COMMENT 'Prestador al que se entregó o que devolvió',
  creado_at DATETIME NOT NULL COMMENT 'UTC',
  creado_por VARCHAR(255) NOT NULL,
  creado_por_nombre VARCHAR(255) NULL,
  anulado_at DATETIME NULL COMMENT 'UTC',
  anulado_por VARCHAR(255) NULL,
  anulado_por_nombre VARCHAR(255) NULL,
  KEY idx_inv_mov_articulo (articulo_id, anulado_at),
  KEY idx_inv_mov_dotacion (dotacion_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let esquemaListo: Promise<void> | null = null;

/** Crea las tablas si faltan. Va ANTES de cualquier transacción: un DDL la cerraría. */
function asegurarTablasInventario(db: Db): Promise<void> {
  if (!esquemaListo) {
    esquemaListo = (async () => {
      await asegurarTablasDotacion(db);
      await db.query(DDL_INVENTARIO_ARTICULOS);
      await db.query(DDL_INVENTARIO_MOVIMIENTOS);
    })().catch((e) => {
      esquemaListo = null;
      throw e;
    });
  }
  return esquemaListo;
}

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";

function nombreOCorreo(nombre: unknown, correo: unknown): string | null {
  const n = typeof nombre === "string" && nombre.trim() ? nombre.trim() : null;
  if (n) return n;
  const c = typeof correo === "string" ? correo.trim() : "";
  return c ? c.split("@")[0] : null;
}

function leerVariantes(crudo: unknown): VarianteArticulo[] {
  try {
    const lista = JSON.parse(String(crudo ?? "[]"));
    if (!Array.isArray(lista)) return [];
    return lista
      .filter((v) => v && typeof v.nombre === "string")
      .map((v) => ({ nombre: String(v.nombre), minimo: Math.max(0, Number(v.minimo) || 0) }));
  } catch {
    return [];
  }
}

async function existenciasDe(db: Db, articuloId: number): Promise<Record<string, number>> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT variante, SUM(cantidad) AS total
       FROM dotacion_inventario_movimientos
      WHERE articulo_id = ? AND anulado_at IS NULL
      GROUP BY variante`,
    [articuloId]
  );
  return Object.fromEntries(filas.map((f) => [String(f.variante), Number(f.total) || 0]));
}

/** Lee el artículo y bloquea su fila hasta que termine la transacción: dos salidas a la vez no pueden pasarse de la existencia. */
async function articuloBloqueado(db: Db, id: number): Promise<{ nombre: string; variantes: VarianteArticulo[]; archivado: boolean }> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT nombre, variantes, archivado_at FROM dotacion_inventario_articulos WHERE id = ? FOR UPDATE`,
    [id]
  );
  if (filas.length === 0) throw new ErrorDotacion("Ese artículo ya no está. Actualiza la página.", 404);
  return { nombre: String(filas[0].nombre), variantes: leerVariantes(filas[0].variantes), archivado: filas[0].archivado_at != null };
}

// ─── Artículos ───────────────────────────────────────────────────────────────

export async function listarArticulos(db: Db): Promise<ArticuloInventario[]> {
  await asegurarTablasInventario(db);
  const [articulos] = await db.query<RowDataPacket[]>(
    `SELECT id, nombre, descripcion, variantes, archivado_at FROM dotacion_inventario_articulos ORDER BY nombre, id`
  );
  const [sumas] = await db.query<RowDataPacket[]>(
    `SELECT articulo_id, variante, SUM(cantidad) AS total, DATE_FORMAT(MAX(creado_at), ${FORMATO_UTC}) AS ultimo
       FROM dotacion_inventario_movimientos
      WHERE anulado_at IS NULL
      GROUP BY articulo_id, variante`
  );
  const existencias = new Map<number, Record<string, number>>();
  const ultimo = new Map<number, string>();
  for (const s of sumas) {
    const id = Number(s.articulo_id);
    const de = existencias.get(id) ?? {};
    de[String(s.variante)] = Number(s.total) || 0;
    existencias.set(id, de);
    const u = String(s.ultimo ?? "");
    if (u && (!ultimo.has(id) || u > ultimo.get(id)!)) ultimo.set(id, u);
  }
  return articulos.map((a) => ({
    id: Number(a.id),
    nombre: String(a.nombre),
    descripcion: String(a.descripcion ?? ""),
    variantes: leerVariantes(a.variantes),
    archivado: a.archivado_at != null,
    existencias: existencias.get(Number(a.id)) ?? {},
    ultimoMovimiento: ultimo.get(Number(a.id)) ?? null,
  }));
}

async function nombreLibre(db: Db, nombre: string, salvo: number | null): Promise<void> {
  const [filas] = await db.query<RowDataPacket[]>(`SELECT id, nombre FROM dotacion_inventario_articulos`);
  const clave = claveVariante(nombre);
  if (filas.some((f) => Number(f.id) !== salvo && claveVariante(String(f.nombre)) === clave)) {
    throw new ErrorDotacion(`Ya existe un artículo llamado «${nombre}».`, 409);
  }
}

export async function crearArticulo(db: Db, datos: DatosArticulo, autor: Autor): Promise<number> {
  await asegurarTablasInventario(db);
  await nombreLibre(db, datos.nombre, null);
  const [r] = await db.query<ResultSetHeader>(
    `INSERT INTO dotacion_inventario_articulos (nombre, descripcion, variantes, creado_at, creado_por, creado_por_nombre)
     VALUES (?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
    [datos.nombre, datos.descripcion, JSON.stringify(datos.variantes), autor.email, autor.nombre]
  );
  return r.insertId;
}

/**
 * Cambia nombre, descripción, variantes y mínimos. Una variante solo se puede
 * quitar si no le queda existencia (si no, esas unidades desaparecerían).
 */
export async function actualizarArticulo(pool: Pool, id: number, datos: DatosArticulo, autor: Autor): Promise<void> {
  await asegurarTablasInventario(pool);
  await enTransaccion(pool, async (conn) => {
    const actual = await articuloBloqueado(conn, id);
    await nombreLibre(conn, datos.nombre, id);
    const existencias = await existenciasDe(conn, id);
    const quedan = new Set(datos.variantes.map((v) => v.nombre));
    const conExistencia = actual.variantes.filter((v) => !quedan.has(v.nombre) && (existencias[v.nombre] ?? 0) !== 0);
    if (conExistencia.length > 0) {
      throw new ErrorDotacion(
        `No se puede quitar ${conExistencia.map((v) => `«${v.nombre}» (hay ${existencias[v.nombre]})`).join(", ")}: ` +
          "primero registra la salida o un ajuste a cero.",
        409
      );
    }
    await conn.query(
      `UPDATE dotacion_inventario_articulos
          SET nombre = ?, descripcion = ?, variantes = ?, actualizado_at = UTC_TIMESTAMP(), actualizado_por = ?
        WHERE id = ?`,
      [datos.nombre, datos.descripcion, JSON.stringify(datos.variantes), autor.email, id]
    );
  });
}

/** Archivar lo saca de las pestañas sin borrar su historia; se puede restaurar. */
export async function archivarArticulo(db: Db, id: number, archivar: boolean, autor: Autor): Promise<void> {
  await asegurarTablasInventario(db);
  const [r] = await db.query<ResultSetHeader>(
    archivar
      ? `UPDATE dotacion_inventario_articulos SET archivado_at = UTC_TIMESTAMP(), archivado_por = ? WHERE id = ? AND archivado_at IS NULL`
      : `UPDATE dotacion_inventario_articulos SET archivado_at = NULL, archivado_por = ? WHERE id = ? AND archivado_at IS NOT NULL`,
    [autor.email, id]
  );
  if (r.affectedRows === 0) throw new ErrorDotacion("Ese artículo cambió. Actualiza la página.", 409);
}

// ─── Movimientos ─────────────────────────────────────────────────────────────

export async function listarMovimientos(db: Db, articuloId: number): Promise<MovimientoInventario[]> {
  await asegurarTablasInventario(db);
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT m.id, m.articulo_id, m.variante, m.tipo, m.motivo, m.cantidad, m.conteo,
            DATE_FORMAT(m.fecha, '%Y-%m-%d') AS fecha, m.nota, m.dotacion_id, p.nombre AS persona,
            DATE_FORMAT(m.creado_at, ${FORMATO_UTC}) AS creado_at, m.creado_por, m.creado_por_nombre,
            m.anulado_at, m.anulado_por, m.anulado_por_nombre
       FROM dotacion_inventario_movimientos m
       LEFT JOIN dotacion_prestadores p ON p.id = m.dotacion_id
      WHERE m.articulo_id = ?
      ORDER BY m.fecha DESC, m.id DESC
      LIMIT 1000`,
    [articuloId]
  );
  return filas.map((f) => ({
    id: Number(f.id),
    articuloId: Number(f.articulo_id),
    variante: String(f.variante),
    tipo: (TIPOS_MOVIMIENTO.find((t) => t === f.tipo) ?? "ajuste") as TipoMovimiento,
    motivo: String(f.motivo),
    cantidad: Number(f.cantidad) || 0,
    conteo: f.conteo == null ? null : Number(f.conteo),
    fecha: String(f.fecha),
    nota: String(f.nota ?? ""),
    dotacionId: f.dotacion_id == null ? null : Number(f.dotacion_id),
    personaNombre: f.persona ? String(f.persona) : null,
    creadoAt: String(f.creado_at),
    creadoPorNombre: nombreOCorreo(f.creado_por_nombre, f.creado_por),
    anulado: f.anulado_at != null,
    anuladoPorNombre: f.anulado_at != null ? nombreOCorreo(f.anulado_por_nombre, f.anulado_por) : null,
  }));
}

/** Variantes del artículo, para validar lo que llega antes de abrir la transacción. */
export async function variantesDeArticulo(db: Db, id: number): Promise<VarianteArticulo[] | null> {
  await asegurarTablasInventario(db);
  const [filas] = await db.query<RowDataPacket[]>(`SELECT variantes FROM dotacion_inventario_articulos WHERE id = ?`, [id]);
  return filas.length === 0 ? null : leerVariantes(filas[0].variantes);
}

/** Registra una entrada, salida o ajuste (una fila por variante que cambia). Devuelve cuántas filas quedaron. */
export async function registrarMovimiento(pool: Pool, articuloId: number, datos: DatosMovimiento, autor: Autor): Promise<number> {
  await asegurarTablasInventario(pool);
  return enTransaccion(pool, async (conn) => {
    const articulo = await articuloBloqueado(conn, articuloId);
    if (articulo.archivado) throw new ErrorDotacion("Ese artículo está archivado. Restáuralo para moverlo.", 409);
    if (datos.dotacionId) {
      const [p] = await conn.query<RowDataPacket[]>(`SELECT id FROM dotacion_prestadores WHERE id = ?`, [datos.dotacionId]);
      if (p.length === 0) throw new ErrorDotacion("Ese prestador ya no está en la dotación.", 404);
    }
    const existencias = await existenciasDe(conn, articuloId);
    const cambios = cambiosDeMovimiento(datos, existencias);
    if (cambios.length === 0) {
      throw new ErrorDotacion(
        datos.tipo === "ajuste" ? "Lo que contaste es igual a lo que ya había: no hay nada que ajustar." : "Escribe al menos una cantidad.",
        400
      );
    }
    const sinAlcance = faltantes(cambios, existencias);
    if (sinAlcance.length > 0) {
      throw new ErrorDotacion(
        `No alcanza: ${sinAlcance.map((f) => `de «${f.variante}» hay ${f.hay} y quieres sacar ${f.pide}`).join("; ")}. ` +
          "Si en bodega hay más, primero haz un ajuste por conteo.",
        409
      );
    }
    for (const c of cambios) {
      await conn.query(
        `INSERT INTO dotacion_inventario_movimientos
           (articulo_id, variante, tipo, motivo, cantidad, conteo, fecha, nota, dotacion_id, creado_at, creado_por, creado_por_nombre)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
        [articuloId, c.variante, datos.tipo, datos.motivo, c.cantidad, c.conteo, datos.fecha, datos.nota,
          datos.dotacionId, autor.email, autor.nombre]
      );
    }
    return cambios.length;
  });
}

/** Anula un movimiento. No se deja si eso deja la variante en negativo (por ejemplo, anular una entrada ya entregada). */
export async function anularMovimiento(pool: Pool, articuloId: number, movimientoId: number, autor: Autor): Promise<void> {
  await asegurarTablasInventario(pool);
  await enTransaccion(pool, async (conn) => {
    await articuloBloqueado(conn, articuloId);
    const [filas] = await conn.query<RowDataPacket[]>(
      `SELECT variante, cantidad FROM dotacion_inventario_movimientos WHERE id = ? AND articulo_id = ? AND anulado_at IS NULL`,
      [movimientoId, articuloId]
    );
    if (filas.length === 0) throw new ErrorDotacion("Ese movimiento ya no está o ya se anuló. Actualiza la página.", 404);
    const variante = String(filas[0].variante);
    const cantidad = Number(filas[0].cantidad) || 0;
    const hay = (await existenciasDe(conn, articuloId))[variante] ?? 0;
    if (hay - cantidad < 0) {
      throw new ErrorDotacion(
        `Si se anula, «${variante}» quedaría en ${hay - cantidad}: esas unidades ya salieron. Anula primero las salidas o haz un ajuste.`,
        409
      );
    }
    await conn.query(
      `UPDATE dotacion_inventario_movimientos
          SET anulado_at = UTC_TIMESTAMP(), anulado_por = ?, anulado_por_nombre = ?
        WHERE id = ?`,
      [autor.email, autor.nombre, movimientoId]
    );
  });
}

