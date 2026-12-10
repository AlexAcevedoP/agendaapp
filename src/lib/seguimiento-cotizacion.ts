import { getDbPool } from "@/lib/db";
import { appagendaDb } from "@/../lib/firebase-admin-appagenda";
import { RESERVAS_COLLECTION, docToReserva } from "@/lib/reservas-admin";
import { HISTORIAL_COLLECTION, docToEvento } from "@/lib/reservas-historial";
import { fichosPorCotizacion } from "@/lib/fichos-admin";
import {
  SELECT_PARADA,
  SELECT_RUTA,
  mapParadaRow,
  mapRutaRow,
  type ChequeoRecogida,
  type EstadoFase,
  type EstadoParada,
  type EstadoRuta,
  type FaseParada,
  type TipoParada,
} from "@/lib/rutas";
import type {
  EventoFuente,
  EventoReservaTipo,
} from "@/app/dashboard/modules/agendaLogistica/inventario/types/historial";
import type { ReservaEstado } from "@/app/dashboard/modules/agendaLogistica/inventario/types/reservas";
import { TIPO_ACTIVO_LABELS, type TipoActivo } from "@/app/dashboard/modules/agendaLogistica/inventario/types/unidades";

export const MODULOS_CALENDARIO = [
  "agendas-asesorias",
  "agenda-rh",
  "agendas-lectura",
  "calendario-contabilidad",
  "agenda-logistica",
] as const;

export interface FaseDelServicio {
  aplica: boolean;
  estado: EstadoFase;
  at: string | null;
  persona: string | null;
  notas: string | null;
  porLogistica: boolean;
  fotos: number;
  firma: boolean;
}

export interface ParadaDelServicio {
  orden: number;
  tipo: TipoParada;
  estado: EstadoParada;
  no_se_pudo_at: string | null;
  no_se_pudo_motivo: string | null;
  lugar: string | null;
  direccion: string | null;
  municipio: string | null;
  barrio: string | null;
  mapa_url: string | null;
  direccion_confirmada: boolean;
  entrega: FaseDelServicio;
  recogida: FaseDelServicio & { detalle: ChequeoRecogida[] | null };
}

export interface RutaDelServicio {
  id: number;
  codigo: string | null;
  estado: EstadoRuta;
  fecha_inicio: string;
  fecha_fin: string | null;
  conductor_nombre: string | null;
  vehiculo: string | null;
  iniciada_at: string | null;
  finalizada_at: string | null;
  total_paradas: number;
  parada: ParadaDelServicio;
}

export interface EquipoDelServicio {
  reservaId: string;
  tipo: TipoActivo;
  cantidad: number;
  extensiones: number;
  cables: number;
  unidades: string[];
  estado: ReservaEstado;
  entregadaEn: string | null;
  devueltaEn: string | null;
}

export interface MovimientoDeBodega {
  id: string;
  reservaId: string;
  tipo: EventoReservaTipo;
  fecha: string | null;
  fuente: EventoFuente;
  quien: string | null;
  resumen: string;
  tipoActivo: TipoActivo | null;
  cantidad: number | null;
  estadoAnterior: ReservaEstado | null;
  estadoNuevo: ReservaEstado | null;
  unidadNombres: string[];
  unidadesAgregadas: string[];
  unidadesQuitadas: string[];
}

export interface SeguimientoCotizacion {
  cotizacion: string;
  rutas: RutaDelServicio[] | null;
  equipos: EquipoDelServicio[] | null;
  fichos: number | null;
  movimientos: MovimientoDeBodega[] | null;
}

const FORMATO_UTC = "'%Y-%m-%dT%H:%i:%sZ'";
const MAX_MOVIMIENTOS = 300;

function variantesDe(cot: string): string[] {
  return Array.from(new Set([cot, cot.replace(/^COT-/, "")]));
}

