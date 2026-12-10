import type { Pool, ResultSetHeader } from "mysql2/promise";
import { getDbPool } from "@/lib/db";
import { appagendaDb } from "@/../lib/firebase-admin-appagenda";
import { fechaColombia } from "@/lib/hora-colombia";
import type { UsuarioPanel } from "@/lib/auth-panel";
import {
  AREAS_AVISO,
  DIAS_EN_CAMPANA,
  MINUTOS_VISIBLE_TRAS_ABRIR,
  POR_PAGINA_HISTORIAL,
  esAreaAviso,
  esOrigenClic,
  type AperturaArea,
  type AreaAviso,
  type AvisoConfirmacion,
  type AvisoHistorial,
  type CambioConfirmacion,
  type ClicAviso,
  type FiltroHistorial,
  type RespuestaAvisos,
  type RespuestaHistorial,
  type VistaArea,
  type VistasCotizacion,
} from "./tipos";

const T_AVISOS = "candelario_avisos_confirmacion";
const T_AREAS = "candelario_avisos_confirmacion_areas";
const T_CLICS = "candelario_avisos_confirmacion_clics";

const SEGUNDOS_DOBLE_ENVIO = 120;
const SEGUNDOS_MARGEN_CAMBIOS = 15;

let tablasListas: Promise<void> | null = null;

function asegurarTablas(pool: Pool): Promise<void> {
  if (!tablasListas) {
    tablasListas = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ${T_AVISOS} (
          id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          cotizacion VARCHAR(64) NOT NULL,
          cliente VARCHAR(255) NULL,
          servicio VARCHAR(255) NULL,
          fecha_servicio VARCHAR(64) NULL,
          comentario TEXT NULL,
          confirmado_por_nombre VARCHAR(255) NULL,
          confirmado_por_email VARCHAR(255) NULL,
          confirmado_en DATETIME NOT NULL,
          deshecho_por_nombre VARCHAR(255) NULL,
          deshecho_por_email VARCHAR(255) NULL,
          deshecho_en DATETIME NULL,
          KEY idx_confirmado_en (confirmado_en),
          KEY idx_cotizacion (cotizacion)
        ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ${T_AREAS} (
          aviso_id INT UNSIGNED NOT NULL,
          area VARCHAR(40) NOT NULL,
          abierto_por_nombre VARCHAR(255) NULL,
          abierto_por_email VARCHAR(255) NOT NULL,
          abierto_en DATETIME NOT NULL,
          PRIMARY KEY (aviso_id, area)
        ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
      await pool.query(`
        INSERT IGNORE INTO ${T_AREAS} (aviso_id, area, abierto_por_nombre, abierto_por_email, abierto_en)
        SELECT id, 'agendas-asesorias', confirmado_por_nombre, confirmado_por_email, confirmado_en
          FROM ${T_AVISOS}
         WHERE confirmado_por_email IS NOT NULL AND confirmado_por_email <> ''
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ${T_CLICS} (
          id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          aviso_id INT UNSIGNED NOT NULL,
          area VARCHAR(40) NOT NULL,
          nombre VARCHAR(255) NULL,
          email VARCHAR(255) NOT NULL,
          origen VARCHAR(16) NOT NULL,
          clic_en DATETIME NOT NULL,
          KEY idx_aviso (aviso_id),
          KEY idx_email (email)
        ) ENGINE=InnoDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      `);
    })().catch((err) => {
      tablasListas = null;
      throw err;
    });
  }
  return tablasListas;
}

interface FilaAviso {
  id: number;
  cotizacion: string;
  cliente: string | null;
  servicio: string | null;
  fecha_servicio: string | null;
  comentario: string | null;
  confirmado_por_nombre: string | null;
  confirmado_en: Date | string;
  deshecho_por_nombre: string | null;
  deshecho_en: Date | string | null;
}

interface DatosCotizacion {
  cliente: string | null;
  servicio: string | null;
  fecha: string | null;
}

function texto(valor: unknown, maximo = 255): string | null {
  if (valor === null || valor === undefined) return null;
  const limpio = String(valor).trim();
  return limpio ? limpio.slice(0, maximo) : null;
}

function aIso(valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const fecha = valor instanceof Date ? valor : new Date(String(valor));
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
}

