import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import {
  DISCIPLINARIO,
  MOTIVO_ANULACION,
  PARECIDO_FUERTE,
  ROLES_PRESTADOR,
  abonoDeCuenta,
  chalecoVigente,
  crearIndiceContactos,
  cruzarNombre,
  descuentosVigentes,
  nombreDeContacto,
  type CamposDotacion,
  type CandidatoContacto,
  type ContactoDotacion,
  type DatosDescuento,
  type DatosRevisionCamisas,
  type DescuentoDotacion,
  type DotacionDeCuenta,
  type EstadoDisciplinario,
  type EtiquetaRevision,
  type ItemCamisas,
  type MotivoAnulacion,
  type OrigenDescuento,
  type PrestadorDotacion,
  type ResultadoAbono,
  type RevisionCamisas,
  type RolPrestador,
  type Vinculo,
} from "@/lib/dotacion";
import { estadoDisciplinarioDe } from "@/lib/dotacion-disciplinario";
import { serviciosParaMostrar } from "@/lib/rangos-db";

/**
 * Tablas de la dotación. Se crean solas la primera vez que se usan.
 *
 * - `dotacion_prestadores`: un registro por prestador presencial, con su
 *   chaleco, camisa, servicios y valor total. `contact_id` lo enlaza con
 *   `app_fd_alegra_contacts` (un contacto tiene a lo sumo una dotación).
 *   `origen_id` es el id del documento en Talento Humano y `origen_json` cómo
 *   venía, por si hay que revisar la migración.
 * - `dotacion_descuentos`: cada descuento que se le ha hecho por la dotación.
 *   No se borran: se anulan, para que quede quién lo hizo. La suma de los
 *   vigentes es lo descontado.
 * - `dotacion_camisas_revisiones`: conteos de camisas en bodega (o pedidos).
 * - `dotacion_bitacora`: quién enlazó, cambió valores o descontó, y cuándo.
 */
