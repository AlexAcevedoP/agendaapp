import type { Pool, PoolConnection } from "mysql2/promise";
import { FORMATO_UTC } from "./esquema";
import {
  esColorFormulario,
  esEstadoEnvio,
  esTipoCampo,
  type CampoFormulario,
  type EntradaSeguimiento,
  type EnvioDetalle,
  type EnvioResumen,
  type EstadoEnvio,
  type Formulario,
  type RespuestaEnvio,
} from "./tipos";
import { claveNueva, type FormularioEntrada } from "./validar";

type Db = Pool | PoolConnection;

function parseLista(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function parseRespuestas(raw: unknown): RespuestaEnvio[] {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((r) => r && typeof r === "object")
      .map((r) => ({
        clave: String(r.clave ?? ""),
        etiqueta: String(r.etiqueta ?? ""),
        tipo: esTipoCampo(r.tipo) ? r.tipo : "texto",
        valor: String(r.valor ?? ""),
      }));
  } catch {
    return [];
  }
}

function aCampo(r: any): CampoFormulario {
  return {
    id: Number(r.id),
    clave: r.clave,
    etiqueta: r.etiqueta,
    icono: r.icono ?? null,
    tipo: esTipoCampo(r.tipo) ? r.tipo : "texto",
    placeholder: r.placeholder ?? null,
    ayuda: r.ayuda ?? null,
    opciones: parseLista(r.opciones),
    requerido: Boolean(r.requerido),
    ocultarAnonimo: Boolean(r.ocultar_anonimo),
    marcaUrgente: Boolean(r.marca_urgente),
    activo: Boolean(r.activo),
    orden: Number(r.orden),
  };
}

export async function cargarFormularios(db: Db, soloId?: number): Promise<Formulario[]> {
  const filtro = soloId ? "WHERE f.id = ?" : "";
  const [filas] = await db.query(
    `SELECT f.*, DATE_FORMAT(f.updated_at, ${FORMATO_UTC}) AS updated_at_utc,
            (SELECT COUNT(*) FROM pqrs_envios e WHERE e.formulario_id = f.id) AS total_envios
     FROM pqrs_formularios f
     ${filtro}
     ORDER BY f.orden ASC, f.id ASC`,
    soloId ? [soloId] : []
  );
  const formularios = filas as any[];
  if (formularios.length === 0) return [];

  const [campos] = await db.query(
    `SELECT * FROM pqrs_campos WHERE formulario_id IN (?) ORDER BY orden ASC, id ASC`,
    [formularios.map((f) => f.id)]
  );
  const porFormulario = new Map<number, CampoFormulario[]>();
  for (const c of campos as any[]) {
    const lista = porFormulario.get(Number(c.formulario_id)) ?? [];
    lista.push(aCampo(c));
    porFormulario.set(Number(c.formulario_id), lista);
  }

  return formularios.map((f) => ({
    id: Number(f.id),
    clave: f.clave,
    nombre: f.nombre,
    descripcion: f.descripcion ?? null,
    icono: f.icono ?? null,
    color: esColorFormulario(f.color) ? f.color : "azul",
    permiteAnonimo: Boolean(f.permite_anonimo),
    activo: Boolean(f.activo),
    orden: Number(f.orden),
    campos: porFormulario.get(Number(f.id)) ?? [],
    totalEnvios: Number(f.total_envios ?? 0),
    updatedAt: f.updated_at_utc ?? null,
  }));
}