export function fechaServicioIso(crudo: unknown): string | null {
  if (crudo instanceof Date) return aIso(crudo);
  if (typeof crudo !== "string") return null;
  const normal = crudo
    .trim()
    .toLowerCase()
    .replace(/a\.?\s?m\.?/g, "am")
    .replace(/p\.?\s?m\.?/g, "pm");
  let m = normal.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[\sT]+(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?)?/);
  let anio: number;
  let mes: number;
  let dia: number;
  if (m) {
    dia = +m[1];
    mes = +m[2];
    anio = +m[3];
  } else {
    m = normal.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[\sT]+(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?)?/);
    if (!m) return null;
    anio = +m[1];
    mes = +m[2];
    dia = +m[3];
  }
  let hora = m[4] ? +m[4] : 0;
  const minuto = m[5] ? +m[5] : 0;
  if (m[6] === "pm" && hora < 12) hora += 12;
  if (m[6] === "am" && hora === 12) hora = 0;
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31 || hora > 23 || minuto > 59) return null;
  return aIso(fechaColombia(anio, mes, dia, hora, minuto));
}

async function datosDeCotizaciones(pool: Pool, cotizaciones: string[]): Promise<Map<string, DatosCotizacion>> {
  const datos = new Map<string, DatosCotizacion>();
  const claves = Array.from(new Set(cotizaciones.map((c) => String(c || "").trim()).filter(Boolean)));
  if (claves.length === 0) return datos;
  const entrada = (id: unknown) => {
    const clave = String(id).trim().toUpperCase();
    let fila = datos.get(clave);
    if (!fila) {
      fila = { cliente: null, servicio: null, fecha: null };
      datos.set(clave, fila);
    }
    return fila;
  };
  try {
    const [clientes] = await pool.query(
      `SELECT id, c_nombre_ph_empresa AS cliente FROM app_fd_sol_cot_client WHERE id IN (?)`,
      [claves]
    );
    for (const fila of clientes as { id: unknown; cliente: unknown }[]) {
      entrada(fila.id).cliente = texto(fila.cliente);
    }
    const [servicios] = await pool.query(
      `SELECT id, c_eleccion_servicio AS servicio, c_fecha_primera_convocatoria AS fecha
         FROM app_fd_sol_cot_service WHERE id IN (?)`,
      [claves]
    );
    for (const fila of servicios as { id: unknown; servicio: unknown; fecha: unknown }[]) {
      const actual = entrada(fila.id);
      actual.servicio = texto(fila.servicio);
      actual.fecha = texto(fila.fecha, 64);
    }
  } catch (error) {
    console.error("avisos-confirmacion datosDeCotizaciones:", error);
  }
  return datos;
}

function aAviso(fila: FilaAviso, aperturas: Partial<Record<AreaAviso, AperturaArea>>, datos?: DatosCotizacion): AvisoConfirmacion {
  return {
    id: Number(fila.id),
    cotizacion: String(fila.cotizacion),
    cliente: texto(datos?.cliente) ?? texto(fila.cliente),
    servicio: texto(datos?.servicio) ?? texto(fila.servicio),
    fechaServicio: fechaServicioIso(texto(datos?.fecha, 64) ?? texto(fila.fecha_servicio, 64)),
    comentario: texto(fila.comentario, 2000),
    confirmadoPor: texto(fila.confirmado_por_nombre),
    confirmadoEn: aIso(fila.confirmado_en) ?? new Date(0).toISOString(),
    aperturas,
  };
}

async function aperturasDe(
  pool: Pool,
  ids: number[],
  email: string
): Promise<Map<number, Partial<Record<AreaAviso, AperturaArea>>>> {
  const aperturas = new Map<number, Partial<Record<AreaAviso, AperturaArea>>>();
  if (ids.length === 0) return aperturas;
  const [filas] = await pool.query(
    `SELECT aviso_id, area, abierto_por_nombre, abierto_por_email, abierto_en FROM ${T_AREAS} WHERE aviso_id IN (?)`,
    [ids]
  );
  for (const fila of filas as {
    aviso_id: number;
    area: string;
    abierto_por_nombre: string | null;
    abierto_por_email: string | null;
    abierto_en: Date | string;
  }[]) {
    if (!esAreaAviso(fila.area)) continue;
    const en = aIso(fila.abierto_en);
    if (!en) continue;
    const id = Number(fila.aviso_id);
    const delAviso = aperturas.get(id) ?? {};
    delAviso[fila.area] = {
      nombre: texto(fila.abierto_por_nombre),
      mia: String(fila.abierto_por_email || "").toLowerCase() === email,
      en,
    };
    aperturas.set(id, delAviso);
  }
  return aperturas;
}