export const DDL_DOTACION_PRESTADORES = `CREATE TABLE IF NOT EXISTS dotacion_prestadores (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  contact_id VARCHAR(255) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NULL,
  vinculo VARCHAR(20) NOT NULL DEFAULT 'pendiente',
  vinculado_at DATETIME NULL COMMENT 'UTC',
  vinculado_por VARCHAR(255) NULL,
  vinculado_por_nombre VARCHAR(255) NULL,
  nombre VARCHAR(255) NOT NULL,
  servicios INT UNSIGNED NOT NULL DEFAULT 0,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  roles VARCHAR(100) NOT NULL DEFAULT 'presencial',
  talla_chaleco VARCHAR(10) NOT NULL DEFAULT '',
  numero_chaleco VARCHAR(20) NOT NULL DEFAULT '',
  chaleco_devuelto TINYINT(1) NOT NULL DEFAULT 0,
  talla_camisa VARCHAR(20) NOT NULL DEFAULT '',
  valor_total INT UNSIGNED NOT NULL DEFAULT 0,
  disciplinario VARCHAR(30) NOT NULL DEFAULT '',
  orden INT NOT NULL DEFAULT 0,
  origen VARCHAR(20) NOT NULL DEFAULT 'manual',
  origen_id VARCHAR(64) NULL,
  origen_json LONGTEXT NULL,
  creado_at DATETIME NOT NULL COMMENT 'UTC',
  creado_por VARCHAR(255) NOT NULL,
  actualizado_at DATETIME NULL COMMENT 'UTC',
  actualizado_por VARCHAR(255) NULL,
  UNIQUE KEY uq_dotacion_contacto (contact_id),
  UNIQUE KEY uq_dotacion_origen (origen, origen_id),
  KEY idx_dotacion_orden (orden)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_DOTACION_DESCUENTOS = `CREATE TABLE IF NOT EXISTS dotacion_descuentos (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dotacion_id INT NOT NULL,
  valor INT UNSIGNED NOT NULL,
  cuenta_cobro VARCHAR(50) NOT NULL DEFAULT '',
  origen VARCHAR(20) NOT NULL DEFAULT 'manual',
  nota VARCHAR(255) NULL,
  creado_at DATETIME NOT NULL COMMENT 'UTC',
  creado_por VARCHAR(255) NOT NULL,
  creado_por_nombre VARCHAR(255) NULL,
  anulado_at DATETIME NULL COMMENT 'UTC',
  anulado_por VARCHAR(255) NULL,
  anulado_por_nombre VARCHAR(255) NULL,
  retenido INT UNSIGNED NULL,
  anulado_motivo VARCHAR(30) NULL,
  KEY idx_descuentos_dotacion (dotacion_id, anulado_at),
  KEY idx_descuentos_cuenta (cuenta_cobro)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

/**
 * Columnas que se agregaron después de crear la tabla (para el abono automático
 * desde las cuentas de cobro). Donde ya existen no hacen nada.
 */
export const ALTERS_DOTACION = [
  `ALTER TABLE dotacion_descuentos ADD COLUMN IF NOT EXISTS retenido INT UNSIGNED NULL`,
  `ALTER TABLE dotacion_descuentos ADD COLUMN IF NOT EXISTS anulado_motivo VARCHAR(30) NULL`,
];

export const DDL_DOTACION_CAMISAS = `CREATE TABLE IF NOT EXISTS dotacion_camisas_revisiones (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  fecha DATE NOT NULL,
  etiqueta VARCHAR(20) NOT NULL,
  notas VARCHAR(500) NOT NULL DEFAULT '',
  items LONGTEXT NOT NULL COMMENT 'JSON: [{talla, nuevos, viejos}]',
  creado_at DATETIME NOT NULL COMMENT 'UTC',
  creado_por VARCHAR(255) NOT NULL,
  creado_por_nombre VARCHAR(255) NULL,
  eliminado_at DATETIME NULL COMMENT 'UTC',
  eliminado_por VARCHAR(255) NULL,
  KEY idx_camisas_fecha (eliminado_at, fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_DOTACION_BITACORA = `CREATE TABLE IF NOT EXISTS dotacion_bitacora (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dotacion_id INT NOT NULL,
  accion VARCHAR(30) NOT NULL,
  detalle VARCHAR(500) NULL,
  hecho_at DATETIME NOT NULL COMMENT 'UTC',
  hecho_por VARCHAR(255) NOT NULL,
  hecho_por_nombre VARCHAR(255) NULL,
  KEY idx_bitacora_dotacion (dotacion_id, hecho_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_DISCIPLINARIO_PLANES = `CREATE TABLE IF NOT EXISTS dotacion_disciplinario_planes (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dotacion_id INT NOT NULL,
  prestador_nombre VARCHAR(255) NOT NULL,
  focos VARCHAR(100) NOT NULL DEFAULT '',
  otro_foco VARCHAR(255) NULL,
  antecedentes TEXT NOT NULL,
  version_prestador TEXT NOT NULL,
  estado VARCHAR(30) NOT NULL DEFAULT 'periodo_observacion',
  abierto_at DATETIME NOT NULL COMMENT 'UTC',
  segundo_llamado_causa TEXT NULL,
  segundo_llamado_at DATETIME NULL COMMENT 'UTC',
  segundo_llamado_por VARCHAR(255) NULL,
  segundo_llamado_por_nombre VARCHAR(255) NULL,
  comentario_cierre TEXT NULL,
  cerrado_at DATETIME NULL COMMENT 'UTC',
  cerrado_por VARCHAR(255) NULL,
  cerrado_por_nombre VARCHAR(255) NULL,
  creado_at DATETIME NOT NULL COMMENT 'UTC',
  creado_por VARCHAR(255) NOT NULL,
  creado_por_nombre VARCHAR(255) NULL,
  actualizado_at DATETIME NULL COMMENT 'UTC',
  actualizado_por VARCHAR(255) NULL,
  eliminado_at DATETIME NULL COMMENT 'UTC',
  eliminado_por VARCHAR(255) NULL,
  eliminado_por_nombre VARCHAR(255) NULL,
  origen VARCHAR(20) NOT NULL DEFAULT 'manual',
  origen_id VARCHAR(64) NULL,
  origen_json LONGTEXT NULL,
  UNIQUE KEY uq_disciplinario_origen (origen, origen_id),
  KEY idx_disciplinario_dotacion (dotacion_id, eliminado_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export const DDL_DISCIPLINARIO_EVALUACIONES = `CREATE TABLE IF NOT EXISTS dotacion_disciplinario_evaluaciones (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  plan_id INT NOT NULL,
  servicio VARCHAR(255) NOT NULL,
  calificacion VARCHAR(20) NOT NULL,
  etapa VARCHAR(30) NULL,
  evaluado_at DATETIME NOT NULL COMMENT 'UTC',
  creado_por VARCHAR(255) NOT NULL,
  creado_por_nombre VARCHAR(255) NULL,
  origen VARCHAR(20) NOT NULL DEFAULT 'manual',
  KEY idx_disciplinario_eval_plan (plan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

/** Un pool o una conexión: lo que sepa hacer consultas. */
export type Db = Pick<Pool, "query">;

export interface Autor {
  email: string;
  nombre: string | null;
}

/** Un error que se le puede mostrar tal cual a quien usa el panel. */
export class ErrorDotacion extends Error {
  constructor(mensaje: string, readonly status: number) {
    super(mensaje);
  }
}

let esquemaListo: Promise<void> | null = null;

/**
 * Crea las tablas si faltan. Hay que llamarla ANTES de abrir una transacción:
 * un DDL la cerraría sin avisar.
 */
export function asegurarTablasDotacion(db: Db): Promise<void> {
  if (!esquemaListo) {
    esquemaListo = (async () => {
      await db.query(DDL_DOTACION_PRESTADORES);
      await db.query(DDL_DOTACION_DESCUENTOS);
      await db.query(DDL_DOTACION_CAMISAS);
      await db.query(DDL_DOTACION_BITACORA);
      await db.query(DDL_DISCIPLINARIO_PLANES);
      await db.query(DDL_DISCIPLINARIO_EVALUACIONES);
      for (const alter of ALTERS_DOTACION) await db.query(alter);
    })().catch((e) => {
      esquemaListo = null;
      throw e;
    });
  }
  return esquemaListo;
}

/** Hace varios cambios juntos: o quedan todos, o no queda ninguno. */
export async function enTransaccion<T>(pool: Pool, tarea: (conn: PoolConnection) => Promise<T>): Promise<T> {
  await asegurarTablasDotacion(pool);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await tarea(conn);
    await conn.commit();
    return resultado;
  } catch (e) {
    try {
      await conn.rollback();
    } catch {}
    throw e;
  } finally {
    conn.release();
  }
}

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";

/** Lo que queda como autor cuando un cambio llega sin sesión del panel (no se sabe quién fue). */
export const SIN_SESION = "sin-sesion";

function nombreOCorreo(nombre: unknown, correo: unknown): string | null {
  const n = typeof nombre === "string" && nombre.trim() ? nombre.trim() : null;
  if (n) return n;
  const c = typeof correo === "string" ? correo.trim() : "";
  return c && c !== SIN_SESION ? c.split("@")[0] : null;
}

function texto(v: unknown): string {
  const s = v == null ? "" : String(v).trim();
  return /^(null|undefined)$/i.test(s) ? "" : s;
}

/** Deja en la bitácora quién hizo qué sobre la dotación de un prestador. */
export async function registrarEnBitacora(
  db: Db,
  dotacionId: number,
  accion: string,
  detalle: string | null,
  autor: Autor
): Promise<void> {
  await db.query(
    `INSERT INTO dotacion_bitacora (dotacion_id, accion, detalle, hecho_at, hecho_por, hecho_por_nombre)
     VALUES (?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
    [dotacionId, accion, detalle ? detalle.slice(0, 500) : null, autor.email, autor.nombre]
  );
}

// ─── Contactos ───────────────────────────────────────────────────────────────

const COLUMNAS_CONTACTO = "id, is_deleted, c_name, c_apellidos, c_full_name, c_nit, c_id_alegra, c_prestador_servicios";

interface FilaContacto {
  id: string;
  eliminado: boolean;
  nombres: string;
  apellidos: string;
  nombreCompleto: string;
  documento: string | null;
  idAlegra: string;
  esPrestador: boolean;
}

function mapContacto(r: RowDataPacket): FilaContacto {
  return {
    id: String(r.id),
    eliminado: !!Number(r.is_deleted),
    nombres: texto(r.c_name),
    apellidos: texto(r.c_apellidos),
    nombreCompleto: texto(r.c_full_name),
    documento: texto(r.c_nit) || null,
    idAlegra: texto(r.c_id_alegra),
    esPrestador: ["si", "sí", "1", "true"].includes(texto(r.c_prestador_servicios).toLowerCase()),
  };
}

function aContactoDotacion(c: FilaContacto): ContactoDotacion {
  return { id: c.id, nombre: nombreDeContacto(c) || "(sin nombre)", documento: c.documento, eliminado: c.eliminado };
}

async function contactosPorId(db: Db, ids: string[]): Promise<Map<string, FilaContacto>> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (unicos.length === 0) return new Map();
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT ${COLUMNAS_CONTACTO} FROM app_fd_alegra_contacts WHERE id IN (?)`,
    [unicos]
  );
  return new Map(filas.map((f) => [String(f.id), mapContacto(f)]));
}

/** El contacto, si existe y no está en la papelera. */
async function contactoVivo(db: Db, contactId: string): Promise<FilaContacto> {
  const contacto = (await contactosPorId(db, [contactId])).get(contactId);
  if (!contacto) throw new ErrorDotacion("Ese contacto ya no existe. Actualiza la página y escoge otro.", 404);
  if (contacto.eliminado) throw new ErrorDotacion("Ese contacto está en la papelera. Restáuralo o escoge otro.", 409);
  return contacto;
}

/** Cuántas cuentas de cobro tiene cada contacto (por su id de Alegra). */
async function cuentasPorIdAlegra(db: Db, idsAlegra: string[]): Promise<Map<string, number>> {
  const unicos = [...new Set(idsAlegra.filter(Boolean))];
  if (unicos.length === 0) return new Map();
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT c_id_alegra, COUNT(*) AS n FROM app_fd_cuenta_cobro WHERE c_id_alegra IN (?) GROUP BY c_id_alegra`,
    [unicos]
  );
  return new Map(filas.map((f) => [texto(f.c_id_alegra), Number(f.n)]));
}

/** Qué registro de dotación tiene ya a cada contacto. */
async function dotacionPorContacto(db: Db, contactIds: string[]): Promise<Map<string, { id: number; nombre: string }>> {
  const unicos = [...new Set(contactIds.filter(Boolean))];
  if (unicos.length === 0) return new Map();
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT id, contact_id, nombre FROM dotacion_prestadores WHERE contact_id IN (?)`,
    [unicos]
  );
  return new Map(filas.map((f) => [String(f.contact_id), { id: Number(f.id), nombre: String(f.nombre) }]));
}

async function aCandidatos(
  db: Db,
  contactos: FilaContacto[],
  motivos: Map<string, string>,
  paraDotacion: number | null
): Promise<CandidatoContacto[]> {
  const [cuentas, ocupados] = await Promise.all([
    cuentasPorIdAlegra(db, contactos.map((c) => c.idAlegra)),
    dotacionPorContacto(db, contactos.map((c) => c.id)),
  ]);
  return contactos.map((c) => {
    const ocupado = ocupados.get(c.id);
    return {
      ...aContactoDotacion(c),
      motivo: motivos.get(c.id) ?? "",
      cuentas: cuentas.get(c.idAlegra) ?? 0,
      esPrestador: c.esPrestador,
      ocupadoPor: ocupado && ocupado.id !== paraDotacion ? ocupado.nombre : null,
    };
  });
}

/** Busca contactos por nombre o documento para enlazarlos a mano. */
export async function buscarContactos(db: Db, consulta: string): Promise<CandidatoContacto[]> {
  const palabras = String(consulta ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (palabras.join("").length < 2) return [];
  const condiciones: string[] = [];
  const valores: string[] = [];
  for (const palabra of palabras) {
    const like = `%${palabra}%`;
    condiciones.push("(c_name LIKE ? OR c_apellidos LIKE ? OR c_full_name LIKE ? OR c_nit LIKE ?)");
    valores.push(like, like, like, like);
  }
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT ${COLUMNAS_CONTACTO} FROM app_fd_alegra_contacts
      WHERE is_deleted = 0 AND ${condiciones.join(" AND ")}
      ORDER BY (c_prestador_servicios IN ('si', '1')) DESC, c_name ASC
      LIMIT 12`,
    valores
  );
  return aCandidatos(db, filas.map(mapContacto), new Map(), null);
}

// ─── Prestadores ─────────────────────────────────────────────────────────────

const COLUMNAS_PRESTADOR = `id, contact_id, vinculo, nombre, servicios, activo, roles, talla_chaleco, numero_chaleco,
  chaleco_devuelto, talla_camisa, valor_total, disciplinario, orden, origen`;

interface FilaPrestador extends CamposDotacion {
  id: number;
  contact_id: string | null;
  vinculo: Vinculo;
  nombre: string;
  roles: RolPrestador[];
  disciplinario: EstadoDisciplinario | "";
  origen: "talentohumano" | "manual";
}

export async function estadosDisciplinarios(
  db: Db,
  dotacionIds?: number[]
): Promise<Map<number, { estado: EstadoDisciplinario | ""; planId: number | null }>> {
  if (dotacionIds && dotacionIds.length === 0) return new Map();
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT id, dotacion_id, estado FROM dotacion_disciplinario_planes
      WHERE eliminado_at IS NULL${dotacionIds ? " AND dotacion_id IN (?)" : ""}
      ORDER BY creado_at DESC, id DESC`,
    dotacionIds ? [dotacionIds] : []
  );
  const porPrestador = new Map<number, { id: number; estado: string }[]>();
  for (const f of filas) {
    const lista = porPrestador.get(Number(f.dotacion_id)) ?? [];
    lista.push({ id: Number(f.id), estado: String(f.estado) });
    porPrestador.set(Number(f.dotacion_id), lista);
  }
  return new Map([...porPrestador].map(([id, planes]) => [id, estadoDisciplinarioDe(planes)]));
}

function mapPrestador(r: RowDataPacket): FilaPrestador {
  const roles = String(r.roles ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter((x): x is RolPrestador => ROLES_PRESTADOR.some((rol) => rol === x));
  const disciplinario = String(r.disciplinario ?? "");
  return {
    id: Number(r.id),
    contact_id: r.contact_id == null ? null : String(r.contact_id),
    vinculo: r.contact_id == null ? "pendiente" : r.vinculo === "automatico" ? "automatico" : "confirmado",
    nombre: String(r.nombre ?? ""),
    servicios: Number(r.servicios) || 0,
    activo: !!Number(r.activo),
    roles: roles.length ? roles : ["presencial"],
    talla_chaleco: String(r.talla_chaleco ?? ""),
    numero_chaleco: String(r.numero_chaleco ?? ""),
    chaleco_devuelto: !!Number(r.chaleco_devuelto),
    talla_camisa: String(r.talla_camisa ?? ""),
    valor_total: Number(r.valor_total) || 0,
    disciplinario: disciplinario in DISCIPLINARIO ? (disciplinario as EstadoDisciplinario) : "",
    origen: r.origen === "talentohumano" ? "talentohumano" : "manual",
  };
}

async function filaPorId(db: Db, id: number): Promise<FilaPrestador> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT ${COLUMNAS_PRESTADOR} FROM dotacion_prestadores WHERE id = ?`,
    [id]
  );
  if (filas.length === 0) throw new ErrorDotacion("Ese prestador ya no está en la dotación. Actualiza la página.", 404);
  return mapPrestador(filas[0]);
}

const COLUMNAS_DESCUENTO = `id, dotacion_id, valor, cuenta_cobro, origen, nota, retenido,
  DATE_FORMAT(creado_at, ${FORMATO_UTC}) AS creado_at, creado_por, creado_por_nombre,
  DATE_FORMAT(anulado_at, ${FORMATO_UTC}) AS anulado_at, anulado_motivo, anulado_por, anulado_por_nombre`;

function mapDescuento(r: RowDataPacket): DescuentoDotacion {
  const origen: OrigenDescuento =
    r.origen === "talentohumano" || r.origen === "automatico" ? r.origen : "manual";
  const motivo = String(r.anulado_motivo ?? "");
  return {
    id: Number(r.id),
    valor: Number(r.valor) || 0,
    cuenta_cobro: String(r.cuenta_cobro ?? ""),
    origen,
    nota: r.nota ?? null,
    creado_at: String(r.creado_at),
    creado_por_nombre: origen === "talentohumano" ? null : nombreOCorreo(r.creado_por_nombre, r.creado_por),
    retenido: r.retenido == null ? null : Number(r.retenido),
    anulado_at: r.anulado_at ? String(r.anulado_at) : null,
    anulado_motivo: r.anulado_at ? (motivo in MOTIVO_ANULACION ? (motivo as MotivoAnulacion) : "manual") : null,
    anulado_por_nombre: r.anulado_at ? nombreOCorreo(r.anulado_por_nombre, r.anulado_por) : null,
  };
}

function sumaVigente(descuentos: DescuentoDotacion[]): number {
  return descuentosVigentes(descuentos).reduce((s, d) => s + d.valor, 0);
}

/**
 * Todos los prestadores con dotación, con su contacto y sus descuentos. Las
 * sugerencias de los que están por confirmar van aparte
 * (`sugerirContactosPendientes`): cuestan más y solo hacen falta en esa pestaña.
 */
export async function listarDotacion(db: Db): Promise<PrestadorDotacion[]> {
  await asegurarTablasDotacion(db);
  const auto = await serviciosParaMostrar(db);
  const [[filas], [filasDescuento], estados] = await Promise.all([
    db.query<RowDataPacket[]>(
      `SELECT ${COLUMNAS_PRESTADOR.split(",").map((c) => `p.${c.trim()}`).join(", ")},
              c.id AS c_id, c.is_deleted, c.c_name, c.c_apellidos, c.c_full_name, c.c_nit, c.c_id_alegra
         FROM dotacion_prestadores p
         LEFT JOIN app_fd_alegra_contacts c ON c.id = p.contact_id
        ORDER BY p.orden ASC, p.id ASC`
    ),
    // También los anulados: no cuentan, pero son parte de la historia de cada prestador.
    db.query<RowDataPacket[]>(`SELECT ${COLUMNAS_DESCUENTO} FROM dotacion_descuentos ORDER BY id ASC`),
    estadosDisciplinarios(db),
  ]);

  const descuentos = new Map<number, DescuentoDotacion[]>();
  for (const f of filasDescuento) {
    const lista = descuentos.get(Number(f.dotacion_id)) ?? [];
    lista.push(mapDescuento(f));
    descuentos.set(Number(f.dotacion_id), lista);
  }

  return filas.map((f) => {
    const { contact_id, ...campos } = mapPrestador(f);
    const propios = descuentos.get(campos.id) ?? [];
    // Si el contacto se borró de la base, el registro vuelve a quedar por confirmar.
    const contacto = contact_id && f.c_id != null ? aContactoDotacion(mapContacto({ ...f, id: f.c_id })) : null;
    const disciplinario = estados.get(campos.id);
    return {
      ...campos,
      servicios_auto: contacto ? (auto.get(texto(f.c_id_alegra)) ?? 0) : 0,
      vinculo: contacto ? campos.vinculo : "pendiente",
      contacto,
      disciplinario: disciplinario ? disciplinario.estado : campos.disciplinario,
      plan_disciplinario_id: disciplinario?.planId ?? null,
      valor_descontado: sumaVigente(propios),
      descuentos: propios,
    };
  });
}

/** La dotación de un contacto, para verla dentro de su ficha en el directorio. `null` si no tiene. */
export async function dotacionDeContacto(db: Db, contactId: string): Promise<PrestadorDotacion | null> {
  await asegurarTablasDotacion(db);
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT ${COLUMNAS_PRESTADOR} FROM dotacion_prestadores WHERE contact_id = ? LIMIT 1`,
    [contactId]
  );
  if (filas.length === 0) return null;
  const { contact_id, ...campos } = mapPrestador(filas[0]);
  const [contactos, [filasDescuento], estados] = await Promise.all([
    contactosPorId(db, [contactId]),
    db.query<RowDataPacket[]>(
      `SELECT ${COLUMNAS_DESCUENTO} FROM dotacion_descuentos WHERE dotacion_id = ? ORDER BY id ASC`,
      [campos.id]
    ),
    estadosDisciplinarios(db, [campos.id]),
  ]);
  const descuentos = filasDescuento.map(mapDescuento);
  const contacto = contact_id ? contactos.get(contact_id) : undefined;
  const disciplinario = estados.get(campos.id);
  const idAlegra = contacto?.idAlegra ?? "";
  const auto = idAlegra ? await serviciosParaMostrar(db, [idAlegra]) : new Map<string, number>();
  return {
    ...campos,
    servicios_auto: auto.get(idAlegra) ?? 0,
    vinculo: contacto ? campos.vinculo : "pendiente",
    contacto: contacto ? aContactoDotacion(contacto) : null,
    disciplinario: disciplinario ? disciplinario.estado : campos.disciplinario,
    plan_disciplinario_id: disciplinario?.planId ?? null,
    valor_descontado: sumaVigente(descuentos),
    descuentos,
  };
}

/**
 * Para cada prestador que no tiene contacto, los contactos que podrían ser esa
 * persona, del más probable al menos. La llave es el id del registro de dotación.
 */
export async function sugerirContactosPendientes(db: Db): Promise<Record<number, CandidatoContacto[]>> {
  await asegurarTablasDotacion(db);
  const [[pendientes], [filas]] = await Promise.all([
    db.query<RowDataPacket[]>(
      `SELECT p.id, p.nombre
         FROM dotacion_prestadores p
         LEFT JOIN app_fd_alegra_contacts c ON c.id = p.contact_id
        WHERE c.id IS NULL`
    ),
    db.query<RowDataPacket[]>(`SELECT ${COLUMNAS_CONTACTO} FROM app_fd_alegra_contacts WHERE is_deleted = 0`),
  ]);
  const sugerencias: Record<number, CandidatoContacto[]> = {};
  if (pendientes.length === 0) return sugerencias;

  const vivos = new Map(filas.map((f) => [String(f.id), mapContacto(f)]));
  const indice = crearIndiceContactos([...vivos.values()]);

  const sugeridos = new Map<number, { id: string; motivo: string; puntaje: number }[]>();
  const usados = new Map<string, FilaContacto>();
  for (const p of pendientes) {
    const cruce = cruzarNombre(String(p.nombre), indice);
    const lista = cruce.exacto ? [{ id: cruce.exacto, motivo: "Mismo nombre", puntaje: 1 }] : cruce.sugerencias;
    sugeridos.set(Number(p.id), lista);
    for (const s of lista) {
      const contacto = vivos.get(s.id);
      if (contacto) usados.set(s.id, contacto);
    }
  }

  const candidatos = new Map(
    (await aCandidatos(db, [...usados.values()], new Map(), null)).map((c) => [c.id, c])
  );
  for (const p of pendientes) {
    const lista = (sugeridos.get(Number(p.id)) ?? [])
      .map((s) => {
        const c = candidatos.get(s.id);
        return c ? { candidato: { ...c, motivo: s.motivo }, puntaje: s.puntaje } : null;
      })
      .filter((x): x is { candidato: CandidatoContacto; puntaje: number } => x !== null)
      // Un contacto que ya tiene otra dotación solo se muestra si se parece mucho: ahí sí
      // sirve verlo (puede ser la misma persona registrada dos veces). Si no, es ruido.
      .filter((x) => !x.candidato.ocupadoPor || x.puntaje >= PARECIDO_FUERTE);
    // A igual parecido, primero quien sí es prestador y tiene cuentas de cobro.
    lista.sort(
      (a, b) =>
        b.puntaje - a.puntaje ||
        Number(b.candidato.esPrestador) - Number(a.candidato.esPrestador) ||
        b.candidato.cuentas - a.candidato.cuentas
    );
    sugerencias[Number(p.id)] = lista.map((x) => x.candidato);
  }
  return sugerencias;
}

/** Enlaza el registro con un contacto que escogió una persona. */
export async function vincularContacto(db: Db, id: number, contactId: string, autor: Autor): Promise<void> {
  const fila = await filaPorId(db, id);
  const contacto = await contactoVivo(db, contactId);
  const ocupado = (await dotacionPorContacto(db, [contactId])).get(contactId);
  if (ocupado && ocupado.id !== id) {
    throw new ErrorDotacion(`Ese contacto ya tiene la dotación de ${ocupado.nombre}. Escoge otro contacto.`, 409);
  }
  try {
    await db.query(
      `UPDATE dotacion_prestadores
          SET contact_id = ?, vinculo = 'confirmado', vinculado_at = UTC_TIMESTAMP(), vinculado_por = ?,
              vinculado_por_nombre = ?
        WHERE id = ?`,
      [contactId, autor.email, autor.nombre, id]
    );
  } catch (e) {
    if ((e as { code?: string })?.code === "ER_DUP_ENTRY") {
      throw new ErrorDotacion("Ese contacto ya tiene dotación con otro registro. Actualiza la página.", 409);
    }
    throw e;
  }
  await registrarEnBitacora(db, id, "vincular", `${fila.nombre} → ${nombreDeContacto(contacto)} (${contactId})`, autor);
}

/** Le quita el contacto: el registro vuelve a quedar por confirmar. */
export async function desvincularContacto(db: Db, id: number, autor: Autor): Promise<void> {
  const fila = await filaPorId(db, id);
  if (!fila.contact_id) return;
  await db.query(
    `UPDATE dotacion_prestadores
        SET contact_id = NULL, vinculo = 'pendiente', vinculado_at = NULL, vinculado_por = NULL,
            vinculado_por_nombre = NULL
      WHERE id = ?`,
    [id]
  );
  await registrarEnBitacora(db, id, "desvincular", `Se quitó el contacto ${fila.contact_id}`, autor);
}

/** Le abre dotación a un contacto que todavía no tiene. Queda de primero en la lista. */
export async function crearDotacion(db: Db, contactId: string, autor: Autor): Promise<number> {
  const contacto = await contactoVivo(db, contactId);
  const ocupado = (await dotacionPorContacto(db, [contactId])).get(contactId);
  if (ocupado) throw new ErrorDotacion(`Ese contacto ya tiene dotación (${ocupado.nombre}).`, 409);
  const nombre = (nombreDeContacto(contacto) || "(sin nombre)").toUpperCase().slice(0, 255);
  try {
    const [resultado] = await db.query<ResultSetHeader>(
      `INSERT INTO dotacion_prestadores
         (contact_id, vinculo, vinculado_at, vinculado_por, vinculado_por_nombre, nombre, orden, origen, creado_at, creado_por)
       SELECT ?, 'confirmado', UTC_TIMESTAMP(), ?, ?, ?, COALESCE(MIN(orden), 1) - 1, 'manual', UTC_TIMESTAMP(), ?
         FROM dotacion_prestadores`,
      [contactId, autor.email, autor.nombre, nombre, autor.email]
    );
    await registrarEnBitacora(db, resultado.insertId, "crear", `Dotación nueva para ${nombre} (${contactId})`, autor);
    return resultado.insertId;
  } catch (e) {
    if ((e as { code?: string })?.code === "ER_DUP_ENTRY") {
      throw new ErrorDotacion("Ese contacto ya tiene dotación. Actualiza la página.", 409);
    }
    throw e;
  }
}

const ETIQUETA_CAMPO: Record<keyof CamposDotacion, string> = {
  servicios: "servicios",
  activo: "activo",
  talla_chaleco: "talla chaleco",
  numero_chaleco: "# chaleco",
  chaleco_devuelto: "chaleco devuelto",
  talla_camisa: "talla camisa",
  valor_total: "valor total",
};

/** Guarda los cambios de un prestador. Solo toca los campos que llegan. */
export async function actualizarDotacion(
  db: Db,
  id: number,
  cambios: Partial<CamposDotacion>,
  autor: Autor
): Promise<void> {
  const actual = await filaPorId(db, id);
  const nuevo: CamposDotacion = {
    servicios: cambios.servicios ?? actual.servicios,
    activo: cambios.activo ?? actual.activo,
    talla_chaleco: cambios.talla_chaleco ?? actual.talla_chaleco,
    numero_chaleco: cambios.numero_chaleco ?? actual.numero_chaleco,
    chaleco_devuelto: cambios.chaleco_devuelto ?? actual.chaleco_devuelto,
    talla_camisa: cambios.talla_camisa ?? actual.talla_camisa,
    valor_total: cambios.valor_total ?? actual.valor_total,
  };
  // Sin chaleco no hay talla que guardar, y solo un inactivo puede haberlo devuelto.
  if (!nuevo.numero_chaleco) nuevo.talla_chaleco = "";
  if (!nuevo.numero_chaleco || nuevo.activo) nuevo.chaleco_devuelto = false;

  const ocupaNumero = chalecoVigente(nuevo);
  const yaLoOcupaba = chalecoVigente(actual) && actual.numero_chaleco === nuevo.numero_chaleco;
  if (ocupaNumero && !yaLoOcupaba) {
    const [otros] = await db.query<RowDataPacket[]>(
      `SELECT nombre, activo FROM dotacion_prestadores
        WHERE id <> ? AND numero_chaleco = ? AND (activo = 1 OR chaleco_devuelto = 0)
        LIMIT 1`,
      [id, nuevo.numero_chaleco]
    );
    if (otros.length > 0) {
      const quien = `${otros[0].nombre}${Number(otros[0].activo) ? "" : " (inactivo, sin devolverlo)"}`;
      throw new ErrorDotacion(`El chaleco ${nuevo.numero_chaleco} ya lo tiene ${quien}.`, 409);
    }
  }

  const diferencias = (Object.keys(ETIQUETA_CAMPO) as (keyof CamposDotacion)[])
    .filter((campo) => nuevo[campo] !== actual[campo])
    .map((campo) => `${ETIQUETA_CAMPO[campo]}: ${mostrar(actual[campo])} → ${mostrar(nuevo[campo])}`);
  if (diferencias.length === 0) return;

  await db.query(
    `UPDATE dotacion_prestadores
        SET servicios = ?, activo = ?, talla_chaleco = ?, numero_chaleco = ?, chaleco_devuelto = ?,
            talla_camisa = ?, valor_total = ?,
            actualizado_at = UTC_TIMESTAMP(), actualizado_por = ?
      WHERE id = ?`,
    [
      nuevo.servicios, nuevo.activo ? 1 : 0, nuevo.talla_chaleco, nuevo.numero_chaleco, nuevo.chaleco_devuelto ? 1 : 0,
      nuevo.talla_camisa, nuevo.valor_total, autor.email, id,
    ]
  );
  await registrarEnBitacora(db, id, "editar", diferencias.join("; "), autor);
}

function mostrar(v: string | number | boolean): string {
  if (typeof v === "boolean") return v ? "sí" : "no";
  return v === "" ? "(vacío)" : String(v);
}

// ─── Descuentos ──────────────────────────────────────────────────────────────

export async function agregarDescuento(db: Db, id: number, datos: DatosDescuento, autor: Autor): Promise<void> {
  await filaPorId(db, id);
  await db.query(
    `INSERT INTO dotacion_descuentos
       (dotacion_id, valor, cuenta_cobro, origen, nota, creado_at, creado_por, creado_por_nombre)
     VALUES (?, ?, ?, 'manual', ?, UTC_TIMESTAMP(), ?, ?)`,
    [id, datos.valor, datos.cuenta_cobro, datos.nota, autor.email, autor.nombre]
  );
  const cuenta = datos.cuenta_cobro ? ` en ${datos.cuenta_cobro}` : "";
  await registrarEnBitacora(db, id, "descuento", `Descuento de $${datos.valor.toLocaleString("es-CO")}${cuenta}`, autor);
}

/**
 * Anula un descuento: deja de contar, pero queda guardado con quién lo anuló.
 * Los automáticos no se anulan a mano: siguen a su cuenta de cobro.
 */
export async function anularDescuento(db: Db, id: number, descuentoId: number, autor: Autor): Promise<void> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT valor, cuenta_cobro, origen FROM dotacion_descuentos WHERE id = ? AND dotacion_id = ? AND anulado_at IS NULL`,
    [descuentoId, id]
  );
  if (filas.length === 0) throw new ErrorDotacion("Ese descuento ya no está. Actualiza la página.", 404);
  if (filas[0].origen === "automatico") {
    throw new ErrorDotacion(
      `Ese descuento lo puso la cuenta ${filas[0].cuenta_cobro} al aprobarse. Para quitarlo, desaprueba la cuenta o cámbiale lo retenido.`,
      409
    );
  }
  await db.query(
    `UPDATE dotacion_descuentos
        SET anulado_at = UTC_TIMESTAMP(), anulado_por = ?, anulado_por_nombre = ?, anulado_motivo = 'manual'
      WHERE id = ? AND anulado_at IS NULL`,
    [autor.email, autor.nombre, descuentoId]
  );
  const cuenta = filas[0].cuenta_cobro ? ` (${filas[0].cuenta_cobro})` : "";
  await registrarEnBitacora(
    db, id, "anular-descuento",
    `Se anuló el descuento de $${Number(filas[0].valor).toLocaleString("es-CO")}${cuenta}`, autor
  );
}

// ─── Camisas ─────────────────────────────────────────────────────────────────

function leerItems(crudo: unknown): ItemCamisas[] {
  try {
    const lista = JSON.parse(String(crudo ?? "[]"));
    if (!Array.isArray(lista)) return [];
    return lista
      .filter((i) => i && typeof i.talla === "string")
      .map((i) => ({ talla: String(i.talla), nuevos: Number(i.nuevos) || 0, viejos: Number(i.viejos) || 0 }));
  } catch {
    return [];
  }
}

export async function listarRevisionesCamisas(db: Db): Promise<RevisionCamisas[]> {
  await asegurarTablasDotacion(db);
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT id, DATE_FORMAT(fecha, '%Y-%m-%d') AS fecha, etiqueta, notas, items,
            DATE_FORMAT(creado_at, ${FORMATO_UTC}) AS creado_at, creado_por, creado_por_nombre
       FROM dotacion_camisas_revisiones
      WHERE eliminado_at IS NULL
      ORDER BY fecha DESC, id DESC`
  );
  return filas.map((f) => ({
    id: Number(f.id),
    fecha: String(f.fecha),
    etiqueta: (f.etiqueta === "Pedido" ? "Pedido" : "Revisión") as EtiquetaRevision,
    notas: String(f.notas ?? ""),
    items: leerItems(f.items),
    creado_at: String(f.creado_at),
    creado_por_nombre: nombreOCorreo(f.creado_por_nombre, f.creado_por),
  }));
}

