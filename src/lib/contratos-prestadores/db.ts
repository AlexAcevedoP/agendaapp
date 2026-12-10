import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { anioColombia } from "../hora-colombia";
import { MODELO_CONTRATO } from "./modelo";
import { PRIMER_ANIO_CONTRATO, type BloqueContrato, type CampoContrato, type PlantillaContrato, type PlantillaContratoEntrada } from "./tipos";

type Db = Pick<Pool, "query">;

const TABLA = "contratos_prestadores_plantillas";

// Prestadores lee esta tabla (pp-contratos): el habilitado (activo) del año en curso es el que firman.
const DDL = `CREATE TABLE IF NOT EXISTS ${TABLA} (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(160) NOT NULL,
  -- Año en que lo firman los prestadores. Solo uno activo por año (lo cuida la API).
  anio SMALLINT UNSIGNED NOT NULL,
  descripcion VARCHAR(500) NULL,
  -- JSON { bloques, campos }: el documento y los datos que llena el prestador (ya validado).
  contenido MEDIUMTEXT NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  created_by VARCHAR(255) NULL,
  updated_by VARCHAR(255) NULL,
  INDEX idx_contratos_anio (anio, activo)
) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`;

let tablaLista: Promise<void> | null = null;

/** El año con que nace un contrato: el en curso, pero nunca antes de que empiece la regla. */
const primerAnio = () => Math.max(anioColombia(), PRIMER_ANIO_CONTRATO);

const contenido = (p: Pick<PlantillaContratoEntrada, "bloques" | "campos">) => JSON.stringify({ bloques: p.bloques, campos: p.campos });

/** Crea la tabla la primera vez y solo entonces le pone el contrato del PDF (sin habilitar). */
export function asegurarTablaContratos(db: Db): Promise<void> {
  tablaLista ??= (async () => {
    const [existe] = await db.query<RowDataPacket[]>(`SHOW TABLES LIKE '${TABLA}'`);
    await db.query(DDL);
    if (existe.length > 0) {
      // La primera versión no tenía año: lo que haya quedado se toma como del primer año de la regla.
      const [columna] = await db.query<RowDataPacket[]>(`SHOW COLUMNS FROM ${TABLA} LIKE 'anio'`);
      if (columna.length === 0) {
        await db.query(`ALTER TABLE ${TABLA} ADD COLUMN anio SMALLINT UNSIGNED NOT NULL DEFAULT ${primerAnio()} AFTER nombre`);
      }
      return;
    }
    // Con id fijo, dos pedidos a la vez no lo duplican.
    await db.query(
      `INSERT IGNORE INTO ${TABLA} (id, nombre, anio, descripcion, contenido, activo, created_at, updated_at, created_by, updated_by)
       VALUES (1, ?, ?, ?, ?, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP(), 'sistema', 'sistema')`,
      [MODELO_CONTRATO.nombre, primerAnio(), MODELO_CONTRATO.descripcion, contenido(MODELO_CONTRATO)]
    );
  })().catch((e) => {
    tablaLista = null;
    throw e;
  });
  return tablaLista;
}

function aPlantilla(f: RowDataPacket): PlantillaContrato {
  let c: { bloques?: unknown; campos?: unknown } = {};
  try {
    c = JSON.parse(String(f.contenido));
  } catch {
    c = {};
  }
  return {
    id: Number(f.id),
    nombre: String(f.nombre),
    anio: Number(f.anio),
    descripcion: f.descripcion ?? null,
    activo: Boolean(f.activo),
    bloques: Array.isArray(c.bloques) ? (c.bloques as BloqueContrato[]) : [],
    campos: Array.isArray(c.campos) ? (c.campos as CampoContrato[]) : [],
    updatedAt: f.updated_at ?? null,
    updatedBy: f.updated_by ?? null,
  };
}

export async function listarPlantillas(db: Db, soloId?: number): Promise<PlantillaContrato[]> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT id, nombre, anio, descripcion, contenido, activo, updated_by,
            DATE_FORMAT(updated_at, '%Y-%m-%dT%H:%i:%sZ') AS updated_at
       FROM ${TABLA} ${soloId ? "WHERE id = ?" : ""} ORDER BY anio DESC, id DESC`,
    soloId ? [soloId] : []
  );
  return filas.map(aPlantilla);
}

export async function contarPlantillas(db: Db): Promise<number> {
  const [filas] = await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM ${TABLA}`);
  return Number(filas[0]?.n ?? 0);
}

/** El nombre del otro contrato habilitado para ese año, si lo hay. */
export async function otroHabilitado(db: Db, anio: number, excepto: number | null): Promise<string | null> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT nombre FROM ${TABLA} WHERE anio = ? AND activo = 1 AND id <> ? LIMIT 1`,
    [anio, excepto ?? 0]
  );
  return filas.length ? String(filas[0].nombre) : null;
}

/** Crea (id null) o reemplaza. Devuelve el id, o null si no existe. La plantilla llega validada. */
export async function guardarPlantilla(db: Db, p: PlantillaContratoEntrada, actor: string, id: number | null): Promise<number | null> {
  if (id === null) {
    const [r] = await db.query<ResultSetHeader>(
      `INSERT INTO ${TABLA} (nombre, anio, descripcion, contenido, activo, created_at, updated_at, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(), ?, ?)`,
      [p.nombre, p.anio, p.descripcion, contenido(p), p.activo ? 1 : 0, actor, actor]
    );
    return r.insertId;
  }
  const [r] = await db.query<ResultSetHeader>(
    `UPDATE ${TABLA} SET nombre = ?, anio = ?, descripcion = ?, contenido = ?, activo = ?, updated_at = UTC_TIMESTAMP(), updated_by = ?
     WHERE id = ?`,
    [p.nombre, p.anio, p.descripcion, contenido(p), p.activo ? 1 : 0, actor, id]
  );
  return r.affectedRows > 0 ? id : null;
}

export async function eliminarPlantilla(db: Db, id: number): Promise<boolean> {
  const [r] = await db.query<ResultSetHeader>(`DELETE FROM ${TABLA} WHERE id = ?`, [id]);
  return r.affectedRows > 0;
}
