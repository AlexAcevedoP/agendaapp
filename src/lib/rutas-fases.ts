import {
  ConflictoRuta,
  derivarEstadoParada,
  esClaveDiligencia,
  faseAplica,
  faltantesDeChequeo,
  normalizarTelefono,
  referenciaDeParada,
  texto,
  type ChequeoRecogida,
  type ClaseParada,
  type EstadoFase,
  type EstadoParada,
  type Fase,
  type TipoParada,
} from "@/lib/rutas";

export class RutaNoEncontrada extends Error {
  readonly status = 404;
}

export class SolicitudInvalida extends Error {
  readonly status = 400;
}

export function statusDeError(e: unknown): number | null {
  const s = (e as { status?: unknown })?.status;
  return typeof s === "number" && s >= 400 && s < 500 ? s : null;
}

export function esChoqueDeConcurrencia(e: unknown): boolean {
  const err = e as { errno?: number; code?: string };
  return err?.errno === 1213 || err?.errno === 1205 || err?.code === "ER_LOCK_DEADLOCK" || err?.code === "ER_LOCK_WAIT_TIMEOUT";
}

export const MENSAJE_CHOQUE = "Otro cambio en esta ruta se estaba guardando al mismo tiempo. Intenta de nuevo.";

export const TIPOS_EVIDENCIA = ["foto", "firma"] as const;
export type TipoEvidencia = (typeof TIPOS_EVIDENCIA)[number];

export interface EvidenciaInput {
  tipo: TipoEvidencia;
  url: string;
  path: string;
  contentType: string | null;
  bytes: number | null;
  capturadaAt?: Date | null;
}

export interface EvidenciaRuta {
  id: number;
  parada_id: number;
  cot_id: string;
  fase: Fase;
  tipo: TipoEvidencia;
  url: string;
  created_at: string;
  capturada_at: string | null;
  created_by: string | null;
  anulada: boolean;
}

export interface EntradaBitacora {
  id: number;
  parada_id: number | null;
  cot_id: string | null;
  accion: string;
  detalle: string | null;
  actor: string;
  actor_nombre: string | null;
  created_at: string;
}

export interface RegistroFase {
  resultado: "hecha" | "novedad";
  persona: string | null;
  telefono: string | null;
  notas: string | null;
  detalle: ChequeoRecogida[] | null;
  evidencias: EvidenciaInput[];
}

export interface Actor {
  id: string;
  nombre: string | null;
}

export function horaDeFirma(raw: unknown, ahora: Date = new Date()): Date {
  const texto = typeof raw === "string" ? raw.trim() : "";
  const valido = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(texto);
  const t = valido ? Date.parse(texto) : NaN;
  if (!Number.isFinite(t)) return ahora;
  if (t > ahora.getTime() + 5 * 60 * 1000 || t < ahora.getTime() - 24 * 60 * 60 * 1000) return ahora;
  return new Date(t);
}

export function aDatetimeUtc(fecha: Date): string {
  return fecha.toISOString().slice(0, 19).replace("T", " ");
}

export const MAX_FOTOS_POR_FASE = 6;
export const MAX_LINEAS_CHEQUEO = 40;

const URL_EVIDENCIA = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/[A-Za-z0-9._-]+\/o\/Rutas%2F/;

export function esUrlEvidencia(url: string): boolean {
  return URL_EVIDENCIA.test(url);
}

export interface RegistroFaseCrudo {
  resultado: unknown;
  persona: unknown;
  telefono: unknown;
  notas: unknown;
  detalle: unknown;
  fotos: number;
  firma: boolean;
}

export function leerConteo(raw: unknown): { error: string } | { conteo: Array<{ reservaId: string; recogido: number }> } {
  if (raw === undefined || raw === null || raw === "") return { conteo: [] };
  let data: unknown;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return { error: "El conteo de equipo no se pudo leer" };
  }
  if (!Array.isArray(data) || data.length > MAX_LINEAS_CHEQUEO) return { error: "El conteo de equipo no se pudo leer" };
  const conteo: Array<{ reservaId: string; recogido: number }> = [];
  for (const d of data) {
    const reservaId = texto((d as any)?.reservaId, 200);
    const recogido = Number((d as any)?.recogido);
    if (!reservaId || !Number.isInteger(recogido) || recogido < 0) {
      return { error: "Las cantidades recogidas deben ser números enteros" };
    }
    if (conteo.some((c) => c.reservaId === reservaId)) return { error: "El conteo trae un equipo repetido" };
    conteo.push({ reservaId, recogido });
  }
  return { conteo };
}

