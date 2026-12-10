export const ESTADOS_RUTA = ["planeada", "en_curso", "completada", "cancelada"] as const;
export type EstadoRuta = (typeof ESTADOS_RUTA)[number];

export const ESTADOS_PARADA = ["pendiente", "completada", "cancelada"] as const;
export type EstadoParada = (typeof ESTADOS_PARADA)[number];

export const ESTADOS_PAGO = ["pendiente", "liquidada", "pagada"] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

export const TIPOS_PARADA = ["entrega_recogida", "entrega", "recogida"] as const;
export type TipoParada = (typeof TIPOS_PARADA)[number];

export const FASES = ["entrega", "recogida"] as const;
export type Fase = (typeof FASES)[number];

export const ESTADOS_FASE = ["pendiente", "hecha", "novedad"] as const;
export type EstadoFase = (typeof ESTADOS_FASE)[number];

export function esTipoParada(v: unknown): v is TipoParada {
  return TIPOS_PARADA.includes(String(v) as TipoParada);
}

export function esFase(v: unknown): v is Fase {
  return FASES.includes(String(v) as Fase);
}

function esEstadoFase(v: unknown): v is EstadoFase {
  return ESTADOS_FASE.includes(String(v) as EstadoFase);
}

export function fasesDeTipo(tipo: TipoParada): Fase[] {
  if (tipo === "entrega") return ["entrega"];
  if (tipo === "recogida") return ["recogida"];
  return ["entrega", "recogida"];
}

export function faseAplica(tipo: TipoParada, fase: Fase): boolean {
  return fasesDeTipo(tipo).includes(fase);
}

export function derivarEstadoParada(
  tipo: TipoParada,
  entrega: EstadoFase,
  recogida: EstadoFase,
  actual: EstadoParada
): EstadoParada {
  if (actual === "cancelada") return "cancelada";
  const estados: Record<Fase, EstadoFase> = { entrega, recogida };
  const resueltas = fasesDeTipo(tipo).every((f) => estados[f] !== "pendiente");
  return resueltas ? "completada" : "pendiente";
}

export const CLASES_PARADA = ["servicio", "diligencia"] as const;
export type ClaseParada = (typeof CLASES_PARADA)[number];

export const PREFIJO_DILIGENCIA = "DIL-";

const ALFABETO_CLAVE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function esClaveDiligencia(v: unknown): v is string {
  return typeof v === "string" && /^DIL-[A-Z0-9]{6,20}$/.test(v);
}

export function nuevaClaveDiligencia(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return PREFIJO_DILIGENCIA + Array.from(bytes, (b) => ALFABETO_CLAVE[b % ALFABETO_CLAVE.length]).join("");
}

export function nombreDeParada(p: {
  clase?: ClaseParada;
  descripcion?: string | null;
  lugar: string | null;
  cliente: string | null;
}): string {
  if (p.clase === "diligencia") return p.descripcion || p.lugar || "Diligencia";
  return p.lugar || p.cliente || "Servicio";
}

export function referenciaDeParada(p: { clase?: unknown; cot_id: string; descripcion?: string | null }): string {
  if (p.clase !== "diligencia") return p.cot_id;
  return p.descripcion ? `la diligencia «${p.descripcion}»` : "la diligencia";
}

export interface ChequeoRecogida {
  reservaId: string;
  nombre: string;
  esperado: number;
  recogido: number;
}

export interface FaseParada {
  aplica: boolean;
  estado: EstadoFase;
  at: string | null;
  persona: string | null;
  telefono: string | null;
  notas: string | null;
  por: string | null;
}

export interface CoberturaFase {
  ruta_id: number;
  codigo: string | null;
  conductor_nombre: string | null;
  estado_ruta: string;
  estado: EstadoFase;
}

export interface CoberturaServicio {
  entrega: CoberturaFase[];
  recogida: CoberturaFase[];
  cancelada: boolean;
}

