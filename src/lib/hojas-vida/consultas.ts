import type { Pool, PoolConnection } from "mysql2/promise";
import { FORMATO_UTC } from "../pqrs/esquema";
import { ErrorPqrs } from "../pqrs/consultas";
import {
  esAnchoHv,
  esEstiloTextoFijo,
  esPrellenadoHv,
  esTipoCampoHv,
  LIMITES_HV,
  type CampoHv,
  type EnvioHv,
  type FormularioHv,
  type RespuestaHv,
} from "./tipos";
import { claveNueva, type FormularioHvEntrada } from "./validar";

type Db = Pool | PoolConnection;

function lista(raw: unknown): string[] {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function aCampo(r: any): CampoHv {
  return {
    id: Number(r.id),
    clave: r.clave,
    tipo: esTipoCampoHv(r.tipo) ? r.tipo : "texto",
    etiqueta: r.etiqueta,
    ayuda: r.ayuda ?? null,
    placeholder: r.placeholder ?? null,
    opciones: lista(r.opciones),
    requerido: Boolean(r.requerido),
    ancho: esAnchoHv(r.ancho) ? r.ancho : "completo",
    prellenar: esPrellenadoHv(r.prellenar) ? r.prellenar : null,
    bloqueado: Boolean(r.bloqueado),
    estilo: esEstiloTextoFijo(r.estilo) ? r.estilo : null,
    maxFotos: Math.min(Math.max(Number(r.max_fotos) || 1, 1), LIMITES_HV.fotosPorCampo),
    activo: Boolean(r.activo),
    orden: Number(r.orden),
  };
}

export async function cargarFormulariosHv(db: Db, soloId?: number): Promise<FormularioHv[]> {
  const [filas] = await db.query(
    `SELECT f.*, DATE_FORMAT(f.updated_at, ${FORMATO_UTC}) AS updated_at_utc,
            (SELECT COUNT(*) FROM hv_envios e WHERE e.formulario_id = f.id) AS total_envios
     FROM hv_formularios f
     ${soloId ? "WHERE f.id = ?" : ""}
     ORDER BY f.orden ASC, f.id ASC`,
    soloId ? [soloId] : []
  );
  const formularios = filas as any[];
  if (formularios.length === 0) return [];

  const [campos] = await db.query(
    `SELECT * FROM hv_campos WHERE formulario_id IN (?) ORDER BY orden ASC, id ASC`,
    [formularios.map((f) => f.id)]
  );
  const porFormulario = new Map<number, CampoHv[]>();
  for (const c of campos as any[]) {
    const l = porFormulario.get(Number(c.formulario_id)) ?? [];
    l.push(aCampo(c));
    porFormulario.set(Number(c.formulario_id), l);
  }

  return formularios.map((f) => ({
    id: Number(f.id),
    clave: f.clave,
    titulo: f.titulo,
    descripcion: f.descripcion ?? null,
    logoIzquierdo: f.logo_izquierdo ?? null,
    logoDerecho: f.logo_derecho ?? null,
    activo: Boolean(f.activo),
    orden: Number(f.orden),
    campos: porFormulario.get(Number(f.id)) ?? [],
    totalEnvios: Number(f.total_envios ?? 0),
    updatedAt: f.updated_at_utc ?? null,
  }));
}

export async function guardarFormularioHv(
  conn: PoolConnection,
  d: FormularioHvEntrada,
  actor: string,
  formularioId: number | null
): Promise<number> {
  let id = formularioId;

  if (id === null) {
    const [existentes] = await conn.query(`SELECT clave FROM hv_formularios`);
    const ocupadas = new Set((existentes as any[]).map((r) => r.clave as string));
    const [maxOrden] = await conn.query(`SELECT COALESCE(MAX(orden), -1) + 1 AS siguiente FROM hv_formularios`);
    const [res] = await conn.query(
      `INSERT INTO hv_formularios
         (clave, titulo, descripcion, logo_izquierdo, logo_derecho, activo, orden,
          created_at, updated_at, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP(), ?, ?)`,
      [
        claveNueva(d.titulo, ocupadas),
        d.titulo,
        d.descripcion,
        d.logoIzquierdo,
        d.logoDerecho,
        d.activo ? 1 : 0,
        Number((maxOrden as any[])[0]?.siguiente ?? 0),
        actor,
        actor,
      ]
    );
    id = (res as { insertId: number }).insertId;
  } else {
    await conn.query(
      `UPDATE hv_formularios
       SET titulo = ?, descripcion = ?, logo_izquierdo = ?, logo_derecho = ?, activo = ?,
           updated_at = UTC_TIMESTAMP(), updated_by = ?
       WHERE id = ?`,
      [d.titulo, d.descripcion, d.logoIzquierdo, d.logoDerecho, d.activo ? 1 : 0, actor, id]
    );
  }

  const [actuales] = await conn.query(`SELECT id, clave FROM hv_campos WHERE formulario_id = ?`, [id]);
  const idsActuales = new Set((actuales as any[]).map((r) => Number(r.id)));
  const idsQueQuedan = new Set(d.campos.map((c) => c.id).filter((x): x is number => x !== null));
  for (const campoId of idsQueQuedan) {
    if (!idsActuales.has(campoId)) throw new ErrorPqrs("Uno de los campos no pertenece a este formulario.", 400);
  }

  const aBorrar = [...idsActuales].filter((x) => !idsQueQuedan.has(x));
  if (aBorrar.length > 0) await conn.query(`DELETE FROM hv_campos WHERE formulario_id = ? AND id IN (?)`, [id, aBorrar]);

  const ocupadas = new Set((actuales as any[]).filter((r) => idsQueQuedan.has(Number(r.id))).map((r) => r.clave as string));

  for (const [orden, c] of d.campos.entries()) {
    const valores = [
      c.tipo,
      c.etiqueta,
      c.ayuda,
      c.placeholder,
      c.opciones.length ? JSON.stringify(c.opciones) : null,
      c.requerido ? 1 : 0,
      c.ancho,
      c.prellenar,
      c.bloqueado ? 1 : 0,
      c.estilo,
      c.maxFotos,
      c.activo ? 1 : 0,
      orden,
    ];
    if (c.id !== null) {
      await conn.query(
        `UPDATE hv_campos
         SET tipo = ?, etiqueta = ?, ayuda = ?, placeholder = ?, opciones = ?, requerido = ?, ancho = ?,
             prellenar = ?, bloqueado = ?, estilo = ?, max_fotos = ?, activo = ?, orden = ?, updated_at = UTC_TIMESTAMP()
         WHERE id = ? AND formulario_id = ?`,
        [...valores, c.id, id]
      );
    } else {
      await conn.query(
        `INSERT INTO hv_campos
           (tipo, etiqueta, ayuda, placeholder, opciones, requerido, ancho, prellenar, bloqueado, estilo,
            max_fotos, activo, orden, formulario_id, clave, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [...valores, id, claveNueva(c.etiqueta, ocupadas)]
      );
    }
  }

  return id;
}

export interface FiltrosEnviosHv {
  formularioId: number | null;
  q: string;
  desde: string | null;
  hasta: string | null;
}

export const MAX_ENVIOS_HV = 300;

function aEnvio(r: any): EnvioHv {
  let respuestas: RespuestaHv[] = [];
  try {
    const v = JSON.parse(r.respuestas ?? "[]");
    if (Array.isArray(v)) respuestas = v;
  } catch {
    respuestas = [];
  }
  return {
    id: Number(r.id),
    formularioId: Number(r.formulario_id),
    formularioTitulo: r.formulario_titulo,
    cot: r.cot,
    cliente: r.cliente ?? null,
    contactoNombre: r.contacto_nombre ?? null,
    contactoEmail: r.contacto_email ?? null,
    archivoNombre: r.archivo_nombre ?? null,
    archivoUrl: r.archivo_url ?? null,
    respuestas,
    createdAt: r.created_at_utc,
    updatedAt: r.updated_at_utc ?? null,
  };
}

export async function cargarEnviosHv(db: Db, f: FiltrosEnviosHv): Promise<EnvioHv[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.formularioId) {
    where.push(`formulario_id = ?`);
    params.push(f.formularioId);
  }
  if (f.desde) {
    where.push(`created_at >= CONVERT_TZ(?, '-05:00', '+00:00')`);
    params.push(`${f.desde} 00:00:00`);
  }
  if (f.hasta) {
    where.push(`created_at < CONVERT_TZ(DATE_ADD(?, INTERVAL 1 DAY), '-05:00', '+00:00')`);
    params.push(`${f.hasta} 00:00:00`);
  }
  if (f.q) {
    where.push(`(cot LIKE ? OR cliente LIKE ? OR contacto_nombre LIKE ? OR contacto_email LIKE ?)`);
    const like = `%${f.q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
    params.push(like, like, like, like);
  }
  const [filas] = await db.query(
    `SELECT *, DATE_FORMAT(created_at, ${FORMATO_UTC}) AS created_at_utc, DATE_FORMAT(updated_at, ${FORMATO_UTC}) AS updated_at_utc
     FROM hv_envios
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY updated_at DESC, id DESC
     LIMIT ${MAX_ENVIOS_HV}`,
    params
  );
  return (filas as any[]).map(aEnvio);
}
