import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { DISCIPLINARIO, nombreDeContacto } from "@/lib/dotacion";
import {
  CALIFICACIONES,
  ESTADOS_ABIERTOS,
  ESTADOS_PLAN,
  ORDEN_FOCOS,
  TEXTO_POR_DEFECTO,
  esCalificacion,
  esEstadoPlan,
  nombreFoco,
  planAbierto,
  type DatosDecision,
  type DatosEvaluacion,
  type DatosNuevoPlan,
  type EstadoAbierto,
  type EstadoPlan,
  type EvaluacionPlan,
  type FocoMejora,
  type PlanDisciplinario,
  type PrestadorDePlan,
} from "@/lib/dotacion-disciplinario";
import {
  ErrorDotacion,
  SIN_SESION,
  asegurarTablasDotacion,
  estadosDisciplinarios,
  registrarEnBitacora,
  type Autor,
  type Db,
} from "@/lib/dotacion-db";

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";
const AUTOR_MIGRACION: Autor = { email: "migracion-talentohumano", nombre: null };

function nombreOCorreo(nombre: unknown, correo: unknown): string | null {
  const n = typeof nombre === "string" && nombre.trim() ? nombre.trim() : null;
  if (n) return n;
  const c = typeof correo === "string" ? correo.trim() : "";
  return c && c !== SIN_SESION && c !== AUTOR_MIGRACION.email ? c.split("@")[0] : null;
}

function textoONulo(valor: unknown): string | null {
  const s = valor == null ? "" : String(valor).trim();
  return s || null;
}

function leerFocos(crudo: unknown): FocoMejora[] {
  const lista = String(crudo ?? "").split(",").map((x) => x.trim());
  return ORDEN_FOCOS.filter((f) => lista.includes(f));
}

function leerEstado(valor: unknown): EstadoPlan {
  return esEstadoPlan(valor) ? valor : "periodo_observacion";
}

function etiquetaDisciplinario(estado: string): string {
  return estado in DISCIPLINARIO ? DISCIPLINARIO[estado as keyof typeof DISCIPLINARIO] : "sin proceso";
}

const COLUMNAS_PLAN = `p.id, p.dotacion_id, p.prestador_nombre, d.nombre AS nombre_actual, d.activo AS prestador_activo,
  p.focos, p.otro_foco, p.antecedentes, p.version_prestador, p.estado, p.origen,
  DATE_FORMAT(p.abierto_at, ${FORMATO_UTC}) AS abierto_at, p.creado_por, p.creado_por_nombre,
  p.segundo_llamado_causa, DATE_FORMAT(p.segundo_llamado_at, ${FORMATO_UTC}) AS segundo_llamado_at,
  p.segundo_llamado_por, p.segundo_llamado_por_nombre,
  p.comentario_cierre, DATE_FORMAT(p.cerrado_at, ${FORMATO_UTC}) AS cerrado_at, p.cerrado_por, p.cerrado_por_nombre`;

function mapEvaluacion(r: RowDataPacket): EvaluacionPlan {
  return {
    id: Number(r.id),
    servicio: String(r.servicio ?? ""),
    calificacion: esCalificacion(r.calificacion) ? r.calificacion : "sigue_igual",
    etapa: ESTADOS_ABIERTOS.find((e) => e === r.etapa) ?? null,
    evaluado_at: String(r.evaluado_at),
    evaluado_por_nombre: nombreOCorreo(r.creado_por_nombre, r.creado_por),
  };
}