export interface LlegadaOficina {
  ruta_id: number;
  codigo: string | null;
  conductor_nombre: string | null;
  finalizada_at: string;
  recogida_at: string | null;
  recogida_estado: EstadoFase;
  detalle: ChequeoRecogida[] | null;
}

/** La ruta sin terminar que lleva el equipo de una cotización, y en qué va su servicio. */
export interface EquipoEnRuta {
  ruta_id: number;
  codigo: string | null;
  conductor_nombre: string | null;
  estado: "planeada" | "en_curso";
  fecha_inicio: string;
  iniciada_at: string | null;
  tipo: TipoParada;
  cancelada: boolean;
  entrega_estado: EstadoFase;
  entrega_at: string | null;
  recogida_estado: EstadoFase;
  recogida_at: string | null;
}

const TELEFONO = /^(?=(?:\D*\d){7,15}\D*$)[\d\s+().-]+$/;
export const MAX_TELEFONO = 40;

export function normalizarTelefono(v: unknown): string | null | false {
  const s = v == null ? "" : String(v).trim().replace(/\s+/g, " ");
  if (!s) return null;
  return s.length <= MAX_TELEFONO && TELEFONO.test(s) ? s : false;
}

export function enlaceTelefono(t: string | null | undefined): string | null {
  if (!t) return null;
  const marcable = t.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  const digitos = marcable.replace(/\D/g, "").length;
  return digitos >= 7 && digitos <= 15 ? `tel:${marcable}` : null;
}

export function faltantesDeChequeo(detalle: ChequeoRecogida[] | null | undefined): ChequeoRecogida[] {
  return (detalle ?? []).filter((d) => d.recogido < d.esperado);
}

export interface Conductor {
  id: string;
  nombre: string;
  documento: string | null;
  telefono: string | null;
  email: string | null;
}

type DireccionParada = { direccion: string | null; barrio: string | null; municipio: string | null };

export function direccionCompleta(p: DireccionParada): string {
  return [p.direccion, p.barrio, p.municipio].filter(Boolean).join(", ");
}

export function esEnlaceGoogleMaps(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const host = u.hostname.toLowerCase();
  const esMaps = u.pathname === "/maps" || u.pathname.startsWith("/maps/");
  if (host === "maps.app.goo.gl") return true;
  if (host === "goo.gl") return esMaps;
  if (/^maps\.google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host)) return true;
  return /^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host) && esMaps;
}

const COORDENADAS = /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/;

