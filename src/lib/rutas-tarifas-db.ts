import { buscarConductor, ConflictoRuta } from "@/lib/rutas";
import { RutaNoEncontrada, SolicitudInvalida } from "@/lib/rutas-fases";
import type { AjusteValor, CorreccionHoras, SinSugerencia, TarifaAplicable, TarifaConductor } from "@/lib/rutas-tarifas";

/**
 * Tablas del cobro por hora. Prestadores corre el mismo DDL
 * (`backend/src/pp-payroll-conductores/pp-cobro-por-hora.repository.ts`): la
 * crea la primera de las dos apps que la necesite. Si cambia aquí, tiene que
 * cambiar allá.
 *
 * - `rutas_tarifas_conductor`: el valor hora de cada conductor desde una fecha.
 *   Nunca se borra ni se edita una fila: cambiar el valor de un día anula la
 *   anterior (`reemplazada`) y eliminarla la anula (`eliminada`), así queda el
 *   historial de quién puso qué.
 * - `rutas_cobros_lineas`: lo que el conductor vio y escogió en cada ruta al
 *   guardar su cuenta (minutos, valor hora, sugerido, lo que cobra y por qué).
 *   La escribe prestadores al guardar la cuenta (`guardada_at`); logística solo
 *   marca `pedir_sugerido_at` al devolverla.
 */