function faseDelServicio(datos: FaseParada, conteo?: { fotos: number; firma: boolean }): FaseDelServicio {
  return {
    aplica: datos.aplica,
    estado: datos.estado,
    at: datos.at,
    persona: datos.persona,
    notas: datos.notas,
    porLogistica: !!datos.por?.startsWith("logistica:"),
    fotos: conteo?.fotos ?? 0,
    firma: conteo?.firma ?? false,
  };
}

async function rutasDelServicio(cot: string): Promise<RutaDelServicio[]> {
  const pool = getDbPool();
  const [filas] = await pool.query(
    `SELECT ${SELECT_PARADA}
       FROM rutas_paradas p
       JOIN rutas r ON r.id = p.ruta_id
      WHERE p.cot_id = ? AND r.estado <> 'cancelada'`,
    [cot]
  );
  const paradas = (filas as any[]).map((fila) => ({ rutaId: Number(fila.ruta_id), parada: mapParadaRow(fila) }));
  if (paradas.length === 0) return [];

  const rutaIds = Array.from(new Set(paradas.map((p) => p.rutaId)));
  const paradaIds = paradas.map((p) => Number(p.parada.id));
  const marcasRutas = rutaIds.map(() => "?").join(",");

  const [[rutas], [noSePudo], [evidencias]] = await Promise.all([
    pool.query(
      `SELECT ${SELECT_RUTA},
              (SELECT COUNT(*) FROM rutas_paradas x WHERE x.ruta_id = r.id) AS total_paradas
         FROM rutas r
        WHERE r.id IN (${marcasRutas})`,
      rutaIds
    ),
    pool.query(
      `SELECT ruta_id, detalle, DATE_FORMAT(created_at, ${FORMATO_UTC}) AS at_utc
         FROM rutas_bitacora
        WHERE cot_id = ? AND accion = 'parada_no_se_pudo' AND ruta_id IN (${marcasRutas})
        ORDER BY created_at DESC, id DESC`,
      [cot, ...rutaIds]
    ),
    pool.query(
      `SELECT parada_id, fase, tipo, COUNT(*) AS n
         FROM rutas_evidencias
        WHERE parada_id IN (${paradaIds.map(() => "?").join(",")}) AND anulada_at IS NULL
        GROUP BY parada_id, fase, tipo`,
      paradaIds
    ),
  ]);

  const rutaPorId = new Map<number, any>();
  for (const fila of rutas as any[]) rutaPorId.set(Number(fila.id), fila);

  const marcas = new Map<number, { at: string; motivo: string | null }>();
  for (const fila of noSePudo as any[]) {
    const id = Number(fila.ruta_id);
    if (!marcas.has(id)) marcas.set(id, { at: String(fila.at_utc), motivo: fila.detalle ?? null });
  }

  const conteos = new Map<string, { fotos: number; firma: boolean }>();
  for (const fila of evidencias as any[]) {
    const clave = `${fila.parada_id}|${fila.fase}`;
    const conteo = conteos.get(clave) ?? { fotos: 0, firma: false };
    if (fila.tipo === "firma") conteo.firma = Number(fila.n) > 0;
    else conteo.fotos += Number(fila.n) || 0;
    conteos.set(clave, conteo);
  }

  const resultado: RutaDelServicio[] = [];
  for (const { rutaId, parada: p } of paradas) {
    const fila = rutaPorId.get(rutaId);
    if (!fila) continue;
    const ruta = mapRutaRow(fila);
    const marca = p.estado === "cancelada" ? marcas.get(rutaId) : undefined;
    resultado.push({
      id: ruta.id,
      codigo: ruta.codigo,
      estado: ruta.estado,
      fecha_inicio: ruta.fecha_inicio,
      fecha_fin: ruta.fecha_fin,
      conductor_nombre: ruta.conductor_nombre,
      vehiculo: ruta.vehiculo,
      iniciada_at: ruta.iniciada_at,
      finalizada_at: ruta.finalizada_at,
      total_paradas: Number(fila.total_paradas) || 0,
      parada: {
        orden: p.orden,
        tipo: p.tipo,
        estado: p.estado,
        no_se_pudo_at: marca?.at ?? null,
        no_se_pudo_motivo: marca?.motivo ?? null,
        lugar: p.lugar,
        direccion: p.direccion,
        municipio: p.municipio,
        barrio: p.barrio,
        mapa_url: p.mapa_url,
        direccion_confirmada: p.direccion_confirmada_at != null,
        entrega: faseDelServicio(p.entrega, conteos.get(`${p.id}|entrega`)),
        recogida: {
          ...faseDelServicio(p.recogida, conteos.get(`${p.id}|recogida`)),
          detalle: p.recogida.detalle,
        },
      },
    });
  }

  return resultado.sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio) || a.id - b.id);
}