export function armarChequeo(
  equipos: Array<{ reservaId: string; nombre: string; cantidad: number; estado: string }>,
  conteo: Array<{ reservaId: string; recogido: number }>
): { error: string } | { chequeo: ChequeoRecogida[] } {
  const porReserva = new Map<string, number>();
  for (const c of conteo) {
    if (porReserva.has(c.reservaId)) return { error: "El conteo trae un equipo repetido" };
    porReserva.set(c.reservaId, c.recogido);
  }
  const conocidos = new Set(equipos.map((e) => e.reservaId));
  if ([...porReserva.keys()].some((id) => !conocidos.has(id))) {
    return { error: "El conteo trae un equipo que no es de este servicio" };
  }
  const chequeo: ChequeoRecogida[] = [];
  for (const e of equipos.filter((e) => e.estado === "entregada" || e.estado === "confirmada")) {
    const esperado = Math.max(0, Math.round(e.cantidad));
    const recogido = porReserva.get(e.reservaId) ?? esperado;
    if (!Number.isInteger(recogido) || recogido < 0) {
      return { error: "Las cantidades recogidas deben ser números enteros" };
    }
    if (recogido > esperado) return { error: `No se pueden recoger más ${e.nombre} de los que salieron` };
    chequeo.push({ reservaId: e.reservaId, nombre: e.nombre, esperado, recogido });
  }
  return { chequeo };
}

export function validarRegistroFase(
  crudo: RegistroFaseCrudo,
  detalle: ChequeoRecogida[] | null,
  fase: Fase
): { error: string } | { data: Omit<RegistroFase, "evidencias"> } {
  const resultado = crudo.resultado === undefined || crudo.resultado === null || crudo.resultado === ""
    ? "hecha"
    : String(crudo.resultado);
  if (resultado !== "hecha" && resultado !== "novedad") {
    return { error: "resultado debe ser 'hecha' o 'novedad'" };
  }
  if (fase !== "recogida" && detalle) return { error: "El conteo de equipo solo aplica a la recogida" };
  if (crudo.fotos > MAX_FOTOS_POR_FASE) return { error: `Máximo ${MAX_FOTOS_POR_FASE} fotos por ${fase}` };

  const persona = texto(crudo.persona, 255);
  const notas = texto(crudo.notas, 2000);
  const telefono = normalizarTelefono(crudo.telefono);
  if (telefono === false) {
    return { error: "Revisa el teléfono: escribe solo el número, de 7 a 15 dígitos" };
  }

  const conNovedad = resultado === "novedad" || faltantesDeChequeo(detalle).length > 0;
  if (conNovedad && !notas) {
    return { error: "Cuenta en una nota qué pasó: la fase quedó con novedad" };
  }
  if (!conNovedad && fase === "entrega" && crudo.fotos === 0 && !crudo.firma && !notas) {
    return { error: "Sin foto ni firma, deja una nota que explique cómo se confirmó" };
  }

  return { data: { resultado, persona, telefono, notas, detalle } };
}

const COLUMNAS: Record<
  Fase,
  { estado: string; at: string; persona: string; telefono: string; notas: string; por: string }
> = {
  entrega: {
    estado: "entrega_estado",
    at: "entrega_at",
    persona: "entrega_recibe",
    telefono: "entrega_telefono",
    notas: "entrega_notas",
    por: "entrega_por",
  },
  recogida: {
    estado: "recogida_estado",
    at: "recogida_at",
    persona: "recogida_entrega",
    telefono: "recogida_telefono",
    notas: "recogida_notas",
    por: "recogida_por",
  },
};

const ETIQUETA: Record<Fase, string> = { entrega: "La entrega", recogida: "La recogida" };

interface ContextoFase {
  ruta: { id: number; estado: string };
  parada: {
    id: number;
    cot_id: string;
    clase: ClaseParada;
    ref: string;
    tipo: TipoParada;
    estado: EstadoParada;
    entrega_estado: EstadoFase;
    recogida_estado: EstadoFase;
  };
}