export async function crearRevisionCamisas(db: Db, datos: DatosRevisionCamisas, autor: Autor): Promise<number> {
  await asegurarTablasDotacion(db);
  const [resultado] = await db.query<ResultSetHeader>(
    `INSERT INTO dotacion_camisas_revisiones (fecha, etiqueta, notas, items, creado_at, creado_por, creado_por_nombre)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
    [datos.fecha, datos.etiqueta, datos.notas, JSON.stringify(datos.items), autor.email, autor.nombre]
  );
  return resultado.insertId;
}

export async function eliminarRevisionCamisas(db: Db, id: number, autor: Autor): Promise<void> {
  await asegurarTablasDotacion(db);
  const [resultado] = await db.query<ResultSetHeader>(
    `UPDATE dotacion_camisas_revisiones SET eliminado_at = UTC_TIMESTAMP(), eliminado_por = ?
      WHERE id = ? AND eliminado_at IS NULL`,
    [autor.email, id]
  );
  if (resultado.affectedRows === 0) throw new ErrorDotacion("Esa revisión ya no está. Actualiza la página.", 404);
}

// ─── Migración desde Talento Humano ──────────────────────────────────────────

/** Un prestador como sale de la colección `prestadores` de Talento Humano. */
export interface PrestadorTalentoHumano {
  id: string;
  nombre?: string;
  servicios?: number;
  activo?: boolean;
  roles?: string[];
  tallaChaleco?: string;
  numeroChaleco?: string;
  chalecoDevuelto?: boolean;
  tallaCamisa?: string;
  valorTotal?: number;
  valorDescontado?: number;
  descuentos?: { valor?: number; cuentaCobro?: string }[];
  orden?: number;
  [otro: string]: unknown;
}

export interface ResultadoImportacion {
  /** Presenciales que se leyeron del origen. */
  leidos: number;
  /** Los que no son presenciales y por eso no entran. */
  omitidos: number;
  nuevos: number;
  actualizados: number;
  /** Ya estaban y alguien los editó aquí: no se tocan. */
  conservados: number;
  enlazadosPorNombre: number;
  pendientes: number;
  descuentos: number;
}

const AUTOR_MIGRACION = "migracion-talentohumano";

function esPresencial(p: PrestadorTalentoHumano): boolean {
  return !Array.isArray(p.roles) || p.roles.length === 0 || p.roles.includes("presencial");
}

/**
 * Trae los prestadores presenciales de Talento Humano. Se puede repetir sin
 * duplicar: cada documento se reconoce por su id de origen.
 *
 * - Enlaza solo con el contacto cuando el nombre completo es idéntico al de
 *   uno solo que no esté ya tomado. El resto queda por confirmar.
 * - Al repetirla actualiza los datos y vuelve a traer los descuentos del
 *   origen, pero no toca un enlace ya hecho ni los descuentos puestos aquí.
 * - Un registro que alguien ya editó aquí se deja como está: desde ese
 *   momento manda lo que diga appAgenda.
 *
 * Tiene que correr dentro de una transacción (`enTransaccion`).
 */
export async function importarDeTalentoHumano(
  db: Db,
  origen: PrestadorTalentoHumano[],
  opciones: { simular?: boolean } = {}
): Promise<ResultadoImportacion> {
  const presenciales = origen.filter(esPresencial);
  const resultado: ResultadoImportacion = {
    leidos: presenciales.length,
    omitidos: origen.length - presenciales.length,
    nuevos: 0,
    actualizados: 0,
    conservados: 0,
    enlazadosPorNombre: 0,
    pendientes: 0,
    descuentos: 0,
  };

  const [filasContacto] = await db.query<RowDataPacket[]>(
    `SELECT ${COLUMNAS_CONTACTO} FROM app_fd_alegra_contacts WHERE is_deleted = 0`
  );
  const indice = crearIndiceContactos(filasContacto.map(mapContacto));

  const [existentes] = await db.query<RowDataPacket[]>(
    `SELECT id, origen_id, contact_id, actualizado_por FROM dotacion_prestadores WHERE origen = 'talentohumano'`
  );
  const porOrigen = new Map(existentes.map((f) => [String(f.origen_id), f]));
  const [tomados] = await db.query<RowDataPacket[]>(
    `SELECT contact_id FROM dotacion_prestadores WHERE contact_id IS NOT NULL`
  );
  const contactosTomados = new Set(tomados.map((f) => String(f.contact_id)));

  for (const p of presenciales) {
    const nombre = String(p.nombre ?? "").replace(/\s+/g, " ").trim();
    if (!nombre || !p.id) continue;
    const existente = porOrigen.get(String(p.id));
    if (existente?.actualizado_por && existente.actualizado_por !== AUTOR_MIGRACION) {
      resultado.conservados += 1;
      if (!existente.contact_id) resultado.pendientes += 1;
      continue;
    }
    const numeroChaleco = String(p.numeroChaleco ?? "").replace(/\s+/g, "").toUpperCase();
    const tallaCamisa = String(p.tallaCamisa ?? "").trim().toUpperCase();
    const activo = p.activo !== false;
    const campos = {
      nombre: nombre.slice(0, 255),
      servicios: Math.max(0, Math.trunc(Number(p.servicios) || 0)),
      activo: activo ? 1 : 0,
      roles: (Array.isArray(p.roles) && p.roles.length ? p.roles : ["presencial"]).join(","),
      talla_chaleco: numeroChaleco ? String(p.tallaChaleco ?? "").trim().toUpperCase() : "",
      numero_chaleco: numeroChaleco,
      chaleco_devuelto: !activo && numeroChaleco && p.chalecoDevuelto === true ? 1 : 0,
      // En el origen «-» era «sin talla».
      talla_camisa: tallaCamisa === "-" ? "" : tallaCamisa,
      valor_total: Math.max(0, Math.trunc(Number(p.valorTotal) || 0)),
      orden: Number.isFinite(Number(p.orden)) ? Math.trunc(Number(p.orden)) : 0,
      origen_json: JSON.stringify(p),
    };

    // El origen guarda la lista de descuentos; si solo trae el total, es un único descuento.
    const lista = (Array.isArray(p.descuentos) ? p.descuentos : [])
      .map((d) => ({ valor: Math.trunc(Number(d?.valor) || 0), cuenta: String(d?.cuentaCobro ?? "").trim().slice(0, 50) }))
      .filter((d) => d.valor > 0);
    const descuentos =
      lista.length > 0
        ? lista
        : Number(p.valorDescontado) > 0
          ? [{ valor: Math.trunc(Number(p.valorDescontado)), cuenta: "" }]
          : [];

    let contactId: string | null = existente?.contact_id ? String(existente.contact_id) : null;
    let enlazarAhora = false;
    if (!contactId) {
      const exacto = cruzarNombre(nombre, indice).exacto;
      if (exacto && !contactosTomados.has(exacto)) {
        contactId = exacto;
        enlazarAhora = true;
        contactosTomados.add(exacto);
      }
    }
    if (enlazarAhora) resultado.enlazadosPorNombre += 1;
    if (!contactId) resultado.pendientes += 1;
    resultado.descuentos += descuentos.length;
    if (existente) resultado.actualizados += 1;
    else resultado.nuevos += 1;
    if (opciones.simular) continue;

    let dotacionId: number;
    if (existente) {
      dotacionId = Number(existente.id);
      await db.query(
        `UPDATE dotacion_prestadores
            SET nombre = ?, servicios = ?, activo = ?, roles = ?, talla_chaleco = ?, numero_chaleco = ?,
                chaleco_devuelto = ?, talla_camisa = ?, valor_total = ?, orden = ?, origen_json = ?,
                actualizado_at = UTC_TIMESTAMP(), actualizado_por = ?
          WHERE id = ?`,
        [
          campos.nombre, campos.servicios, campos.activo, campos.roles, campos.talla_chaleco, campos.numero_chaleco,
          campos.chaleco_devuelto, campos.talla_camisa, campos.valor_total, campos.orden, campos.origen_json,
          AUTOR_MIGRACION, dotacionId,
        ]
      );
      if (enlazarAhora) {
        await db.query(
          `UPDATE dotacion_prestadores
              SET contact_id = ?, vinculo = 'automatico', vinculado_at = UTC_TIMESTAMP(), vinculado_por = ?
            WHERE id = ?`,
          [contactId, AUTOR_MIGRACION, dotacionId]
        );
      }
      await db.query(`DELETE FROM dotacion_descuentos WHERE dotacion_id = ? AND origen = 'talentohumano'`, [dotacionId]);
    } else {
      const [insertado] = await db.query<ResultSetHeader>(
        `INSERT INTO dotacion_prestadores
           (contact_id, vinculo, vinculado_at, vinculado_por, nombre, servicios, activo, roles, talla_chaleco,
            numero_chaleco, chaleco_devuelto, talla_camisa, valor_total, orden, origen, origen_id, origen_json,
            creado_at, creado_por)
         VALUES (?, ?, ${enlazarAhora ? "UTC_TIMESTAMP()" : "NULL"}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'talentohumano', ?, ?,
                 UTC_TIMESTAMP(), ?)`,
        [
          contactId, enlazarAhora ? "automatico" : "pendiente", enlazarAhora ? AUTOR_MIGRACION : null,
          campos.nombre, campos.servicios, campos.activo, campos.roles, campos.talla_chaleco, campos.numero_chaleco,
          campos.chaleco_devuelto, campos.talla_camisa, campos.valor_total, campos.orden, String(p.id),
          campos.origen_json, AUTOR_MIGRACION,
        ]
      );
      dotacionId = insertado.insertId;
    }

    for (const d of descuentos) {
      await db.query(
        `INSERT INTO dotacion_descuentos (dotacion_id, valor, cuenta_cobro, origen, creado_at, creado_por)
         VALUES (?, ?, ?, 'talentohumano', UTC_TIMESTAMP(), ?)`,
        [dotacionId, d.valor, d.cuenta, AUTOR_MIGRACION]
      );
    }
  }
  return resultado;
}