function etiquetaDe(tipo: TipoActivo): string {
  return TIPO_ACTIVO_LABELS[tipo] ?? String(tipo);
}

async function equiposDelServicio(variantes: string[]): Promise<EquipoDelServicio[]> {
  const snap = await appagendaDb.collection(RESERVAS_COLLECTION).where("cotizacionId", "in", variantes).get();
  return snap.docs
    .map(docToReserva)
    .filter((r) => r.estado !== "cancelada")
    .map((r) => ({
      reservaId: r.id,
      tipo: r.tipoActivo,
      cantidad: r.cantidad,
      extensiones: r.extensiones,
      cables: r.cables,
      unidades: r.unidadNombres ?? [],
      estado: r.estado,
      entregadaEn: r.entregadaEn,
      devueltaEn: r.devueltaEn,
    }))
    .sort((a, b) => etiquetaDe(a.tipo).localeCompare(etiquetaDe(b.tipo), "es"));
}

function quienDe(usuario: string): string | null {
  const s = usuario.trim();
  if (!s || /^(sistema|admin|desconocido)$/i.test(s)) return null;
  return s.includes("@") ? s.slice(0, s.indexOf("@")) : s;
}

async function movimientosDelServicio(variantes: string[]): Promise<MovimientoDeBodega[]> {
  const snap = await appagendaDb.collection(HISTORIAL_COLLECTION).where("cotizacionId", "in", variantes).get();
  return snap.docs
    .map(docToEvento)
    .sort((a, b) => (a.fecha || "").localeCompare(b.fecha || ""))
    .slice(-MAX_MOVIMIENTOS)
    .map((e) => ({
      id: e.id,
      reservaId: e.reservaId,
      tipo: e.tipo,
      fecha: e.fecha,
      fuente: e.fuente,
      quien: quienDe(e.usuario),
      resumen: e.resumen,
      tipoActivo: e.tipoActivo,
      cantidad: e.cantidad,
      estadoAnterior: e.estadoAnterior,
      estadoNuevo: e.estadoNuevo,
      unidadNombres: e.unidadNombres,
      unidadesAgregadas: e.unidadesAgregadas,
      unidadesQuitadas: e.unidadesQuitadas,
    }));
}

async function fichosDelServicio(variantes: string[]): Promise<number> {
  const mapa = await fichosPorCotizacion(variantes);
  let cantidad = 0;
  for (const fichos of mapa.values()) cantidad = Math.max(cantidad, fichos.cantidad);
  return cantidad;
}

function siFalla<T>(origen: string, promesa: Promise<T>): Promise<T | null> {
  return promesa.catch((error) => {
    console.error(`seguimientoDeCotizacion ${origen}:`, error);
    return null;
  });
}

export async function seguimientoDeCotizacion(cot: string): Promise<SeguimientoCotizacion> {
  const variantes = variantesDe(cot);
  const [rutas, equipos, movimientos, fichos] = await Promise.all([
    siFalla("rutas", rutasDelServicio(cot)),
    siFalla("equipos", equiposDelServicio(variantes)),
    siFalla("movimientos", movimientosDelServicio(variantes)),
    siFalla("fichos", fichosDelServicio(variantes)),
  ]);
  return { cotizacion: cot, rutas, equipos, fichos, movimientos };
}