async function bloquearParada(conn: any, rutaId: number, cot: string, fase: Fase): Promise<ContextoFase> {
  const [rutas] = await conn.query(
    `SELECT id, estado, estado_pago, corte_id FROM rutas WHERE id = ? FOR UPDATE`,
    [rutaId]
  );
  const ruta = (rutas as any[])[0];
  if (!ruta) throw new RutaNoEncontrada("Ruta no encontrada");
  if (ruta.estado_pago !== "pendiente" || ruta.corte_id != null) {
    throw new ConflictoRuta("Esta ruta ya está en una cuenta de cobro aprobada y no admite cambios");
  }
  if (ruta.estado === "cancelada") {
    throw new ConflictoRuta("La ruta está cancelada");
  }

  const [paradas] = await conn.query(
    `SELECT id, cot_id, clase, descripcion, tipo, estado, entrega_estado, recogida_estado
     FROM rutas_paradas WHERE ruta_id = ? AND cot_id = ? FOR UPDATE`,
    [rutaId, cot]
  );
  const parada = (paradas as any[])[0];
  if (!parada) {
    throw new RutaNoEncontrada(
      esClaveDiligencia(cot) ? "Esa diligencia ya no está en la ruta" : `El servicio ${cot} no pertenece a esta ruta`
    );
  }

  const clase: ClaseParada = parada.clase === "diligencia" ? "diligencia" : "servicio";
  const ref = referenciaDeParada(parada);

  if (!faseAplica(parada.tipo, fase)) {
    throw new ConflictoRuta(
      clase === "diligencia"
        ? `En ${ref} no hay nada que ${fase === "entrega" ? "entregar" : "recoger"}`
        : fase === "entrega"
          ? `En ${ref} esta ruta solo recoge: la entrega la hace otra ruta`
          : `En ${ref} esta ruta solo entrega: la recogida la hace otra ruta`
    );
  }

  return {
    ruta: { id: Number(ruta.id), estado: String(ruta.estado) },
    parada: {
      id: Number(parada.id),
      cot_id: String(parada.cot_id),
      clase,
      ref,
      tipo: parada.tipo,
      estado: parada.estado,
      entrega_estado: parada.entrega_estado,
      recogida_estado: parada.recogida_estado,
    },
  };
}