function mapPlan(r: RowDataPacket, evaluaciones: EvaluacionPlan[]): PlanDisciplinario {
  return {
    id: Number(r.id),
    dotacion_id: Number(r.dotacion_id),
    prestador_nombre: String(r.nombre_actual ?? r.prestador_nombre ?? ""),
    prestador_activo: r.prestador_activo != null && !!Number(r.prestador_activo),
    focos: leerFocos(r.focos),
    otro_foco: textoONulo(r.otro_foco),
    antecedentes: String(r.antecedentes ?? ""),
    version_prestador: String(r.version_prestador ?? ""),
    estado: leerEstado(r.estado),
    abierto_at: String(r.abierto_at),
    abierto_por_nombre: nombreOCorreo(r.creado_por_nombre, r.creado_por),
    segundo_llamado_causa: textoONulo(r.segundo_llamado_causa),
    segundo_llamado_at: r.segundo_llamado_at ? String(r.segundo_llamado_at) : null,
    segundo_llamado_por_nombre: nombreOCorreo(r.segundo_llamado_por_nombre, r.segundo_llamado_por),
    comentario_cierre: textoONulo(r.comentario_cierre),
    cerrado_at: r.cerrado_at ? String(r.cerrado_at) : null,
    cerrado_por_nombre: nombreOCorreo(r.cerrado_por_nombre, r.cerrado_por),
    origen: r.origen === "talentohumano" ? "talentohumano" : "manual",
    evaluaciones,
  };
}

export async function listarPlanes(db: Db, dotacionId?: number): Promise<PlanDisciplinario[]> {
  await asegurarTablasDotacion(db);
  const filtro = dotacionId ? " AND p.dotacion_id = ?" : "";
  const valores = dotacionId ? [dotacionId] : [];
  const [[filas], [filasEvaluacion]] = await Promise.all([
    db.query<RowDataPacket[]>(
      `SELECT ${COLUMNAS_PLAN}
         FROM dotacion_disciplinario_planes p
         LEFT JOIN dotacion_prestadores d ON d.id = p.dotacion_id
        WHERE p.eliminado_at IS NULL${filtro}
        ORDER BY p.creado_at DESC, p.id DESC`,
      valores
    ),
    db.query<RowDataPacket[]>(
      `SELECT e.id, e.plan_id, e.servicio, e.calificacion, e.etapa,
              DATE_FORMAT(e.evaluado_at, ${FORMATO_UTC}) AS evaluado_at, e.creado_por, e.creado_por_nombre
         FROM dotacion_disciplinario_evaluaciones e
         JOIN dotacion_disciplinario_planes p ON p.id = e.plan_id
        WHERE p.eliminado_at IS NULL${filtro}
        ORDER BY e.evaluado_at ASC, e.id ASC`,
      valores
    ),
  ]);
  const porPlan = new Map<number, EvaluacionPlan[]>();
  for (const f of filasEvaluacion) {
    const lista = porPlan.get(Number(f.plan_id)) ?? [];
    lista.push(mapEvaluacion(f));
    porPlan.set(Number(f.plan_id), lista);
  }
  return filas.map((f) => mapPlan(f, porPlan.get(Number(f.id)) ?? []));
}

function textoContacto(valor: unknown): string {
  const s = valor == null ? "" : String(valor).trim();
  return /^(null|undefined)$/i.test(s) ? "" : s;
}

export async function disciplinarioDeContacto(
  db: Db,
  contactId: string
): Promise<{ prestador: PrestadorDePlan | null; planes: PlanDisciplinario[] }> {
  await asegurarTablasDotacion(db);
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT d.id, d.nombre, d.activo, d.disciplinario, c.c_name, c.c_apellidos, c.c_full_name
       FROM dotacion_prestadores d
       LEFT JOIN app_fd_alegra_contacts c ON c.id = d.contact_id
      WHERE d.contact_id = ?
      LIMIT 1`,
    [contactId]
  );
  if (filas.length === 0) return { prestador: null, planes: [] };
  const f = filas[0];
  const planes = await listarPlanes(db, Number(f.id));
  const marca = String(f.disciplinario ?? "");
  const prestador: PrestadorDePlan = {
    id: Number(f.id),
    nombre: String(f.nombre ?? ""),
    nombre_contacto:
      nombreDeContacto({
        nombres: textoContacto(f.c_name),
        apellidos: textoContacto(f.c_apellidos),
        nombreCompleto: textoContacto(f.c_full_name),
      }) || null,
    activo: !!Number(f.activo),
    marca_a_mano: planes.length === 0 && marca in DISCIPLINARIO ? (marca as keyof typeof DISCIPLINARIO) : "",
  };
  return { prestador, planes };
}

async function planBloqueado(db: Db, planId: number): Promise<{ dotacionId: number; estado: EstadoPlan }> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT dotacion_id, estado FROM dotacion_disciplinario_planes
      WHERE id = ? AND eliminado_at IS NULL
      FOR UPDATE`,
    [planId]
  );
  if (filas.length === 0) throw new ErrorDotacion("Ese plan ya no está. Actualiza la página.", 404);
  return { dotacionId: Number(filas[0].dotacion_id), estado: leerEstado(filas[0].estado) };
}