export async function guardarFormulario(
  conn: PoolConnection,
  datos: FormularioEntrada,
  actor: string,
  formularioId: number | null
): Promise<number> {
  let id = formularioId;

  if (id === null) {
    const [existentes] = await conn.query(`SELECT clave FROM pqrs_formularios`);
    const ocupadas = new Set((existentes as any[]).map((r) => r.clave as string));
    const [maxOrden] = await conn.query(`SELECT COALESCE(MAX(orden), -1) + 1 AS siguiente FROM pqrs_formularios`);
    const [res] = await conn.query(
      `INSERT INTO pqrs_formularios
         (clave, nombre, descripcion, icono, color, permite_anonimo, activo, orden,
          created_at, updated_at, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(), ?, ?)`,
      [
        claveNueva(datos.nombre, ocupadas),
        datos.nombre,
        datos.descripcion,
        datos.icono,
        datos.color,
        datos.permiteAnonimo ? 1 : 0,
        datos.activo ? 1 : 0,
        Number((maxOrden as any[])[0]?.siguiente ?? 0),
        actor,
        actor,
      ]
    );
    id = (res as { insertId: number }).insertId;
  } else {
    await conn.query(
      `UPDATE pqrs_formularios
       SET nombre = ?, descripcion = ?, icono = ?, color = ?, permite_anonimo = ?, activo = ?,
           updated_at = UTC_TIMESTAMP(), updated_by = ?
       WHERE id = ?`,
      [
        datos.nombre,
        datos.descripcion,
        datos.icono,
        datos.color,
        datos.permiteAnonimo ? 1 : 0,
        datos.activo ? 1 : 0,
        actor,
        id,
      ]
    );
  }

  const [actuales] = await conn.query(`SELECT id, clave FROM pqrs_campos WHERE formulario_id = ?`, [id]);
  const idsActuales = new Set((actuales as any[]).map((r) => Number(r.id)));
  const idsQueQuedan = new Set(datos.campos.map((c) => c.id).filter((x): x is number => x !== null));

  for (const campoId of idsQueQuedan) {
    if (!idsActuales.has(campoId)) throw new ErrorPqrs("Uno de los campos no pertenece a este formulario.", 400);
  }

  const aBorrar = [...idsActuales].filter((x) => !idsQueQuedan.has(x));
  if (aBorrar.length > 0) {
    await conn.query(`DELETE FROM pqrs_campos WHERE formulario_id = ? AND id IN (?)`, [id, aBorrar]);
  }

  const ocupadas = new Set(
    (actuales as any[]).filter((r) => idsQueQuedan.has(Number(r.id))).map((r) => r.clave as string)
  );

  for (const [orden, c] of datos.campos.entries()) {
    const valores = [
      c.etiqueta,
      c.icono,
      c.tipo,
      c.placeholder,
      c.ayuda,
      c.opciones.length ? JSON.stringify(c.opciones) : null,
      c.requerido ? 1 : 0,
      c.ocultarAnonimo ? 1 : 0,
      c.marcaUrgente ? 1 : 0,
      c.activo ? 1 : 0,
      orden,
    ];
    if (c.id !== null) {
      await conn.query(
        `UPDATE pqrs_campos
         SET etiqueta = ?, icono = ?, tipo = ?, placeholder = ?, ayuda = ?, opciones = ?,
             requerido = ?, ocultar_anonimo = ?, marca_urgente = ?, activo = ?, orden = ?,
             updated_at = UTC_TIMESTAMP()
         WHERE id = ? AND formulario_id = ?`,
        [...valores, c.id, id]
      );
    } else {
      await conn.query(
        `INSERT INTO pqrs_campos
           (etiqueta, icono, tipo, placeholder, ayuda, opciones, requerido, ocultar_anonimo,
            marca_urgente, activo, orden, formulario_id, clave, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [...valores, id, claveNueva(c.etiqueta, ocupadas)]
      );
    }
  }

  return id;
}

const COLUMNAS_ENVIO = `
  e.id, e.codigo, e.formulario_id, e.formulario_nombre, e.anonimo, e.contacto_id,
  e.contacto_nombre, e.contacto_email, e.urgente, e.respuestas, e.estado,
  e.respuesta_publica, e.respondido_por,
  DATE_FORMAT(e.respondido_at, ${FORMATO_UTC}) AS respondido_at_utc,
  DATE_FORMAT(e.created_at, ${FORMATO_UTC}) AS created_at_utc,
  DATE_FORMAT(e.updated_at, ${FORMATO_UTC}) AS updated_at_utc,
  f.icono AS formulario_icono, f.color AS formulario_color`;

function aResumen(r: any): EnvioResumen {
  return {
    id: Number(r.id),
    codigo: r.codigo || `PQ-${r.id}`,
    formularioId: Number(r.formulario_id),
    formularioNombre: r.formulario_nombre,
    formularioIcono: r.formulario_icono ?? null,
    formularioColor: esColorFormulario(r.formulario_color) ? r.formulario_color : "gris",
    anonimo: Boolean(r.anonimo),
    contactoNombre: r.anonimo ? null : r.contacto_nombre ?? null,
    contactoEmail: r.anonimo ? null : r.contacto_email ?? null,
    urgente: Boolean(r.urgente),
    estado: esEstadoEnvio(r.estado) ? r.estado : "nuevo",
    respuestas: parseRespuestas(r.respuestas),
    tieneRespuesta: Boolean(r.respuesta_publica),
    createdAt: r.created_at_utc,
    updatedAt: r.updated_at_utc ?? null,
  };
}

export interface FiltrosEnvios {
  estado: EstadoEnvio | "abiertos" | null;
  formularioId: number | null;
  urgente: boolean;
  q: string;
  desde: string | null;
  hasta: string | null;
}

export const MAX_ENVIOS = 500;

export async function cargarEnvios(db: Db, f: FiltrosEnvios): Promise<EnvioResumen[]> {
  const where: string[] = [];
  const params: unknown[] = [];

  if (f.estado === "abiertos") where.push(`e.estado IN ('nuevo', 'en_revision')`);
  else if (f.estado) {
    where.push(`e.estado = ?`);
    params.push(f.estado);
  }
  if (f.formularioId) {
    where.push(`e.formulario_id = ?`);
    params.push(f.formularioId);
  }
  if (f.urgente) where.push(`e.urgente = 1`);
  if (f.desde) {
    where.push(`e.created_at >= CONVERT_TZ(?, '-05:00', '+00:00')`);
    params.push(`${f.desde} 00:00:00`);
  }
  if (f.hasta) {
    where.push(`e.created_at < CONVERT_TZ(DATE_ADD(?, INTERVAL 1 DAY), '-05:00', '+00:00')`);
    params.push(`${f.hasta} 00:00:00`);
  }
  if (f.q) {
    where.push(`(e.codigo LIKE ? OR e.contacto_nombre LIKE ? OR e.contacto_email LIKE ? OR e.respuestas LIKE ?)`);
    const like = `%${f.q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
    params.push(like, like, like, like);
  }

  const [filas] = await db.query(
    `SELECT ${COLUMNAS_ENVIO}
     FROM pqrs_envios e
     JOIN pqrs_formularios f ON f.id = e.formulario_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT ${MAX_ENVIOS}`,
    params
  );
  return (filas as any[]).map(aResumen);
}

export async function contarPorEstado(db: Db): Promise<Record<EstadoEnvio, number> & { urgentesAbiertos: number }> {
  const [filas] = await db.query(
    `SELECT estado, COUNT(*) AS total,
            SUM(CASE WHEN urgente = 1 AND estado IN ('nuevo', 'en_revision') THEN 1 ELSE 0 END) AS urgentes
     FROM pqrs_envios GROUP BY estado`
  );
  const conteo = { nuevo: 0, en_revision: 0, resuelto: 0, archivado: 0, urgentesAbiertos: 0 };
  for (const r of filas as any[]) {
    const estado: unknown = r.estado;
    if (esEstadoEnvio(estado)) conteo[estado] = Number(r.total);
    conteo.urgentesAbiertos += Number(r.urgentes ?? 0);
  }
  return conteo;
}

// Pendiente = sin cierre. Resuelto y archivado (cerrado sin solución) ya no cuentan.
export async function contarPendientes(db: Db): Promise<number> {
  const [filas] = await db.query(
    `SELECT COUNT(*) AS total FROM pqrs_envios WHERE estado IN ('nuevo', 'en_revision')`
  );
  return Number((filas as any[])[0]?.total ?? 0);
}

export async function cargarEnvio(db: Db, id: number): Promise<EnvioDetalle | null> {
  const [filas] = await db.query(
    `SELECT ${COLUMNAS_ENVIO}
     FROM pqrs_envios e
     JOIN pqrs_formularios f ON f.id = e.formulario_id
     WHERE e.id = ?`,
    [id]
  );
  const r = (filas as any[])[0];
  if (!r) return null;

  const [seg] = await db.query(
    `SELECT id, tipo, detalle, estado_anterior, estado_nuevo, autor_email, autor_nombre,
            DATE_FORMAT(created_at, ${FORMATO_UTC}) AS created_at_utc
     FROM pqrs_seguimiento
     WHERE envio_id = ?
     ORDER BY created_at DESC, id DESC`,
    [id]
  );

  return {
    ...aResumen(r),
    contactoId: r.anonimo ? null : r.contacto_id ?? null,
    respuestaPublica: r.respuesta_publica ?? null,
    respondidoAt: r.respondido_at_utc ?? null,
    respondidoPor: r.respondido_por ?? null,
    seguimiento: (seg as any[]).map(
      (s): EntradaSeguimiento => ({
        id: Number(s.id),
        tipo: s.tipo === "estado" || s.tipo === "respuesta" ? s.tipo : "nota",
        detalle: s.detalle ?? null,
        estadoAnterior: esEstadoEnvio(s.estado_anterior) ? s.estado_anterior : null,
        estadoNuevo: esEstadoEnvio(s.estado_nuevo) ? s.estado_nuevo : null,
        autorEmail: s.autor_email ?? null,
        autorNombre: s.autor_nombre ?? null,
        createdAt: s.created_at_utc,
      })
    ),
  };
}

export async function registrarSeguimiento(
  db: Db,
  envioId: number,
  entrada: {
    tipo: EntradaSeguimiento["tipo"];
    detalle?: string | null;
    estadoAnterior?: EstadoEnvio | null;
    estadoNuevo?: EstadoEnvio | null;
  },
  autor: { email: string; nombre: string | null }
): Promise<void> {
  await db.query(
    `INSERT INTO pqrs_seguimiento
       (envio_id, tipo, detalle, estado_anterior, estado_nuevo, autor_email, autor_nombre, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
    [
      envioId,
      entrada.tipo,
      entrada.detalle ?? null,
      entrada.estadoAnterior ?? null,
      entrada.estadoNuevo ?? null,
      autor.email,
      autor.nombre,
    ]
  );
}

export class ErrorPqrs extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}
