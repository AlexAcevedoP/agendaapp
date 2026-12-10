import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { Autor, Db } from "@/lib/dotacion-db";
import { nombreDeContacto } from "@/lib/dotacion";
import { NIVELES_INICIALES, SERVICIOS_AUTOMATICOS_DESDE, progresoRango, type NivelRango } from "@/lib/rangos";

/**
 * `dotacion_rangos`: los niveles configurados, en orden. Vacía = los niveles
 * iniciales (`NIVELES_INICIALES`). Prestadores la lee con el MISMO DDL
 * (`backend/src/pp-rango/utils/rango-db.ts`). Se crea sola al primer uso.
 */
export const DDL_DOTACION_RANGOS = `CREATE TABLE IF NOT EXISTS dotacion_rangos (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  orden INT NOT NULL,
  nombre VARCHAR(40) NOT NULL,
  desde INT UNSIGNED NOT NULL,
  color CHAR(7) NOT NULL,
  actualizado_at DATETIME NOT NULL COMMENT 'UTC',
  actualizado_por VARCHAR(255) NOT NULL,
  actualizado_por_nombre VARCHAR(255) NULL,
  KEY idx_rangos_orden (orden)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let tablaLista: Promise<void> | null = null;

/** Hay que llamarla ANTES de abrir una transacción: un DDL la cerraría sin avisar. */
export function asegurarTablaRangos(db: Db): Promise<void> {
  if (!tablaLista) {
    tablaLista = db
      .query(DDL_DOTACION_RANGOS)
      .then(() => undefined)
      .catch((e) => {
        tablaLista = null;
        throw e;
      });
  }
  return tablaLista;
}

export interface NivelesGuardados {
  niveles: NivelRango[];
  /** `null` mientras se usen los iniciales. */
  actualizado: { at: string; por: string } | null;
}

export async function leerNiveles(db: Db): Promise<NivelesGuardados> {
  await asegurarTablaRangos(db);
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT nombre, desde, color, DATE_FORMAT(actualizado_at, '%Y-%m-%dT%H:%i:%sZ') AS at,
            COALESCE(actualizado_por_nombre, actualizado_por) AS por
       FROM dotacion_rangos ORDER BY orden ASC, id ASC`
  );
  if (filas.length === 0) return { niveles: NIVELES_INICIALES, actualizado: null };
  return {
    niveles: filas.map((f) => ({ nombre: String(f.nombre), desde: Number(f.desde), color: String(f.color) })),
    actualizado: { at: String(filas[0].at), por: String(filas[0].por) },
  };
}