async function sincronizarDisciplinario(db: Db, dotacionId: number, autor: Autor): Promise<void> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT disciplinario FROM dotacion_prestadores WHERE id = ?`,
    [dotacionId]
  );
  if (filas.length === 0) return;
  const antes = String(filas[0].disciplinario ?? "");
  const ahora = (await estadosDisciplinarios(db, [dotacionId])).get(dotacionId)?.estado ?? "";
  if (antes === ahora) return;
  await db.query(`UPDATE dotacion_prestadores SET disciplinario = ? WHERE id = ?`, [ahora, dotacionId]);
  await registrarEnBitacora(
    db, dotacionId, "disciplinario",
    `Estado disciplinario: ${etiquetaDisciplinario(antes)} → ${etiquetaDisciplinario(ahora)}`, autor
  );
}

async function insertarEvaluacion(
  db: Db,
  planId: number,
  datos: DatosEvaluacion,
  etapa: EstadoAbierto,
  autor: Autor
): Promise<void> {
  await db.query(
    `INSERT INTO dotacion_disciplinario_evaluaciones
       (plan_id, servicio, calificacion, etapa, evaluado_at, creado_por, creado_por_nombre)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?)`,
    [planId, datos.servicio, datos.calificacion, etapa, autor.email, autor.nombre]
  );
}

export async function crearPlan(db: Db, datos: DatosNuevoPlan, autor: Autor): Promise<number> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT nombre FROM dotacion_prestadores WHERE id = ? FOR UPDATE`,
    [datos.dotacionId]
  );
  if (filas.length === 0) throw new ErrorDotacion("Ese prestador ya no está en la dotación. Actualiza la página.", 404);
  const nombre = String(filas[0].nombre ?? "").slice(0, 255);
  const [abiertos] = await db.query<RowDataPacket[]>(
    `SELECT estado FROM dotacion_disciplinario_planes
      WHERE dotacion_id = ? AND eliminado_at IS NULL AND estado IN (?)
      LIMIT 1`,
    [datos.dotacionId, [...ESTADOS_ABIERTOS]]
  );
  if (abiertos.length > 0) {
    throw new ErrorDotacion(
      `${nombre} ya tiene un plan abierto (${ESTADOS_PLAN[leerEstado(abiertos[0].estado)].toLowerCase()}). Ábrelo para registrar la evaluación.`,
      409
    );
  }
  const [resultado] = await db.query<ResultSetHeader>(
    `INSERT INTO dotacion_disciplinario_planes
       (dotacion_id, prestador_nombre, focos, otro_foco, antecedentes, version_prestador, estado, abierto_at,
        creado_at, creado_por, creado_por_nombre)
     VALUES (?, ?, ?, ?, ?, ?, 'periodo_observacion', UTC_TIMESTAMP(), UTC_TIMESTAMP(), ?, ?)`,
    [
      datos.dotacionId, nombre, datos.focos.join(","), datos.otroFoco, datos.antecedentes, datos.versionPrestador,
      autor.email, autor.nombre,
    ]
  );
  const focos = datos.focos.map((f) => nombreFoco(f, datos.otroFoco)).join(", ");
  await registrarEnBitacora(
    db, datos.dotacionId, "plan-abrir", `Plan disciplinario #${resultado.insertId} abierto. Focos: ${focos}`, autor
  );
  await sincronizarDisciplinario(db, datos.dotacionId, autor);
  return resultado.insertId;
}