export function normalizarMapaUrl(v: unknown): string | null | false {
  const s = v == null ? "" : String(v).trim();
  if (!s) return null;
  const coords = s.match(COORDENADAS);
  if (coords) {
    const lat = Number(coords[1]);
    const lng = Number(coords[2]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  const url = s.match(/https?:\/\/\S+/i)?.[0]?.replace(/^http:/i, "https:");
  if (!url || url.length > 1000 || !esEnlaceGoogleMaps(url)) return false;
  return url;
}

export function enlaceGoogleMaps(p: DireccionParada & { mapa_url?: string | null }): string | null {
  if (p.mapa_url && esEnlaceGoogleMaps(p.mapa_url)) return p.mapa_url;
  const texto = direccionCompleta(p);
  if (!texto) return null;
  const consulta = /colombia/i.test(texto) ? texto : `${texto}, Colombia`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
}

export function confirmacionDireccion(
  yaConfirmada: boolean,
  cambioDireccion: boolean,
  pedida: boolean | undefined
): "conservar" | "sellar" | "quitar" {
  if (pedida === false) return "quitar";
  if (yaConfirmada && !cambioDireccion) return "conservar";
  return pedida ? "sellar" : "quitar";
}

export interface ParadaRuta {
  id?: number;
  orden: number;
  cot_id: string;
  clase: ClaseParada;
  descripcion: string | null;
  contacto: string | null;
  cliente: string | null;
  lugar: string | null;
  direccion: string | null;
  municipio: string | null;
  barrio: string | null;
  mapa_url: string | null;
  direccion_confirmada_at: string | null;
  direccion_confirmada_por: string | null;
  instrucciones: string | null;
  estado: EstadoParada;
  no_se_pudo_at: string | null;
  no_se_pudo_motivo: string | null;
  tipo: TipoParada;
  entrega: FaseParada;
  recogida: FaseParada & { detalle: ChequeoRecogida[] | null };
}

export interface Ruta {
  id: number;
  codigo: string | null;
  fecha_inicio: string;
  fecha_fin: string | null;
  conductor_contact_id: string;
  conductor_nombre: string | null;
  conductor_documento: string | null;
  vehiculo: string | null;
  estado: EstadoRuta;
  iniciada_at: string | null;
  finalizada_at: string | null;
  instrucciones: string | null;
  valor_pago: number | null;
  estado_pago: EstadoPago;
  corte_id: number | null;
  paradas: ParadaRuta[];
}

export function esEstadoRuta(v: unknown): v is EstadoRuta {
  return ESTADOS_RUTA.includes(String(v) as EstadoRuta);
}

export function esEstadoParada(v: unknown): v is EstadoParada {
  return ESTADOS_PARADA.includes(String(v) as EstadoParada);
}

export function texto(v: unknown, max: number): string | null {
  const s = v == null ? "" : String(v).trim();
  if (!s) return null;
  return s.slice(0, max);
}

export function fechaISO(v: unknown): string | null {
  const s = String(v ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : s;
}

export function normalizarCot(v: unknown): string | null {
  const s = texto(v, 50);
  if (!s) return null;
  const limpio = s.toUpperCase().replace(/\s+/g, "");
  return limpio.startsWith("COT-") ? limpio : `COT-${limpio}`;
}

export function claveDeParada(v: unknown): string | null {
  const s = texto(v, 50)?.toUpperCase().replace(/\s+/g, "");
  if (!s) return null;
  if (s.startsWith(PREFIJO_DILIGENCIA)) return esClaveDiligencia(s) ? s : null;
  return normalizarCot(s);
}

export interface ParadaInput {
  cot_id: string;
  clase: ClaseParada;
  descripcion: string | null;
  contacto: string | null;
  cliente: string | null;
  lugar: string | null;
  direccion: string | null;
  municipio: string | null;
  barrio: string | null;
  instrucciones: string | null;
  tipo: TipoParada;
  mapa_url?: string | null;
  direccion_confirmada?: boolean;
}

export interface PayloadRuta {
  fecha_inicio: string;
  fecha_fin: string | null;
  conductor_contact_id: string;
  vehiculo: string | null;
  instrucciones: string | null;
  paradas: ParadaInput[];
}

export const MAX_DIAS_RUTA = 31;

export function validarPayloadRuta(body: any): { error: string } | { data: PayloadRuta } {
  if (!body || typeof body !== "object") return { error: "Cuerpo inválido" };

  const inicio = fechaISO(body.fecha_inicio);
  if (!inicio) return { error: "Fecha de inicio inválida, se espera YYYY-MM-DD" };

  let fin: string | null = null;
  const finCrudo = body.fecha_fin;
  if (finCrudo !== null && finCrudo !== undefined && String(finCrudo).trim() !== "") {
    fin = fechaISO(finCrudo);
    if (!fin) return { error: "Fecha de fin inválida, se espera YYYY-MM-DD" };
    if (inicio > fin) return { error: "La fecha inicial no puede ser posterior a la final" };

    const dias =
      (new Date(`${fin}T12:00:00`).getTime() - new Date(`${inicio}T12:00:00`).getTime()) / 86_400_000 + 1;
    if (dias > MAX_DIAS_RUTA) {
      return { error: `El rango no puede superar ${MAX_DIAS_RUTA} días` };
    }
  }

  const conductor = texto(body.conductor_contact_id, 255);
  if (!conductor) return { error: "Debes seleccionar un conductor" };

  const paradasRaw = Array.isArray(body.paradas) ? body.paradas : [];
  if (paradasRaw.length === 0) return { error: "Agrega a la ruta al menos un servicio o una diligencia" };
  if (paradasRaw.length > 50) return { error: "Una ruta no puede tener más de 50 paradas" };

  const vistos = new Set<string>();
  const paradas: ParadaInput[] = [];
  for (const p of paradasRaw) {
    const clase: ClaseParada = p?.clase === "diligencia" ? "diligencia" : "servicio";
    const descripcion = clase === "diligencia" ? texto(p?.descripcion, 255) : null;

    let cot: string | null;
    if (clase === "diligencia") {
      if (!descripcion) return { error: "Cuenta en cada diligencia qué hay que hacer" };
      const crudo = texto(p?.cot_id, 50);
      cot = crudo ? crudo.toUpperCase() : nuevaClaveDiligencia();
      if (!esClaveDiligencia(cot)) return { error: `La diligencia «${descripcion}» no se pudo identificar` };
    } else {
      const crudo = texto(p?.cot_id, 50);
      cot = crudo && !crudo.toUpperCase().startsWith(PREFIJO_DILIGENCIA) ? normalizarCot(crudo) : null;
      if (!cot) return { error: "Cada servicio debe corresponder a uno de la agenda" };
    }
    const ref = referenciaDeParada({ clase, cot_id: cot, descripcion });

    if (vistos.has(cot)) {
      return {
        error:
          clase === "diligencia"
            ? `La diligencia «${descripcion}» está repetida en la ruta`
            : `El servicio ${cot} está repetido en la ruta`,
      };
    }
    vistos.add(cot);

    const tipoCrudo = p?.tipo;
    if (tipoCrudo !== undefined && tipoCrudo !== null && !esTipoParada(tipoCrudo)) {
      return { error: `Tipo inválido para ${ref}. Usa: entrega, recogida o entrega_recogida` };
    }

    let mapa_url: string | null | undefined;
    if (p?.mapa_url !== undefined) {
      const mapa = normalizarMapaUrl(p.mapa_url);
      if (mapa === false) {
        return {
          error: `El enlace de ubicación de ${ref} no es de Google Maps. Pega el que da Google Maps en "Compartir", o las coordenadas.`,
        };
      }
      mapa_url = mapa;
    }

    const direccion = {
      direccion: texto(p?.direccion, 500),
      municipio: texto(p?.municipio, 120),
      barrio: texto(p?.barrio, 120),
    };
    const confirmada = p?.direccion_confirmada === undefined ? undefined : p.direccion_confirmada === true;
    if (confirmada && !direccionCompleta(direccion) && !mapa_url) {
      return { error: `No se puede confirmar la dirección de ${ref}: está vacía.` };
    }

    paradas.push({
      tipo: esTipoParada(tipoCrudo) ? tipoCrudo : clase === "diligencia" ? "entrega" : "entrega_recogida",
      cot_id: cot,
      clase,
      descripcion,
      contacto: clase === "diligencia" ? texto(p?.contacto, 255) : null,
      cliente: clase === "diligencia" ? null : texto(p?.cliente, 255),
      lugar: texto(p?.lugar, 255),
      ...direccion,
      instrucciones: texto(p?.instrucciones, 2000),
      mapa_url,
      direccion_confirmada: confirmada,
    });
  }

  return {
    data: {
      fecha_inicio: inicio,
      fecha_fin: fin,
      conductor_contact_id: conductor,
      vehiculo: texto(body.vehiculo, 120),
      instrucciones: texto(body.instrucciones, 5000),
      paradas,
    },
  };
}

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function fechaDeFila(v: any): string {
  return v instanceof Date ? toISODate(v) : String(v ?? "").slice(0, 10);
}

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";

export const SELECT_RUTA = `r.*,
  DATE_FORMAT(r.iniciada_at, ${FORMATO_UTC}) AS iniciada_at_utc,
  DATE_FORMAT(r.finalizada_at, ${FORMATO_UTC}) AS finalizada_at_utc`;

export const SELECT_PARADA = `p.*,
  DATE_FORMAT(p.entrega_at, ${FORMATO_UTC}) AS entrega_at_utc,
  DATE_FORMAT(p.recogida_at, ${FORMATO_UTC}) AS recogida_at_utc,
  DATE_FORMAT(p.direccion_confirmada_at, ${FORMATO_UTC}) AS direccion_confirmada_at_utc`;

export function mapRutaRow(r: any): Omit<Ruta, "paradas"> {
  return {
    id: Number(r.id),
    codigo: r.codigo ?? null,
    fecha_inicio: fechaDeFila(r.fecha_inicio),
    fecha_fin: r.fecha_fin == null ? null : fechaDeFila(r.fecha_fin),
    conductor_contact_id: String(r.conductor_contact_id),
    conductor_nombre: r.conductor_nombre ?? null,
    conductor_documento: r.conductor_documento ?? null,
    vehiculo: r.vehiculo ?? null,
    estado: esEstadoRuta(r.estado) ? r.estado : "planeada",
    iniciada_at: r.iniciada_at_utc ?? null,
    finalizada_at: r.finalizada_at_utc ?? null,
    instrucciones: r.instrucciones ?? null,
    valor_pago: r.valor_pago == null ? null : Number(r.valor_pago),
    estado_pago: (r.estado_pago ?? "pendiente") as EstadoPago,
    corte_id: r.corte_id == null ? null : Number(r.corte_id),
  };
}

function parseChequeo(raw: unknown): ChequeoRecogida[] | null {
  if (raw == null || raw === "") return null;
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(data)) return null;
    return data
      .filter((d) => d && typeof d === "object")
      .map((d: any) => ({
        reservaId: String(d.reservaId ?? ""),
        nombre: String(d.nombre ?? ""),
        esperado: Number(d.esperado) || 0,
        recogido: Number(d.recogido) || 0,
      }));
  } catch {
    return null;
  }
}

export function mapParadaRow(r: any): ParadaRuta {
  const tipo: TipoParada = esTipoParada(r.tipo) ? r.tipo : "entrega_recogida";
  return {
    id: Number(r.id),
    orden: Number(r.orden ?? 0),
    cot_id: String(r.cot_id),
    clase: r.clase === "diligencia" ? "diligencia" : "servicio",
    descripcion: r.descripcion ?? null,
    contacto: r.contacto ?? null,
    cliente: r.cliente ?? null,
    lugar: r.lugar ?? null,
    direccion: r.direccion ?? null,
    municipio: r.municipio ?? null,
    barrio: r.barrio ?? null,
    mapa_url: r.mapa_url ?? null,
    direccion_confirmada_at: r.direccion_confirmada_at_utc ?? null,
    direccion_confirmada_por: r.direccion_confirmada_por ?? null,
    instrucciones: r.instrucciones ?? null,
    estado: esEstadoParada(r.estado) ? r.estado : "pendiente",
    no_se_pudo_at: null,
    no_se_pudo_motivo: null,
    tipo,
    entrega: {
      aplica: faseAplica(tipo, "entrega"),
      estado: esEstadoFase(r.entrega_estado) ? r.entrega_estado : "pendiente",
      at: r.entrega_at_utc ?? null,
      persona: r.entrega_recibe ?? null,
      telefono: r.entrega_telefono ?? null,
      notas: r.entrega_notas ?? null,
      por: r.entrega_por ?? null,
    },
    recogida: {
      aplica: faseAplica(tipo, "recogida"),
      estado: esEstadoFase(r.recogida_estado) ? r.recogida_estado : "pendiente",
      at: r.recogida_at_utc ?? null,
      persona: r.recogida_entrega ?? null,
      telefono: r.recogida_telefono ?? null,
      notas: r.recogida_notas ?? null,
      por: r.recogida_por ?? null,
      detalle: parseChequeo(r.recogida_detalle),
    },
  };
}

export async function buscarConductor(
  conn: any,
  contactId: string
): Promise<{ nombre: string | null; documento: string | null } | null> {
  const [rows] = await conn.query(
    `SELECT
       COALESCE(
         NULLIF(TRIM(c_full_name), ''),
         NULLIF(TRIM(CONCAT(COALESCE(c_name, ''), ' ', COALESCE(c_apellidos, ''))), '')
       ) AS nombre,
       NULLIF(TRIM(c_nit), '') AS documento
     FROM app_fd_alegra_contacts
     WHERE id = ? AND is_deleted = 0 AND TRIM(c_role) = 'Conductores'
     LIMIT 1`,
    [contactId]
  );
  const row = (rows as any[])[0];
  if (!row) return null;
  return { nombre: row.nombre ?? null, documento: row.documento ?? null };
}

export async function insertarParadas(conn: any, rutaId: number, paradas: ParadaInput[], autor: string) {
  if (paradas.length === 0) return;
  const valores: any[] = [];
  const placeholders = paradas
    .map((p) => {
      const confirmada = p.direccion_confirmada === true;
      valores.push(
        rutaId, p.cot_id, p.clase, p.descripcion, p.contacto, p.tipo, p.cliente, p.lugar, p.direccion, p.municipio,
        p.barrio, p.instrucciones, p.mapa_url ?? null, confirmada ? autor : null
      );
      return `(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${confirmada ? "UTC_TIMESTAMP()" : "NULL"}, ?)`;
    })
    .join(", ");
  await conn.query(
    `INSERT INTO rutas_paradas
       (ruta_id, cot_id, clase, descripcion, contacto, tipo, cliente, lugar, direccion, municipio, barrio,
        instrucciones, mapa_url, direccion_confirmada_at, direccion_confirmada_por)
     VALUES ${placeholders}`,
    valores
  );
}

export class ConflictoRuta extends Error {
  readonly status = 409;
}

const NOMBRE_FASE: Record<Fase, string> = { entrega: "entrega", recogida: "recogida" };

function fasesRegistradas(row: { entrega_estado?: string; recogida_estado?: string }): Fase[] {
  const out: Fase[] = [];
  if (row.entrega_estado && row.entrega_estado !== "pendiente") out.push("entrega");
  if (row.recogida_estado && row.recogida_estado !== "pendiente") out.push("recogida");
  return out;
}

export async function sincronizarParadas(conn: any, rutaId: number, paradas: ParadaInput[], autor: string) {
  const [rows] = await conn.query(
    `SELECT id, cot_id, clase, descripcion, tipo, estado, entrega_estado, recogida_estado,
            direccion, municipio, barrio, mapa_url, direccion_confirmada_at
     FROM rutas_paradas WHERE ruta_id = ? FOR UPDATE`,
    [rutaId]
  );
  const existentes = new Map<string, any>();
  for (const r of rows as any[]) existentes.set(String(r.cot_id), r);

  const seleccionados = new Set(paradas.map((p) => p.cot_id));

  const [conEvidencia] = await conn.query(
    `SELECT DISTINCT parada_id FROM rutas_evidencias WHERE ruta_id = ?`,
    [rutaId]
  );
  const idsConEvidencia = new Set((conEvidencia as any[]).map((r) => Number(r.parada_id)));

  const aBorrar: number[] = [];
  for (const [cot, fila] of existentes) {
    if (seleccionados.has(cot)) continue;
    const ref = referenciaDeParada(fila);
    const hechas = fasesRegistradas(fila);
    if (hechas.length > 0) {
      throw new ConflictoRuta(
        `No se puede quitar ${ref} de la ruta: ya tiene ${hechas.map((f) => NOMBRE_FASE[f]).join(" y ")} ${
          hechas.length > 1 ? "registradas" : "registrada"
        }.`
      );
    }
    if (idsConEvidencia.has(Number(fila.id))) {
      throw new ConflictoRuta(
        `No se puede quitar ${ref} de la ruta: tiene fotos o firmas guardadas de un registro que se deshizo.`
      );
    }
    aBorrar.push(Number(fila.id));
  }
  if (aBorrar.length > 0) {
    await conn.query(
      `DELETE FROM rutas_paradas WHERE id IN (${aBorrar.map(() => "?").join(",")})`,
      aBorrar
    );
  }

  const nuevas: ParadaInput[] = [];
  for (const p of paradas) {
    const fila = existentes.get(p.cot_id);
    if (fila === undefined) {
      nuevas.push(p);
      continue;
    }

    if ((fila.clase === "diligencia" ? "diligencia" : "servicio") !== p.clase) {
      throw new ConflictoRuta(`${p.cot_id} ya está en la ruta como otro tipo de parada.`);
    }
    const ref = referenciaDeParada(p);

    if (
      faseAplica(p.tipo, "entrega") &&
      !faseAplica(esTipoParada(fila.tipo) ? fila.tipo : "entrega_recogida", "entrega") &&
      fila.recogida_estado !== "pendiente"
    ) {
      throw new ConflictoRuta(
        `No se le puede agregar la entrega a ${ref}: su recogida ya está registrada.`
      );
    }

    const perdidas = fasesRegistradas(fila).filter((f) => !faseAplica(p.tipo, f));
    if (perdidas.length > 0) {
      throw new ConflictoRuta(
        `No se puede cambiar lo que hace la ruta en ${ref}: la ${perdidas
          .map((f) => NOMBRE_FASE[f])
          .join(" y ")} ${perdidas.length > 1 ? "ya están registradas" : "ya está registrada"}.`
      );
    }

    const estado = derivarEstadoParada(
      p.tipo,
      esEstadoFase(fila.entrega_estado) ? fila.entrega_estado : "pendiente",
      esEstadoFase(fila.recogida_estado) ? fila.recogida_estado : "pendiente",
      esEstadoParada(fila.estado) ? fila.estado : "pendiente"
    );

    const mapa = p.mapa_url === undefined ? fila.mapa_url ?? null : p.mapa_url;
    const cambioDireccion =
      (p.direccion ?? null) !== (fila.direccion ?? null) ||
      (p.municipio ?? null) !== (fila.municipio ?? null) ||
      (p.barrio ?? null) !== (fila.barrio ?? null) ||
      mapa !== (fila.mapa_url ?? null);
    const confirmacion = confirmacionDireccion(
      fila.direccion_confirmada_at != null,
      cambioDireccion,
      p.direccion_confirmada
    );
    const setConfirmacion =
      confirmacion === "sellar"
        ? ", direccion_confirmada_at = UTC_TIMESTAMP(), direccion_confirmada_por = ?"
        : confirmacion === "quitar"
          ? ", direccion_confirmada_at = NULL, direccion_confirmada_por = NULL"
          : "";

    await conn.query(
      `UPDATE rutas_paradas
       SET tipo = ?, estado = ?, descripcion = ?, contacto = ?, cliente = ?, lugar = ?, direccion = ?, municipio = ?,
           barrio = ?, instrucciones = ?, mapa_url = ?${setConfirmacion}
       WHERE id = ?`,
      [
        p.tipo, estado, p.descripcion, p.contacto, p.cliente, p.lugar, p.direccion, p.municipio, p.barrio,
        p.instrucciones, mapa,
        ...(confirmacion === "sellar" ? [autor] : []),
        fila.id,
      ]
    );
  }

  await insertarParadas(conn, rutaId, nuevas, autor);
}

export function fraseParaEliminar(ruta: { id: number; codigo: string | null }): string {
  return `eliminar ${ruta.codigo || `RT-${String(ruta.id).padStart(4, "0")}`}`;
}

export function confirmaEliminacion(escrito: unknown, ruta: { id: number; codigo: string | null }): boolean {
  const normalizar = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return typeof escrito === "string" && normalizar(escrito) === normalizar(fraseParaEliminar(ruta));
}

export async function rutaTieneFasesRegistradas(conn: any, rutaId: number): Promise<boolean> {
  const [rows] = await conn.query(
    `SELECT 1 FROM rutas_paradas
     WHERE ruta_id = ? AND (entrega_estado <> 'pendiente' OR recogida_estado <> 'pendiente')
     UNION ALL
     SELECT 1 FROM rutas_evidencias WHERE ruta_id = ?
     LIMIT 1`,
    [rutaId, rutaId]
  );
  return (rows as any[]).length > 0;
}

export async function cargarParadas(conn: any, rutaIds: number[]): Promise<Map<number, ParadaRuta[]>> {
  const mapa = new Map<number, ParadaRuta[]>();
  if (rutaIds.length === 0) return mapa;
  const [rows] = await conn.query(
    `SELECT ${SELECT_PARADA} FROM rutas_paradas p
     WHERE p.ruta_id IN (${rutaIds.map(() => "?").join(",")})
     ORDER BY p.ruta_id ASC, (p.orden = 0) ASC, p.orden ASC, p.id ASC`,
    rutaIds
  );
  for (const r of rows as any[]) {
    const lista = mapa.get(Number(r.ruta_id)) ?? [];
    lista.push(mapParadaRow(r));
    mapa.set(Number(r.ruta_id), lista);
  }

  const [noSePudo] = await conn.query(
    `SELECT ruta_id, cot_id, detalle, DATE_FORMAT(created_at, ${FORMATO_UTC}) AS at_utc
     FROM rutas_bitacora
     WHERE ruta_id IN (${rutaIds.map(() => "?").join(",")}) AND accion = 'parada_no_se_pudo'
     ORDER BY created_at DESC, id DESC`,
    rutaIds
  );
  const marcas = new Map<string, { at: string; motivo: string | null }>();
  for (const r of noSePudo as any[]) {
    const clave = `${r.ruta_id}|${r.cot_id}`;
    if (!marcas.has(clave)) marcas.set(clave, { at: String(r.at_utc), motivo: r.detalle ?? null });
  }
  for (const [rutaId, paradas] of mapa) {
    for (const p of paradas) {
      const marca = p.estado === "cancelada" ? marcas.get(`${rutaId}|${p.cot_id}`) : undefined;
      p.no_se_pudo_at = marca?.at ?? null;
      p.no_se_pudo_motivo = marca?.motivo ?? null;
    }
  }
  return mapa;
}

export function sinAutoresParada(p: ParadaRuta): ParadaRuta {
  return {
    ...p,
    direccion_confirmada_por: null,
    entrega: { ...p.entrega, por: null },
    recogida: { ...p.recogida, por: null },
  };
}

export function sinAutores<T extends { paradas: ParadaRuta[] }>(r: T): T {
  return { ...r, paradas: r.paradas.map(sinAutoresParada) };
}

export async function cargarRuta(conn: any, rutaId: number): Promise<Ruta | null> {
  const [rows] = await conn.query(`SELECT ${SELECT_RUTA} FROM rutas r WHERE r.id = ?`, [rutaId]);
  const row = (rows as any[])[0];
  if (!row) return null;
  const paradas = await cargarParadas(conn, [rutaId]);
  return { ...mapRutaRow(row), paradas: paradas.get(rutaId) ?? [] };
}