export function areasDeUsuario(usuario: Pick<UsuarioPanel, "modulos" | "esAdmin">): AreaAviso[] {
  return usuario.esAdmin ? [...AREAS_AVISO] : AREAS_AVISO.filter((a) => usuario.modulos.includes(a));
}

export async function tocarTimbreAvisos(): Promise<void> {
  try {
    await appagendaDb.collection("sync").doc("avisos-confirmacion").set({ updatedAt: Date.now() });
  } catch (error) {
    console.error("tocarTimbreAvisos:", error);
  }
}

export async function registrarAvisoConfirmacion(datos: {
  cotizacion: string;
  comentario: string | null;
  nombre: string | null;
  email: string;
}): Promise<number | null> {
  const pool = getDbPool();
  await asegurarTablas(pool);
  const cotizacion = datos.cotizacion.trim();
  if (!cotizacion) return null;
  const ahora = new Date();
  const [recientes] = await pool.query(
    `SELECT id FROM ${T_AVISOS}
      WHERE cotizacion = ? AND deshecho_en IS NULL AND confirmado_en >= ?
      ORDER BY id DESC LIMIT 1`,
    [cotizacion, new Date(ahora.getTime() - SEGUNDOS_DOBLE_ENVIO * 1000)]
  );
  const existente = (recientes as { id: number }[])[0]?.id;
  if (existente) return Number(existente);
  const cotizacionInfo = (await datosDeCotizaciones(pool, [cotizacion])).get(cotizacion.toUpperCase());
  const [resultado] = await pool.query(
    `INSERT INTO ${T_AVISOS}
       (cotizacion, cliente, servicio, fecha_servicio, comentario, confirmado_por_nombre, confirmado_por_email, confirmado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      cotizacion,
      cotizacionInfo?.cliente ?? null,
      cotizacionInfo?.servicio ?? null,
      cotizacionInfo?.fecha ?? null,
      texto(datos.comentario, 5000),
      texto(datos.nombre),
      datos.email.trim().toLowerCase(),
      ahora,
    ]
  );
  const id = (resultado as ResultSetHeader).insertId || null;
  if (id) {
    await pool.query(
      `INSERT IGNORE INTO ${T_AREAS} (aviso_id, area, abierto_por_nombre, abierto_por_email, abierto_en) VALUES (?, ?, ?, ?, ?)`,
      [id, "agendas-asesorias", texto(datos.nombre), datos.email.trim().toLowerCase(), ahora]
    );
  }
  return id;
}

export async function retirarAvisosConfirmacion(datos: {
  cotizacion: string;
  nombre: string | null;
  email: string;
}): Promise<number> {
  const pool = getDbPool();
  await asegurarTablas(pool);
  const [resultado] = await pool.query(
    `UPDATE ${T_AVISOS}
        SET deshecho_en = ?, deshecho_por_nombre = ?, deshecho_por_email = ?
      WHERE cotizacion = ? AND deshecho_en IS NULL`,
    [new Date(), texto(datos.nombre), datos.email.trim().toLowerCase(), datos.cotizacion.trim()]
  );
  return (resultado as ResultSetHeader).affectedRows || 0;
}

interface FilaCambio {
  id: number;
  cotizacion: string;
  comentario: string | null;
  confirmado_por_nombre: string | null;
  confirmado_por_email: string | null;
  confirmado_en: Date | string;
  deshecho_por_nombre: string | null;
  deshecho_por_email: string | null;
  deshecho_en: Date | string | null;
}

async function cambiosDeConfirmacion(pool: Pool, email: string, desde: Date, ahora: Date): Promise<CambioConfirmacion[]> {
  const limite = new Date(
    Math.max(desde.getTime() - SEGUNDOS_MARGEN_CAMBIOS * 1000, ahora.getTime() - DIAS_EN_CAMPANA * 86400000)
  );
  const [filas] = await pool.query(
    `SELECT id, cotizacion, comentario, confirmado_por_nombre, confirmado_por_email, confirmado_en,
            deshecho_por_nombre, deshecho_por_email, deshecho_en
       FROM ${T_AVISOS}
      WHERE confirmado_en >= ? OR deshecho_en >= ?
      ORDER BY id DESC
      LIMIT 300`,
    [limite, limite]
  );
  const cambios: CambioConfirmacion[] = [];
  for (const fila of filas as FilaCambio[]) {
    const cotizacion = String(fila.cotizacion);
    const confirmadoEn = aIso(fila.confirmado_en);
    if (confirmadoEn && new Date(confirmadoEn) >= limite) {
      cambios.push({
        clave: `${fila.id}:confirmada`,
        cotizacion,
        tipo: "confirmada",
        nombre: texto(fila.confirmado_por_nombre),
        comentario: texto(fila.comentario, 2000),
        en: confirmadoEn,
        mio: String(fila.confirmado_por_email || "").toLowerCase() === email,
      });
    }
    const deshechoEn = aIso(fila.deshecho_en);
    if (deshechoEn && new Date(deshechoEn) >= limite) {
      cambios.push({
        clave: `${fila.id}:deshecha`,
        cotizacion,
        tipo: "deshecha",
        nombre: texto(fila.deshecho_por_nombre),
        comentario: null,
        en: deshechoEn,
        mio: String(fila.deshecho_por_email || "").toLowerCase() === email,
      });
    }
  }
  return cambios.sort((a, b) => a.en.localeCompare(b.en) || a.clave.localeCompare(b.clave));
}

export async function avisosPendientes(usuario: UsuarioPanel, cambiosDesde: Date | null = null): Promise<RespuestaAvisos> {
  const pool = getDbPool();
  await asegurarTablas(pool);
  const areas = areasDeUsuario(usuario);
  const ahora = new Date();
  if (areas.length === 0) return { ahora: ahora.toISOString(), areas, avisos: [], cambios: [] };
  const [filas] = await pool.query(
    `SELECT id, cotizacion, cliente, servicio, fecha_servicio, comentario, confirmado_por_nombre, confirmado_en,
            deshecho_por_nombre, deshecho_en
       FROM ${T_AVISOS}
      WHERE deshecho_en IS NULL
        AND confirmado_en >= ?
        AND LOWER(COALESCE(confirmado_por_email, '')) <> ?
      ORDER BY confirmado_en DESC, id DESC
      LIMIT 300`,
    [new Date(ahora.getTime() - DIAS_EN_CAMPANA * 86400000), usuario.email]
  );
  const lista = filas as FilaAviso[];
  const aperturas = await aperturasDe(pool, lista.map((f) => Number(f.id)), usuario.email);
  const limite = ahora.getTime() - MINUTOS_VISIBLE_TRAS_ABRIR * 60000;
  const visibles = lista.filter((fila) => {
    const delAviso = aperturas.get(Number(fila.id)) ?? {};
    return areas.some((area) => {
      const apertura = delAviso[area];
      return !apertura || new Date(apertura.en).getTime() > limite;
    });
  });
  const datos = await datosDeCotizaciones(pool, visibles.map((f) => f.cotizacion));
  const cambios = cambiosDesde ? await cambiosDeConfirmacion(pool, usuario.email, cambiosDesde, ahora) : [];
  return {
    ahora: ahora.toISOString(),
    areas,
    avisos: visibles.map((fila) =>
      aAviso(fila, aperturas.get(Number(fila.id)) ?? {}, datos.get(String(fila.cotizacion).trim().toUpperCase()))
    ),
    cambios,
  };
}

export type ResultadoClic =
  | { ok: true; apertura: AperturaArea | null }
  | { ok: false; status: number; error: string };

export async function registrarClicAviso(
  usuario: UsuarioPanel,
  avisoId: number,
  area: unknown,
  origen: unknown
): Promise<ResultadoClic> {
  if (!esAreaAviso(area)) return { ok: false, status: 400, error: "Área no válida" };
  if (!esOrigenClic(origen)) return { ok: false, status: 400, error: "Origen no válido" };
  if (!areasDeUsuario(usuario).includes(area)) {
    return { ok: false, status: 403, error: "No tienes acceso a esa área" };
  }
  const pool = getDbPool();
  await asegurarTablas(pool);
  const [existe] = await pool.query(
    `SELECT id, confirmado_por_email, deshecho_en FROM ${T_AVISOS} WHERE id = ?`,
    [avisoId]
  );
  const aviso = (existe as { confirmado_por_email: string | null; deshecho_en: unknown }[])[0];
  if (!aviso) return { ok: false, status: 404, error: "El aviso ya no existe" };
  if (origen === "calendario") {
    if (aviso.deshecho_en) return { ok: false, status: 409, error: "La confirmación fue deshecha" };
    if (String(aviso.confirmado_por_email || "").toLowerCase() === usuario.email) return { ok: true, apertura: null };
  }
  const ahora = new Date();
  const nombre = texto(usuario.nombre);
  await pool.query(
    `INSERT INTO ${T_CLICS} (aviso_id, area, nombre, email, origen, clic_en) VALUES (?, ?, ?, ?, ?, ?)`,
    [avisoId, area, nombre, usuario.email, origen, ahora]
  );
  await pool.query(
    `INSERT INTO ${T_AREAS} (aviso_id, area, abierto_por_nombre, abierto_por_email, abierto_en)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE aviso_id = aviso_id`,
    [avisoId, area, nombre, usuario.email, ahora]
  );
  const aperturas = await aperturasDe(pool, [avisoId], usuario.email);
  return { ok: true, apertura: aperturas.get(avisoId)?.[area] ?? null };
}

function patronBusqueda(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export async function historialAvisos(
  usuario: UsuarioPanel,
  opciones: { q: string; filtro: FiltroHistorial; desde: string | null; hasta: string | null; pagina: number }
): Promise<RespuestaHistorial> {
  const pool = getDbPool();
  await asegurarTablas(pool);
  const condiciones: string[] = [];
  const params: unknown[] = [];
  if (opciones.desde) {
    condiciones.push("a.confirmado_en >= ?");
    params.push(`${opciones.desde} 00:00:00`);
  }
  if (opciones.hasta) {
    condiciones.push("a.confirmado_en < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(`${opciones.hasta} 00:00:00`);
  }
  const q = opciones.q.trim().slice(0, 100);
  if (q) {
    const patron = patronBusqueda(q);
    condiciones.push(`(
      a.cotizacion LIKE ? OR a.cliente LIKE ? OR a.confirmado_por_nombre LIKE ? OR a.confirmado_por_email LIKE ?
      OR EXISTS (SELECT 1 FROM ${T_CLICS} c WHERE c.aviso_id = a.id AND (c.nombre LIKE ? OR c.email LIKE ?))
    )`);
    params.push(patron, patron, patron, patron, patron, patron);
  }
  if (opciones.filtro === "deshechas") {
    condiciones.push("a.deshecho_en IS NOT NULL");
  } else if (opciones.filtro === "sin-abrir") {
    condiciones.push(`a.deshecho_en IS NULL AND (SELECT COUNT(*) FROM ${T_AREAS} ar WHERE ar.aviso_id = a.id) < ?`);
    params.push(AREAS_AVISO.length);
  } else if (opciones.filtro.startsWith("sin-abrir:")) {
    condiciones.push(
      `a.deshecho_en IS NULL AND NOT EXISTS (SELECT 1 FROM ${T_AREAS} ar WHERE ar.aviso_id = a.id AND ar.area = ?)`
    );
    params.push(opciones.filtro.slice("sin-abrir:".length));
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
  const [conteo] = await pool.query(`SELECT COUNT(*) AS total FROM ${T_AVISOS} a ${where}`, params);
  const total = Number((conteo as { total: unknown }[])[0]?.total) || 0;
  const porPagina = POR_PAGINA_HISTORIAL;
  const pagina = Math.min(Math.max(1, Math.floor(opciones.pagina) || 1), Math.max(1, Math.ceil(total / porPagina)));
  const [filas] = await pool.query(
    `SELECT a.id, a.cotizacion, a.cliente, a.servicio, a.fecha_servicio, a.comentario, a.confirmado_por_nombre,
            a.confirmado_en, a.deshecho_por_nombre, a.deshecho_en
       FROM ${T_AVISOS} a
       ${where}
      ORDER BY a.confirmado_en DESC, a.id DESC
      LIMIT ? OFFSET ?`,
    [...params, porPagina, (pagina - 1) * porPagina]
  );
  const lista = filas as FilaAviso[];
  const ids = lista.map((f) => Number(f.id));
  const aperturas = await aperturasDe(pool, ids, usuario.email);
  const clics = new Map<number, ClicAviso[]>();
  if (ids.length > 0) {
    const [filasClics] = await pool.query(
      `SELECT aviso_id, area, nombre, email, origen, clic_en FROM ${T_CLICS}
        WHERE aviso_id IN (?) ORDER BY clic_en ASC, id ASC`,
      [ids]
    );
    for (const fila of filasClics as {
      aviso_id: number;
      area: string;
      nombre: string | null;
      email: string | null;
      origen: string;
      clic_en: Date | string;
    }[]) {
      const en = aIso(fila.clic_en);
      if (!esAreaAviso(fila.area) || !esOrigenClic(fila.origen) || !en) continue;
      const id = Number(fila.aviso_id);
      const delAviso = clics.get(id) ?? [];
      delAviso.push({
        area: fila.area,
        nombre: texto(fila.nombre),
        mio: String(fila.email || "").toLowerCase() === usuario.email,
        en,
        origen: fila.origen,
      });
      clics.set(id, delAviso);
    }
  }
  const datos = await datosDeCotizaciones(pool, lista.map((f) => f.cotizacion));
  const avisos: AvisoHistorial[] = lista.map((fila) => ({
    ...aAviso(fila, aperturas.get(Number(fila.id)) ?? {}, datos.get(String(fila.cotizacion).trim().toUpperCase())),
    deshechoPor: texto(fila.deshecho_por_nombre),
    deshechoEn: aIso(fila.deshecho_en),
    clics: clics.get(Number(fila.id)) ?? [],
  }));
  return { total, pagina, porPagina, avisos };
}

function variantesCotizacion(valor: string): string[] {
  const limpio = valor.trim().toUpperCase();
  if (!limpio) return [];
  const sinPrefijo = limpio.replace(/^COT-/, "");
  return [sinPrefijo, `COT-${sinPrefijo}`];
}

export async function vistasDeCotizaciones(usuario: UsuarioPanel, cotizaciones: string[]): Promise<Record<string, VistasCotizacion>> {
  const claves = Array.from(new Set(cotizaciones.flatMap(variantesCotizacion)));
  const resultado: Record<string, VistasCotizacion> = {};
  if (claves.length === 0) return resultado;
  const pool = getDbPool();
  await asegurarTablas(pool);
  const [filas] = await pool.query(
    `SELECT id, cotizacion, confirmado_por_nombre, confirmado_en
       FROM ${T_AVISOS}
      WHERE UPPER(cotizacion) IN (?) AND deshecho_en IS NULL
      ORDER BY id DESC`,
    [claves]
  );
  const porId = new Map<number, VistasCotizacion>();
  for (const fila of filas as { id: number; cotizacion: string; confirmado_por_nombre: string | null; confirmado_en: Date | string }[]) {
    const clave = `COT-${String(fila.cotizacion).trim().toUpperCase().replace(/^COT-/, "")}`;
    if (resultado[clave]) continue;
    const vista: VistasCotizacion = {
      avisoId: Number(fila.id),
      cotizacion: clave,
      confirmadoPor: texto(fila.confirmado_por_nombre),
      confirmadoEn: aIso(fila.confirmado_en) ?? new Date(0).toISOString(),
      areas: {},
      clics: [],
    };
    resultado[clave] = vista;
    porId.set(vista.avisoId, vista);
  }
  const ids = Array.from(porId.keys());
  if (ids.length === 0) return resultado;
  const aperturas = await aperturasDe(pool, ids, usuario.email);
  const [filasClics] = await pool.query(
    `SELECT aviso_id, area, nombre, email, origen, clic_en FROM ${T_CLICS}
      WHERE aviso_id IN (?) ORDER BY clic_en ASC, id ASC`,
    [ids]
  );
  for (const fila of filasClics as {
    aviso_id: number;
    area: string;
    nombre: string | null;
    email: string | null;
    origen: string;
    clic_en: Date | string;
  }[]) {
    const en = aIso(fila.clic_en);
    const vista = porId.get(Number(fila.aviso_id));
    if (!vista || !esAreaAviso(fila.area) || !esOrigenClic(fila.origen) || !en) continue;
    vista.clics.push({
      area: fila.area,
      nombre: texto(fila.nombre),
      mio: String(fila.email || "").toLowerCase() === usuario.email,
      en,
      origen: fila.origen,
    });
  }
  for (const [id, vista] of porId) {
    const delAviso = aperturas.get(id) ?? {};
    for (const area of AREAS_AVISO) {
      const apertura = delAviso[area];
      if (!apertura) continue;
      const primerClic = vista.clics.find((c) => c.area === area);
      const conOrigen: VistaArea = { ...apertura, origen: primerClic?.origen ?? null };
      vista.areas[area] = conOrigen;
    }
  }
  return resultado;
}