export async function registrarEvaluacion(
  db: Db,
  planId: number,
  datos: DatosEvaluacion,
  autor: Autor
): Promise<void> {
  const plan = await planBloqueado(db, planId);
  if (!planAbierto(plan.estado)) {
    throw new ErrorDotacion(
      `Ese plan ya terminó (${ESTADOS_PLAN[plan.estado].toLowerCase()}): no admite más evaluaciones.`,
      409
    );
  }
  await insertarEvaluacion(db, planId, datos, plan.estado, autor);
  await db.query(
    `UPDATE dotacion_disciplinario_planes SET actualizado_at = UTC_TIMESTAMP(), actualizado_por = ? WHERE id = ?`,
    [autor.email, planId]
  );
  await registrarEnBitacora(
    db, plan.dotacionId, "plan-evaluar",
    `Plan #${planId}: «${datos.servicio}» — ${CALIFICACIONES[datos.calificacion]}`, autor
  );
}

export async function decidirPlan(db: Db, planId: number, datos: DatosDecision, autor: Autor): Promise<void> {
  const plan = await planBloqueado(db, planId);
  if (plan.estado !== datos.desde) {
    throw new ErrorDotacion(
      `El plan cambió mientras lo veías: ahora está en «${ESTADOS_PLAN[plan.estado]}». Actualiza la página.`,
      409
    );
  }
  if (datos.servicio) {
    await insertarEvaluacion(db, planId, { servicio: datos.servicio, calificacion: datos.calificacion }, datos.desde, autor);
  }
  const texto = datos.texto || TEXTO_POR_DEFECTO[datos.estado];
  if (datos.estado === "segundo_llamado") {
    await db.query(
      `UPDATE dotacion_disciplinario_planes
          SET estado = 'segundo_llamado', segundo_llamado_causa = ?, segundo_llamado_at = UTC_TIMESTAMP(),
              segundo_llamado_por = ?, segundo_llamado_por_nombre = ?,
              actualizado_at = UTC_TIMESTAMP(), actualizado_por = ?
        WHERE id = ?`,
      [texto, autor.email, autor.nombre, autor.email, planId]
    );
  } else {
    await db.query(
      `UPDATE dotacion_disciplinario_planes
          SET estado = ?, comentario_cierre = ?, cerrado_at = UTC_TIMESTAMP(), cerrado_por = ?, cerrado_por_nombre = ?,
              actualizado_at = UTC_TIMESTAMP(), actualizado_por = ?
        WHERE id = ?`,
      [datos.estado, texto, autor.email, autor.nombre, autor.email, planId]
    );
  }
  const evaluacion = datos.servicio ? ` tras «${datos.servicio}» (${CALIFICACIONES[datos.calificacion]})` : "";
  await registrarEnBitacora(
    db, plan.dotacionId, "plan-decidir",
    `Plan #${planId}: ${ESTADOS_PLAN[datos.desde]} → ${ESTADOS_PLAN[datos.estado]}${evaluacion}`, autor
  );
  await sincronizarDisciplinario(db, plan.dotacionId, autor);
}

export async function eliminarPlan(db: Db, planId: number, autor: Autor): Promise<void> {
  const plan = await planBloqueado(db, planId);
  await db.query(
    `UPDATE dotacion_disciplinario_planes
        SET eliminado_at = UTC_TIMESTAMP(), eliminado_por = ?, eliminado_por_nombre = ?
      WHERE id = ?`,
    [autor.email, autor.nombre, planId]
  );
  await registrarEnBitacora(
    db, plan.dotacionId, "plan-eliminar", `Plan #${planId} eliminado (${ESTADOS_PLAN[plan.estado]})`, autor
  );
  await sincronizarDisciplinario(db, plan.dotacionId, autor);
}