/** Reemplaza todos los niveles. Va dentro de una transacción (`enTransaccion`), con la lista ya validada. */
export async function guardarNiveles(db: Db, niveles: NivelRango[], autor: Autor): Promise<void> {
  await db.query(`DELETE FROM dotacion_rangos`);
  for (const [i, n] of niveles.entries()) {
    await db.query(
      `INSERT INTO dotacion_rangos (orden, nombre, desde, color, actualizado_at, actualizado_por, actualizado_por_nombre)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
      [i, n.nombre, n.desde, n.color, autor.email, autor.nombre]
    );
  }
}

/**
 * Cuántos servicios contó el sistema por cada prestador (llave: su id de
 * Alegra): las COT distintas de sus cuentas de cobro APROBADAS creadas desde
 * `SERVICIOS_AUTOMATICOS_DESDE`. Si una cuenta se desaprueba, sus servicios
 * dejan de contar solos; una COT repetida (extras, transporte) cuenta una vez.
 * Va por la cuenta (`c_fk` → encabezado) y no por la fila de servicio: el
 * dueño es el de la cuenta, y las filas sin encabezado no cuentan.
 */
export async function serviciosAutomaticos(db: Db, idsAlegra?: string[]): Promise<Map<string, number>> {
  const ids = idsAlegra ? [...new Set(idsAlegra.filter(Boolean))] : null;
  if (ids && ids.length === 0) return new Map();
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT TRIM(h.c_id_alegra) AS id_alegra, COUNT(DISTINCT TRIM(s.c_cot_number)) AS n
       FROM app_fd_cuenta_cobro h
       JOIN app_fd_con_cuentas_cobro s ON s.c_fk = h.id
      WHERE h.dateCreated >= ?
        AND COALESCE(TRIM(LOWER(h.c_cc_status)) IN ('1','true','si','sí','aprobado'), FALSE)
        AND TRIM(COALESCE(s.c_cot_number, '')) <> ''
        ${ids ? "AND TRIM(h.c_id_alegra) IN (?)" : ""}
      GROUP BY TRIM(h.c_id_alegra)`,
    ids ? [SERVICIOS_AUTOMATICOS_DESDE, ids] : [SERVICIOS_AUTOMATICOS_DESDE]
  );
  return new Map(filas.map((f) => [String(f.id_alegra), Number(f.n) || 0]));
}

/**
 * Los servicios contados solos, guardados para TODOS los prestadores (tengan o
 * no dotación), por su id de Alegra, y el historial de cada cambio con el nivel
 * en que quedó. appAgenda y Prestadores las mantienen al día con la MISMA
 * regla (`sincronizarServicios` aquí y en
 * `Prestadores/backend/src/pp-rango/utils/rango-db.ts`) y el mismo DDL.
 */
export const DDL_PRESTADORES_SERVICIOS = `CREATE TABLE IF NOT EXISTS prestadores_servicios (
  id_alegra VARCHAR(32) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  servicios_auto INT UNSIGNED NOT NULL,
  actualizado_at DATETIME NOT NULL COMMENT 'UTC',
  PRIMARY KEY (id_alegra)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_PRESTADORES_SERVICIOS_HISTORIAL = `CREATE TABLE IF NOT EXISTS prestadores_servicios_historial (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  id_alegra VARCHAR(32) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  antes INT UNSIGNED NOT NULL,
  ahora INT UNSIGNED NOT NULL,
  total INT UNSIGNED NOT NULL COMMENT 'Base de la dotación + ahora',
  nivel_antes VARCHAR(40) NOT NULL,
  nivel_ahora VARCHAR(40) NOT NULL,
  origen VARCHAR(20) NOT NULL COMMENT 'appagenda | prestadores',
  hecho_at DATETIME NOT NULL COMMENT 'UTC',
  KEY idx_historial_prestador (id_alegra, hecho_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let tablasServicios: Promise<void> | null = null;

/** Hay que llamarla ANTES de abrir una transacción: un DDL la cerraría sin avisar. */
export function asegurarTablasServicios(db: Db): Promise<void> {
  if (!tablasServicios) {
    tablasServicios = (async () => {
      await db.query(DDL_PRESTADORES_SERVICIOS);
      await db.query(DDL_PRESTADORES_SERVICIOS_HISTORIAL);
    })().catch((e) => {
      tablasServicios = null;
      throw e;
    });
  }
  return tablasServicios;
}

/** La base escrita a mano en la dotación de cada prestador (0 si no tiene dotación). */
async function basesDeDotacion(db: Db, ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT TRIM(c.c_id_alegra) AS id_alegra, p.servicios
       FROM dotacion_prestadores p
       JOIN app_fd_alegra_contacts c ON c.id = p.contact_id
      WHERE TRIM(c.c_id_alegra) IN (?)`,
    [ids]
  );
  return new Map(filas.map((f) => [String(f.id_alegra), Number(f.servicios) || 0]));
}

/**
 * Pone `prestadores_servicios` igual a lo que cuentan hoy las cuentas de cobro
 * (`serviciosAutomaticos`) y anota cada cambio en el historial. Sin `idsAlegra`
 * revisa a todos: así se corrige lo que se aprobó o desaprobó por fuera de
 * appAgenda (Joget, Fopagos). Devuelve el valor guardado de cada prestador
 * revisado que tenga alguno.
 *
 * - Cada fila cambia solo si sigue valiendo lo que se leyó: si dos
 *   sincronizaciones corren a la vez (aquí o en Prestadores), el cambio queda
 *   una sola vez en el historial.
 * - La primera vez que aparece un prestador no se anota: así el arranque no
 *   llena el historial con cientos de «0 → n».
 */
export async function sincronizarServicios(db: Db, idsAlegra?: string[]): Promise<Map<string, number>> {
  await asegurarTablasServicios(db);
  const ids = idsAlegra ? [...new Set(idsAlegra.map((x) => x.trim()).filter(Boolean))] : null;
  if (ids && ids.length === 0) return new Map();
  const [conteo, [filas]] = await Promise.all([
    serviciosAutomaticos(db, ids ?? undefined),
    db.query<RowDataPacket[]>(
      `SELECT id_alegra, servicios_auto FROM prestadores_servicios${ids ? " WHERE id_alegra IN (?)" : ""}`,
      ids ? [ids] : []
    ),
  ]);
  const guardado = new Map(filas.map((f) => [String(f.id_alegra), Number(f.servicios_auto)]));
  const resultado = new Map(guardado);
  const cambios: { id: string; antes: number; ahora: number }[] = [];

  for (const id of new Set([...conteo.keys(), ...guardado.keys()])) {
    const ahora = conteo.get(id) ?? 0;
    const antes = guardado.get(id);
    if (antes === ahora) continue;
    if (antes === undefined) {
      await db.query(
        `INSERT IGNORE INTO prestadores_servicios (id_alegra, servicios_auto, actualizado_at) VALUES (?, ?, UTC_TIMESTAMP())`,
        [id, ahora]
      );
      resultado.set(id, ahora);
      continue;
    }
    const [res] = await db.query<ResultSetHeader>(
      `UPDATE prestadores_servicios SET servicios_auto = ?, actualizado_at = UTC_TIMESTAMP()
        WHERE id_alegra = ? AND servicios_auto = ?`,
      [ahora, id, antes]
    );
    resultado.set(id, ahora);
    if (res.affectedRows === 1) cambios.push({ id, antes, ahora });
  }

  if (cambios.length > 0) {
    const [{ niveles }, bases] = await Promise.all([leerNiveles(db), basesDeDotacion(db, cambios.map((c) => c.id))]);
    for (const c of cambios) {
      const base = bases.get(c.id) ?? 0;
      await db.query(
        `INSERT INTO prestadores_servicios_historial
           (id_alegra, antes, ahora, total, nivel_antes, nivel_ahora, origen, hecho_at)
         VALUES (?, ?, ?, ?, ?, ?, 'appagenda', UTC_TIMESTAMP())`,
        [
          c.id, c.antes, c.ahora, base + c.ahora,
          progresoRango(niveles, base + c.antes).nivel.nombre,
          progresoRango(niveles, base + c.ahora).nivel.nombre,
        ]
      );
    }
  }
  return resultado;
}

/**
 * Lo que se va a mostrar: sincroniza y devuelve lo guardado. Si la
 * sincronización falla, devuelve lo último guardado (y lo registra): no vale la
 * pena dejar sin datos la pantalla.
 */
export async function serviciosParaMostrar(db: Db, idsAlegra?: string[]): Promise<Map<string, number>> {
  try {
    return await sincronizarServicios(db, idsAlegra);
  } catch (error) {
    console.error("Sincronizar servicios automáticos:", error);
    try {
      const ids = idsAlegra?.filter(Boolean);
      if (ids && ids.length === 0) return new Map();
      const [filas] = await db.query<RowDataPacket[]>(
        `SELECT id_alegra, servicios_auto FROM prestadores_servicios${ids ? " WHERE id_alegra IN (?)" : ""}`,
        ids ? [ids] : []
      );
      return new Map(filas.map((f) => [String(f.id_alegra), Number(f.servicios_auto)]));
    } catch {
      return new Map();
    }
  }
}

/** Sincroniza a un solo prestador; para los que lo llaman al guardar una cuenta. */
export async function sincronizarServiciosDe(db: Db, idAlegra: string): Promise<void> {
  await sincronizarServicios(db, [idAlegra]);
}

/** Un prestador con sus servicios, para la lista por niveles de Contactos Prestadores › Rangos. */
export interface PrestadorConServicios {
  contactId: string;
  nombre: string;
  documento: string | null;
  /** Escrita a mano en su dotación; 0 si no tiene. */
  base: number;
  /** Contados solos de sus cuentas de cobro aprobadas. */
  automaticos: number;
  conDotacion: boolean;
}

/**
 * Todos los prestadores con su total de servicios. Prestador = contacto
 * marcado como prestador de servicios, o con dotación activa.
 */
export async function prestadoresConServicios(db: Db): Promise<PrestadorConServicios[]> {
  const [auto, [filas]] = await Promise.all([
    serviciosParaMostrar(db),
    db.query<RowDataPacket[]>(
      `SELECT c.id, c.c_name, c.c_apellidos, c.c_full_name, c.c_nit, TRIM(c.c_id_alegra) AS id_alegra,
              p.id AS dotacion_id, COALESCE(p.servicios, 0) AS base
         FROM app_fd_alegra_contacts c
         LEFT JOIN dotacion_prestadores p ON p.contact_id = c.id
        WHERE c.is_deleted = 0
          AND (LOWER(TRIM(c.c_prestador_servicios)) IN ('si', 'sí', '1', 'true') OR (p.id IS NOT NULL AND p.activo = 1))`
    ),
  ]);
  const texto = (v: unknown) => String(v ?? "").trim();
  return filas.map((f) => ({
    contactId: String(f.id),
    nombre: nombreDeContacto({ nombres: texto(f.c_name), apellidos: texto(f.c_apellidos), nombreCompleto: texto(f.c_full_name) }) || "(sin nombre)",
    documento: texto(f.c_nit) || null,
    base: Number(f.base) || 0,
    automaticos: f.id_alegra ? (auto.get(String(f.id_alegra)) ?? 0) : 0,
    conDotacion: f.dotacion_id != null,
  }));
}