export async function registrarBitacora(
  conn: any,
  e: {
    rutaId: number;
    paradaId?: number | null;
    cot?: string | null;
    accion: string;
    detalle?: string | null;
    actor: Actor;
  }
): Promise<void> {
  await conn.query(
    `INSERT INTO rutas_bitacora (ruta_id, parada_id, cot_id, accion, detalle, actor, actor_nombre, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
    [
      e.rutaId,
      e.paradaId ?? null,
      e.cot ?? null,
      e.accion.slice(0, 60),
      e.detalle ? e.detalle.slice(0, 2000) : null,
      e.actor.id.slice(0, 255),
      e.actor.nombre ? e.actor.nombre.slice(0, 255) : null,
    ]
  );
}

function resumenRegistro(fase: Fase, estado: EstadoFase, r: RegistroFase): string {
  const partes: string[] = [];
  if (r.persona) partes.push(fase === "entrega" ? `Recibió: ${r.persona}` : `Entregó: ${r.persona}`);
  if (r.telefono) partes.push(`Tel.: ${r.telefono}`);
  const fotos = r.evidencias.filter((e) => e.tipo === "foto").length;
  const firma = r.evidencias.some((e) => e.tipo === "firma");
  if (fotos) partes.push(`${fotos} foto${fotos === 1 ? "" : "s"}`);
  if (firma) partes.push("con firma");
  const faltan = faltantesDeChequeo(r.detalle);
  if (faltan.length) {
    partes.push(`Faltó: ${faltan.map((f) => `${f.esperado - f.recogido} × ${f.nombre}`).join(", ")}`);
  }
  if (estado === "novedad" && r.notas) partes.push(`Novedad: ${r.notas}`);
  else if (r.notas) partes.push(r.notas);
  return partes.join(" · ");
}

export async function registrarFase(
  conn: any,
  rutaId: number,
  cot: string,
  fase: Fase,
  registro: RegistroFase,
  actor: Actor
): Promise<void> {
  const { ruta, parada } = await bloquearParada(conn, rutaId, cot, fase);

  if (parada.estado === "cancelada") {
    throw new ConflictoRuta(`Marcaron ${parada.ref} como "no se pudo". Deshaz eso antes de registrar la ${fase}.`);
  }
  if (parada[COLUMNAS[fase].estado as "entrega_estado" | "recogida_estado"] !== "pendiente") {
    throw new ConflictoRuta(`${ETIQUETA[fase]} de ${parada.ref} ya está registrada`);
  }
  if (fase === "recogida" && parada.tipo === "entrega_recogida" && parada.entrega_estado === "pendiente") {
    throw new ConflictoRuta(`Primero registra la entrega de ${parada.ref}`);
  }
  if (parada.clase === "diligencia" && registro.detalle) {
    throw new SolicitudInvalida("Una diligencia no lleva equipo: no hay nada que contar");
  }

  const estado: EstadoFase =
    registro.resultado === "novedad" || faltantesDeChequeo(registro.detalle).length > 0 ? "novedad" : "hecha";

  const entrega = fase === "entrega" ? estado : parada.entrega_estado;
  const recogida = fase === "recogida" ? estado : parada.recogida_estado;
  const estadoParada = derivarEstadoParada(parada.tipo, entrega, recogida, parada.estado);

  const c = COLUMNAS[fase];
  const extra = fase === "recogida" ? ", recogida_detalle = ?" : "";
  const valores: any[] = [estado, registro.persona, registro.telefono, registro.notas, actor.id, estadoParada];
  if (fase === "recogida") valores.push(registro.detalle ? JSON.stringify(registro.detalle) : null);
  valores.push(parada.id);

  const [res]: any = await conn.query(
    `UPDATE rutas_paradas
     SET ${c.estado} = ?, ${c.at} = UTC_TIMESTAMP(), ${c.persona} = ?, ${c.telefono} = ?, ${c.notas} = ?,
         ${c.por} = ?, estado = ?${extra}
     WHERE id = ? AND ${c.estado} = 'pendiente'`,
    valores
  );
  if (!res?.affectedRows) throw new ConflictoRuta(`${ETIQUETA[fase]} de ${parada.ref} ya está registrada`);

  for (const e of registro.evidencias) {
    await conn.query(
      `INSERT INTO rutas_evidencias
         (ruta_id, parada_id, cot_id, fase, tipo, url, storage_path, content_type, bytes, capturada_at, created_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?)`,
      [
        rutaId, parada.id, cot, fase, e.tipo, e.url, e.path, e.contentType, e.bytes,
        e.tipo === "firma" && e.capturadaAt ? aDatetimeUtc(e.capturadaAt) : null,
        actor.id,
      ]
    );
  }

  if (ruta.estado === "planeada") {
    await conn.query(
      `UPDATE rutas SET estado = 'en_curso', iniciada_at = COALESCE(iniciada_at, UTC_TIMESTAMP()), updated_by = ?
       WHERE id = ?`,
      [actor.id, rutaId]
    );
  }

  await registrarBitacora(conn, {
    rutaId,
    paradaId: parada.id,
    cot,
    accion: `${fase}_${estado === "novedad" ? "con_novedad" : "registrada"}`,
    detalle: resumenRegistro(fase, estado, registro),
    actor,
  });
}

export async function reabrirSiQuedanPendientes(
  conn: any,
  rutaId: number,
  actor: Actor,
  motivo: string
): Promise<boolean> {
  const [rutas] = await conn.query(`SELECT estado FROM rutas WHERE id = ?`, [rutaId]);
  if ((rutas as any[])[0]?.estado !== "completada") return false;

  const [pendientes] = await conn.query(
    `SELECT COUNT(*) AS n FROM rutas_paradas WHERE ruta_id = ? AND estado = 'pendiente'`,
    [rutaId]
  );
  if (Number((pendientes as any[])[0]?.n ?? 0) === 0) return false;

  await conn.query(
    `UPDATE rutas SET estado = 'en_curso', finalizada_at = NULL, updated_by = ? WHERE id = ?`,
    [actor.id, rutaId]
  );
  await registrarBitacora(conn, {
    rutaId,
    accion: "ruta_reabierta",
    detalle: `${motivo}: la ruta vuelve a en curso y el conductor marca otra vez la llegada a la oficina`,
    actor,
  });
  return true;
}

export async function deshacerFase(
  conn: any,
  rutaId: number,
  cot: string,
  fase: Fase,
  motivo: string | null,
  actor: Actor
): Promise<void> {
  const { parada } = await bloquearParada(conn, rutaId, cot, fase);
  const c = COLUMNAS[fase];

  if (parada[c.estado as "entrega_estado" | "recogida_estado"] === "pendiente") {
    throw new ConflictoRuta(`${ETIQUETA[fase]} de ${parada.ref} no está registrada`);
  }
  if (fase === "entrega" && parada.recogida_estado !== "pendiente") {
    throw new ConflictoRuta(`Primero deshaz la recogida de ${parada.ref}`);
  }

  const entrega = fase === "entrega" ? "pendiente" : parada.entrega_estado;
  const recogida = fase === "recogida" ? "pendiente" : parada.recogida_estado;
  const estadoParada = derivarEstadoParada(parada.tipo, entrega, recogida, parada.estado);
  const extra = fase === "recogida" ? ", recogida_detalle = NULL" : "";

  await conn.query(
    `UPDATE rutas_paradas
     SET ${c.estado} = 'pendiente', ${c.at} = NULL, ${c.persona} = NULL, ${c.telefono} = NULL, ${c.notas} = NULL,
         ${c.por} = NULL, estado = ?${extra}
     WHERE id = ?`,
    [estadoParada, parada.id]
  );
  await conn.query(
    `UPDATE rutas_evidencias SET anulada_at = UTC_TIMESTAMP()
     WHERE parada_id = ? AND fase = ? AND anulada_at IS NULL`,
    [parada.id, fase]
  );
  await registrarBitacora(conn, {
    rutaId,
    paradaId: parada.id,
    cot,
    accion: `${fase}_deshecha`,
    detalle: motivo,
    actor,
  });

  await reabrirSiQuedanPendientes(conn, rutaId, actor, `Se deshizo la ${fase} de ${parada.ref}`);
}

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";

export async function cargarEvidencias(conn: any, rutaId: number): Promise<EvidenciaRuta[]> {
  const [rows] = await conn.query(
    `SELECT id, parada_id, cot_id, fase, tipo, url, created_by,
            DATE_FORMAT(created_at, ${FORMATO_UTC}) AS created_at_utc,
            DATE_FORMAT(capturada_at, ${FORMATO_UTC}) AS capturada_at_utc,
            anulada_at IS NOT NULL AS anulada
     FROM rutas_evidencias
     WHERE ruta_id = ?
     ORDER BY parada_id ASC, fase ASC, id ASC`,
    [rutaId]
  );
  return (rows as any[])
    .filter((r) => esUrlEvidencia(String(r.url ?? "")))
    .map((r) => ({
      id: Number(r.id),
      parada_id: Number(r.parada_id),
      cot_id: String(r.cot_id),
      fase: r.fase,
      tipo: r.tipo,
      url: String(r.url),
      created_at: r.created_at_utc,
      capturada_at: r.capturada_at_utc ?? null,
      created_by: r.created_by ?? null,
      anulada: Boolean(Number(r.anulada)),
    }));
}

export async function cargarBitacora(conn: any, rutaId: number, limite = 200): Promise<EntradaBitacora[]> {
  const [rows] = await conn.query(
    `SELECT id, parada_id, cot_id, accion, detalle, actor, actor_nombre,
            DATE_FORMAT(created_at, ${FORMATO_UTC}) AS created_at_utc
     FROM rutas_bitacora
     WHERE ruta_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [rutaId, limite]
  );
  return (rows as any[]).map((r) => ({
    id: Number(r.id),
    parada_id: r.parada_id == null ? null : Number(r.parada_id),
    cot_id: r.cot_id ?? null,
    accion: String(r.accion),
    detalle: r.detalle ?? null,
    actor: String(r.actor),
    actor_nombre: r.actor_nombre ?? null,
    created_at: r.created_at_utc,
  }));
}