export async function quitarMarcaDisciplinaria(db: Db, dotacionId: number, autor: Autor): Promise<void> {
  const [filas] = await db.query<RowDataPacket[]>(
    `SELECT disciplinario FROM dotacion_prestadores WHERE id = ? FOR UPDATE`,
    [dotacionId]
  );
  if (filas.length === 0) throw new ErrorDotacion("Ese prestador ya no está en la dotación. Actualiza la página.", 404);
  const marca = String(filas[0].disciplinario ?? "");
  if (!marca) return;
  const [planes] = await db.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM dotacion_disciplinario_planes WHERE dotacion_id = ? AND eliminado_at IS NULL`,
    [dotacionId]
  );
  if (Number(planes[0].n) > 0) {
    throw new ErrorDotacion("Su estado disciplinario ya lo lleva un plan: ábrelo en la pestaña Disciplinario.", 409);
  }
  await db.query(`UPDATE dotacion_prestadores SET disciplinario = '' WHERE id = ?`, [dotacionId]);
  await registrarEnBitacora(
    db, dotacionId, "disciplinario", `Se quitó la marca puesta a mano: ${etiquetaDisciplinario(marca)}`, autor
  );
}

export interface PlanTalentoHumano {
  id: string;
  prestadorId?: string;
  prestadorNombre?: string;
  focosMejora?: unknown[];
  antecedentes?: string;
  versionPrestador?: string;
  fechaApertura?: string;
  estado?: string;
  evaluaciones?: { servicio?: unknown; calificacion?: unknown; fecha?: unknown }[];
  comentarioCierre?: string;
  segundoLlamadoCausa?: string;
  createdAt?: string;
  updatedAt?: string;
  [otro: string]: unknown;
}

export interface ResultadoImportacionPlanes {
  leidos: number;
  sinDotacion: number;
  nuevos: number;
  actualizados: number;
  conservados: number;
  evaluaciones: number;
}

function fechaSql(valor: unknown): string | null {
  if (typeof valor !== "string" || !valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 19).replace("T", " ");
}

function focosDeTalentoHumano(lista: unknown): { focos: FocoMejora[]; otro: string | null } {
  const claves = new Set<string>();
  let otro: string | null = null;
  for (const valor of Array.isArray(lista) ? lista : []) {
    const texto = String(valor ?? "").trim();
    if (texto.startsWith("otro:")) {
      claves.add("otro");
      otro = texto.slice(5).replace(/\s+/g, " ").trim().slice(0, 255) || otro;
    } else {
      claves.add(texto);
    }
  }
  return { focos: ORDEN_FOCOS.filter((f) => claves.has(f)), otro: claves.has("otro") ? otro : null };
}

export async function importarPlanesDeTalentoHumano(
  db: Db,
  origen: PlanTalentoHumano[],
  opciones: { simular?: boolean } = {}
): Promise<ResultadoImportacionPlanes> {
  const resultado: ResultadoImportacionPlanes = {
    leidos: origen.length, sinDotacion: 0, nuevos: 0, actualizados: 0, conservados: 0, evaluaciones: 0,
  };
  const [prestadores] = await db.query<RowDataPacket[]>(
    `SELECT id, origen_id, nombre FROM dotacion_prestadores WHERE origen = 'talentohumano'`
  );
  const prestadorPorOrigen = new Map(prestadores.map((f) => [String(f.origen_id), { id: Number(f.id), nombre: String(f.nombre) }]));
  const [existentes] = await db.query<RowDataPacket[]>(
    `SELECT id, origen_id, actualizado_por, eliminado_at FROM dotacion_disciplinario_planes WHERE origen = 'talentohumano'`
  );
  const planPorOrigen = new Map(existentes.map((f) => [String(f.origen_id), f]));
  const ahora = fechaSql(new Date().toISOString()) as string;
  const tocados = new Set<number>();

  for (const p of origen) {
    const prestador = p?.id ? prestadorPorOrigen.get(String(p.prestadorId ?? "")) : undefined;
    if (!prestador) {
      resultado.sinDotacion += 1;
      continue;
    }
    const existente = planPorOrigen.get(String(p.id));
    if (
      existente &&
      (existente.eliminado_at != null || (existente.actualizado_por && existente.actualizado_por !== AUTOR_MIGRACION.email))
    ) {
      resultado.conservados += 1;
      continue;
    }
    const { focos, otro } = focosDeTalentoHumano(p.focosMejora);
    const estado = leerEstado(p.estado);
    const abierto = fechaSql(p.fechaApertura) ?? fechaSql(p.createdAt) ?? fechaSql(p.updatedAt) ?? ahora;
    const creado = fechaSql(p.createdAt) ?? abierto;
    const cerrado = planAbierto(estado) ? null : fechaSql(p.updatedAt) ?? abierto;
    const evaluaciones = (Array.isArray(p.evaluaciones) ? p.evaluaciones : [])
      .map((e) => ({
        servicio: String(e?.servicio ?? "").replace(/\s+/g, " ").trim().slice(0, 255),
        calificacion: esCalificacion(e?.calificacion) ? e.calificacion : null,
        fecha: fechaSql(e?.fecha) ?? abierto,
      }))
      .filter((e) => e.calificacion !== null);
    resultado.evaluaciones += evaluaciones.length;
    if (existente) resultado.actualizados += 1;
    else resultado.nuevos += 1;
    if (opciones.simular) continue;

    const campos = [
      prestador.id, String(p.prestadorNombre || prestador.nombre).slice(0, 255), focos.join(","), otro,
      String(p.antecedentes ?? "").trim(), String(p.versionPrestador ?? "").trim(), estado, abierto,
      textoONulo(p.segundoLlamadoCausa), textoONulo(p.comentarioCierre), cerrado, creado, JSON.stringify(p),
    ];
    let planId: number;
    if (existente) {
      planId = Number(existente.id);
      await db.query(
        `UPDATE dotacion_disciplinario_planes
            SET dotacion_id = ?, prestador_nombre = ?, focos = ?, otro_foco = ?, antecedentes = ?, version_prestador = ?,
                estado = ?, abierto_at = ?, segundo_llamado_causa = ?, comentario_cierre = ?, cerrado_at = ?,
                creado_at = ?, origen_json = ?, actualizado_at = UTC_TIMESTAMP(), actualizado_por = ?
          WHERE id = ?`,
        [...campos, AUTOR_MIGRACION.email, planId]
      );
      await db.query(
        `DELETE FROM dotacion_disciplinario_evaluaciones WHERE plan_id = ? AND origen = 'talentohumano'`,
        [planId]
      );
    } else {
      const [insertado] = await db.query<ResultSetHeader>(
        `INSERT INTO dotacion_disciplinario_planes
           (dotacion_id, prestador_nombre, focos, otro_foco, antecedentes, version_prestador, estado, abierto_at,
            segundo_llamado_causa, comentario_cierre, cerrado_at, creado_at, origen_json, creado_por, origen, origen_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'talentohumano', ?)`,
        [...campos, AUTOR_MIGRACION.email, String(p.id)]
      );
      planId = insertado.insertId;
    }
    for (const e of evaluaciones) {
      await db.query(
        `INSERT INTO dotacion_disciplinario_evaluaciones
           (plan_id, servicio, calificacion, etapa, evaluado_at, creado_por, origen)
         VALUES (?, ?, ?, NULL, ?, ?, 'talentohumano')`,
        [planId, e.servicio, e.calificacion, e.fecha, AUTOR_MIGRACION.email]
      );
    }
    tocados.add(prestador.id);
  }

  if (!opciones.simular) {
    for (const id of tocados) await sincronizarDisciplinario(db, id, AUTOR_MIGRACION);
  }
  return resultado;
}