export const DDL_TARIFAS = `CREATE TABLE IF NOT EXISTS rutas_tarifas_conductor (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  conductor_contact_id VARCHAR(255) NOT NULL,
  valor_hora INT UNSIGNED NOT NULL,
  vigente_desde DATE NOT NULL,
  nota VARCHAR(255) NULL,
  creada_at DATETIME NOT NULL COMMENT 'UTC',
  creada_por VARCHAR(255) NOT NULL,
  creada_por_nombre VARCHAR(255) NULL,
  anulada_at DATETIME NULL COMMENT 'UTC',
  anulada_por VARCHAR(255) NULL,
  anulada_por_nombre VARCHAR(255) NULL,
  anulada_motivo VARCHAR(20) NULL,
  KEY idx_tarifas_conductor (conductor_contact_id, anulada_at, vigente_desde)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_LINEAS = `CREATE TABLE IF NOT EXISTS rutas_cobros_lineas (
  cuenta_id VARCHAR(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  ruta_id INT NOT NULL,
  minutos INT UNSIGNED NULL,
  valor_hora INT UNSIGNED NULL,
  tarifa_id INT NULL,
  valor_sugerido INT UNSIGNED NULL,
  sin_sugerencia VARCHAR(20) NULL,
  valor_cobrado INT UNSIGNED NOT NULL,
  motivo VARCHAR(500) NULL,
  guardada_at DATETIME NULL COMMENT 'UTC',
  pedir_sugerido_at DATETIME NULL COMMENT 'UTC',
  pedir_sugerido_por VARCHAR(255) NULL,
  PRIMARY KEY (cuenta_id, ruta_id),
  KEY idx_lineas_ruta (ruta_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

/**
 * Cada vez que logística corrige la hora de inicio o la de llegada a la
 * oficina: antes y después (`NULL` en la que no cambió) y la explicación, que es
 * opcional. Prestadores la lee para mostrarle al conductor que su ruta se
 * corrigió. La bitácora de la ruta lleva lo mismo en texto.
 */
export const DDL_CORRECCIONES = `CREATE TABLE IF NOT EXISTS rutas_correcciones_horas (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ruta_id INT NOT NULL,
  inicio_antes DATETIME NULL COMMENT 'UTC',
  inicio_despues DATETIME NULL COMMENT 'UTC',
  llegada_antes DATETIME NULL COMMENT 'UTC',
  llegada_despues DATETIME NULL COMMENT 'UTC',
  explicacion VARCHAR(500) NULL,
  corregida_at DATETIME NOT NULL COMMENT 'UTC',
  corregida_por VARCHAR(255) NOT NULL,
  corregida_por_nombre VARCHAR(255) NULL,
  KEY idx_correcciones_ruta (ruta_id, corregida_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

/**
 * Cada vez que logística le cambia el valor a una ruta en una cuenta de cobro
 * (en la revisión, sin devolverla): antes, después, la explicación (opcional)
 * y quién. Prestadores la lee para avisarle al conductor.
 */
export const DDL_AJUSTES = `CREATE TABLE IF NOT EXISTS rutas_cobros_ajustes (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  cuenta_id VARCHAR(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  ruta_id INT NOT NULL,
  valor_antes INT UNSIGNED NOT NULL,
  valor_despues INT UNSIGNED NOT NULL,
  explicacion VARCHAR(500) NULL,
  ajustado_at DATETIME NOT NULL COMMENT 'UTC',
  ajustado_por VARCHAR(255) NOT NULL,
  ajustado_por_nombre VARCHAR(255) NULL,
  KEY idx_ajustes_cuenta (cuenta_id, ruta_id, ajustado_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let esquemaListo: Promise<void> | null = null;

/**
 * Crea las tres tablas si faltan. Llamarla siempre ANTES de abrir una
 * transacción: un DDL la cerraría sin avisar.
 */
export function asegurarTablasCobroPorHora(conn: { query: (sql: string) => Promise<unknown> }): Promise<void> {
  if (!esquemaListo) {
    esquemaListo = (async () => {
      await conn.query(DDL_TARIFAS);
      await conn.query(DDL_LINEAS);
      await conn.query(DDL_CORRECCIONES);
      await conn.query(DDL_AJUSTES);
    })().catch((e) => {
      esquemaListo = null;
      throw e;
    });
  }
  return esquemaListo;
}

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";

const SELECT_TARIFA = `id, conductor_contact_id, valor_hora,
  DATE_FORMAT(vigente_desde, '%Y-%m-%d') AS vigente_desde, nota,
  DATE_FORMAT(creada_at, ${FORMATO_UTC}) AS creada_at, creada_por_nombre, creada_por,
  DATE_FORMAT(anulada_at, ${FORMATO_UTC}) AS anulada_at, anulada_por_nombre, anulada_por, anulada_motivo`;

function nombreOCorreo(nombre: unknown, correo: unknown): string | null {
  const n = typeof nombre === "string" && nombre.trim() ? nombre.trim() : null;
  if (n) return n;
  const c = typeof correo === "string" ? correo.trim() : "";
  return c ? c.split("@")[0] : null;
}

function mapTarifa(r: any): TarifaConductor {
  return {
    id: Number(r.id),
    conductor_contact_id: String(r.conductor_contact_id),
    valor_hora: Number(r.valor_hora),
    vigente_desde: String(r.vigente_desde),
    nota: r.nota ?? null,
    creada_at: String(r.creada_at),
    creada_por_nombre: nombreOCorreo(r.creada_por_nombre, r.creada_por),
    anulada_at: r.anulada_at ?? null,
    anulada_por_nombre: r.anulada_at ? nombreOCorreo(r.anulada_por_nombre, r.anulada_por) : null,
    anulada_motivo: r.anulada_motivo === "reemplazada" || r.anulada_motivo === "eliminada" ? r.anulada_motivo : null,
  };
}

/** Todas, también las anuladas: son el historial. Las más nuevas primero. */
export async function listarTarifas(conn: any): Promise<TarifaConductor[]> {
  await asegurarTablasCobroPorHora(conn);
  const [filas] = await conn.query(
    `SELECT ${SELECT_TARIFA} FROM rutas_tarifas_conductor
     ORDER BY conductor_contact_id, vigente_desde DESC, id DESC
     LIMIT 5000`
  );
  return (filas as any[]).map(mapTarifa);
}

/** Las vigentes (sin anular) de cada conductor dado. */
export async function tarifasVigentes(conn: any, contactIds: string[]): Promise<Map<string, TarifaAplicable[]>> {
  const mapa = new Map<string, TarifaAplicable[]>();
  const ids = [...new Set(contactIds.filter(Boolean))];
  if (ids.length === 0) return mapa;
  await asegurarTablasCobroPorHora(conn);
  const [filas] = await conn.query(
    `SELECT id, conductor_contact_id, valor_hora, DATE_FORMAT(vigente_desde, '%Y-%m-%d') AS vigente_desde
     FROM rutas_tarifas_conductor
     WHERE anulada_at IS NULL AND conductor_contact_id IN (${ids.map(() => "?").join(",")})
     ORDER BY vigente_desde, id`,
    ids
  );
  for (const f of filas as any[]) {
    const lista = mapa.get(String(f.conductor_contact_id)) ?? [];
    lista.push({ id: Number(f.id), valor_hora: Number(f.valor_hora), vigente_desde: String(f.vigente_desde) });
    mapa.set(String(f.conductor_contact_id), lista);
  }
  return mapa;
}

interface Quien {
  email: string;
  nombre: string | null;
}

export async function fijarTarifa(
  conn: any,
  datos: { conductor_contact_id: string; valor_hora: number; vigente_desde: string; nota: string | null },
  quien: Quien
): Promise<TarifaConductor> {
  await asegurarTablasCobroPorHora(conn);
  const conductor = await buscarConductor(conn, datos.conductor_contact_id);
  if (!conductor) throw new SolicitudInvalida("El contacto no existe o ya no tiene el rol Conductores");

  await conn.beginTransaction();
  try {
    const [mismas] = await conn.query(
      `SELECT id, valor_hora, nota FROM rutas_tarifas_conductor
       WHERE conductor_contact_id = ? AND vigente_desde = ? AND anulada_at IS NULL
       FOR UPDATE`,
      [datos.conductor_contact_id, datos.vigente_desde]
    );
    const previas = mismas as any[];
    if (previas.some((p) => Number(p.valor_hora) === datos.valor_hora && (p.nota ?? null) === datos.nota)) {
      throw new ConflictoRuta("Ese conductor ya tiene ese valor hora desde esa fecha.");
    }
    if (previas.length) {
      await conn.query(
        `UPDATE rutas_tarifas_conductor
         SET anulada_at = UTC_TIMESTAMP(), anulada_por = ?, anulada_por_nombre = ?, anulada_motivo = 'reemplazada'
         WHERE id IN (${previas.map(() => "?").join(",")})`,
        [quien.email, quien.nombre, ...previas.map((p) => Number(p.id))]
      );
    }
    const [res]: any = await conn.query(
      `INSERT INTO rutas_tarifas_conductor
         (conductor_contact_id, valor_hora, vigente_desde, nota, creada_at, creada_por, creada_por_nombre)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
      [datos.conductor_contact_id, datos.valor_hora, datos.vigente_desde, datos.nota, quien.email, quien.nombre]
    );
    await conn.commit();
    const [filas] = await conn.query(`SELECT ${SELECT_TARIFA} FROM rutas_tarifas_conductor WHERE id = ?`, [
      Number(res.insertId),
    ]);
    return mapTarifa((filas as any[])[0]);
  } catch (e) {
    await conn.rollback();
    throw e;
  }
}

export async function anularTarifa(conn: any, id: number, quien: Quien): Promise<void> {
  await asegurarTablasCobroPorHora(conn);
  const [res]: any = await conn.query(
    `UPDATE rutas_tarifas_conductor
     SET anulada_at = UTC_TIMESTAMP(), anulada_por = ?, anulada_por_nombre = ?, anulada_motivo = 'eliminada'
     WHERE id = ? AND anulada_at IS NULL`,
    [quien.email, quien.nombre, id]
  );
  if (!Number(res?.affectedRows)) {
    const [existe] = await conn.query(`SELECT 1 FROM rutas_tarifas_conductor WHERE id = ?`, [id]);
    if (!(existe as any[]).length) throw new RutaNoEncontrada("Ese valor hora no existe");
    throw new ConflictoRuta("Ese valor hora ya se había eliminado o reemplazado. Recarga la lista.");
  }
}

/** La más reciente de cada ruta dada. */
export async function correccionesDeRutas(conn: any, rutaIds: number[]): Promise<Map<number, CorreccionHoras>> {
  const mapa = new Map<number, CorreccionHoras>();
  const ids = [...new Set(rutaIds)];
  if (ids.length === 0) return mapa;
  await asegurarTablasCobroPorHora(conn);
  const [filas] = await conn.query(
    `SELECT ruta_id,
            DATE_FORMAT(inicio_antes, ${FORMATO_UTC}) AS inicio_antes,
            DATE_FORMAT(inicio_despues, ${FORMATO_UTC}) AS inicio_despues,
            DATE_FORMAT(llegada_antes, ${FORMATO_UTC}) AS llegada_antes,
            DATE_FORMAT(llegada_despues, ${FORMATO_UTC}) AS llegada_despues,
            explicacion, corregida_por, corregida_por_nombre,
            DATE_FORMAT(corregida_at, ${FORMATO_UTC}) AS corregida_at
     FROM rutas_correcciones_horas
     WHERE ruta_id IN (${ids.map(() => "?").join(",")})
     ORDER BY corregida_at DESC, id DESC`,
    ids
  );
  for (const f of filas as any[]) {
    const rutaId = Number(f.ruta_id);
    const previa = mapa.get(rutaId);
    if (previa) {
      previa.veces++;
      continue;
    }
    mapa.set(rutaId, {
      at: String(f.corregida_at),
      por: nombreOCorreo(f.corregida_por_nombre, String(f.corregida_por ?? "").replace(/^logistica:/, "")),
      inicio: f.inicio_antes && f.inicio_despues ? { antes: f.inicio_antes, despues: f.inicio_despues } : null,
      llegada: f.llegada_antes && f.llegada_despues ? { antes: f.llegada_antes, despues: f.llegada_despues } : null,
      explicacion: f.explicacion ?? null,
      veces: 1,
    });
  }
  return mapa;
}

/** El último cambio de valor de logística en cada línea: `${cuenta_id}|${ruta_id}`. */
export async function ajustesDeCuentas(conn: any, cuentaIds: string[]): Promise<Map<string, AjusteValor>> {
  const mapa = new Map<string, AjusteValor>();
  if (cuentaIds.length === 0) return mapa;
  await asegurarTablasCobroPorHora(conn);
  const [filas] = await conn.query(
    `SELECT cuenta_id, ruta_id, valor_antes, valor_despues, explicacion, ajustado_por, ajustado_por_nombre,
            DATE_FORMAT(ajustado_at, ${FORMATO_UTC}) AS ajustado_at
     FROM rutas_cobros_ajustes
     WHERE cuenta_id IN (${cuentaIds.map(() => "?").join(",")})
     ORDER BY ajustado_at DESC, id DESC`,
    cuentaIds
  );
  for (const f of filas as any[]) {
    const clave = `${f.cuenta_id}|${f.ruta_id}`;
    if (mapa.has(clave)) continue;
    mapa.set(clave, {
      antes: Number(f.valor_antes),
      despues: Number(f.valor_despues),
      explicacion: f.explicacion ?? null,
      por: nombreOCorreo(f.ajustado_por_nombre, String(f.ajustado_por ?? "").replace(/^logistica:/, "")),
      at: String(f.ajustado_at),
    });
  }
  return mapa;
}

/** Lo que el conductor vio y escogió en una ruta al guardar la cuenta. */
export interface LineaCobroGuardada {
  minutos: number | null;
  valor_hora: number | null;
  tarifa_id: number | null;
  valor_sugerido: number | null;
  sin_sugerencia: SinSugerencia | null;
  valor_cobrado: number;
  motivo: string | null;
  /** ISO UTC. `null` = la fila la creó logística al devolver una cuenta vieja: el conductor no vio un sugerido. */
  guardada_at: string | null;
  pedir_sugerido_at: string | null;
}

function sinSugerencia(v: unknown): SinSugerencia | null {
  return v === "sin_horas" || v === "sin_tarifa" || v === "sin_minutos" ? v : null;
}

const nulo = (v: unknown) => (v == null ? null : Number(v));

/** Por cuenta y ruta: `${cuenta_id}|${ruta_id}`. */
export async function lineasCobroDeCuentas(conn: any, cuentaIds: string[]): Promise<Map<string, LineaCobroGuardada>> {
  const mapa = new Map<string, LineaCobroGuardada>();
  if (cuentaIds.length === 0) return mapa;
  await asegurarTablasCobroPorHora(conn);
  const [filas] = await conn.query(
    `SELECT cuenta_id, ruta_id, minutos, valor_hora, tarifa_id, valor_sugerido, sin_sugerencia, valor_cobrado, motivo,
            DATE_FORMAT(guardada_at, ${FORMATO_UTC}) AS guardada_at,
            DATE_FORMAT(pedir_sugerido_at, ${FORMATO_UTC}) AS pedir_sugerido_at
     FROM rutas_cobros_lineas
     WHERE cuenta_id IN (${cuentaIds.map(() => "?").join(",")})`,
    cuentaIds
  );
  for (const f of filas as any[]) {
    mapa.set(`${f.cuenta_id}|${f.ruta_id}`, {
      minutos: nulo(f.minutos),
      valor_hora: nulo(f.valor_hora),
      tarifa_id: nulo(f.tarifa_id),
      valor_sugerido: nulo(f.valor_sugerido),
      sin_sugerencia: sinSugerencia(f.sin_sugerencia),
      valor_cobrado: Number(f.valor_cobrado) || 0,
      motivo: f.motivo ?? null,
      guardada_at: f.guardada_at ?? null,
      pedir_sugerido_at: f.pedir_sugerido_at ?? null,
    });
  }
  return mapa;
}
