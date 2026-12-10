import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { registrarEvento } from '@/lib/reservas-historial';
import type {
  DisponibilidadTipo,
  ReservaEquipo,
  ReservaEstado,
  ReservaOrigen,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import {
  ESTADOS_BLOQUEANTES,
  ESTADOS_CERRADOS,
  RESERVA_ESTADO_LABELS,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import { TIPO_ACTIVO_LABELS } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';
import type { TipoActivo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';

export const RESERVAS_COLLECTION = 'inventario_reservas';
export const UNIDADES_COLLECTION = 'inventario_unidades';

export const TIPOS_ACTIVO_VALIDOS = new Set<string>([
  'bafle_tripode',
  'canasta_sonido',
  'pantalla_tripode',
  'videobeam',
  'proyeccion_doble',
  'solo_grabacion',
  'tula_cables',
]);

export class ReservaError extends Error {
  status: number;
  constructor(mensaje: string, status = 409) {
    super(mensaje);
    this.name = 'ReservaError';
    this.status = status;
  }
}

function aIso(valor: any): string | null {
  if (!valor) return null;
  if (typeof valor?.toDate === 'function') return valor.toDate().toISOString();
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'string') return valor;
  return null;
}

export function docToReserva(doc: FirebaseFirestore.DocumentSnapshot): ReservaEquipo {
  const data = doc.data() || {};
  return {
    id: doc.id,
    cotizacionId: String(data.cotizacionId || ''),
    clienteNombre: data.clienteNombre ?? null,
    tipoActivo: data.tipoActivo,
    cantidad: typeof data.cantidad === 'number' ? data.cantidad : parseInt(data.cantidad, 10) || 0,
    cantidadItems: typeof data.cantidadItems === 'number' ? data.cantidadItems : null,
    cantidadLogistica:
      typeof data.cantidadLogistica === 'number' && data.cantidadLogistica > 0
        ? data.cantidadLogistica
        : null,
    extensiones: typeof data.extensiones === 'number' && data.extensiones > 0 ? data.extensiones : 0,
    cables: typeof data.cables === 'number' && data.cables > 0 ? data.cables : 0,
    unidadIds: Array.isArray(data.unidadIds) ? data.unidadIds : [],
    unidadNombres: Array.isArray(data.unidadNombres) ? data.unidadNombres : [],
    estado: (data.estado || 'tentativa') as ReservaEstado,
    origen: (data.origen as ReservaOrigen) ?? null,
    fechaEvento: aIso(data.fechaEvento),
    diaKeys: Array.isArray(data.diaKeys) ? data.diaKeys : [],
    diaKeyPrincipal: data.diaKeyPrincipal ?? null,
    notas: data.notas ?? null,
    entregadaEn: aIso(data.entregadaEn),
    entregadaPor: data.entregadaPor ?? null,
    devueltaEn: aIso(data.devueltaEn),
    devueltaPor: data.devueltaPor ?? null,
    createdAt: aIso(data.createdAt),
    createdBy: data.createdBy ?? null,
    updatedAt: aIso(data.updatedAt),
    updatedBy: data.updatedBy ?? null,
  };
}

const MAX_DIAS_POR_CONSULTA = 10;

export async function obtenerReservasPorDias(
  diaKeys: string[],
  tx?: FirebaseFirestore.Transaction
): Promise<ReservaEquipo[]> {
  if (diaKeys.length === 0) return [];

  const unicos = Array.from(new Set(diaKeys));
  const porId = new Map<string, ReservaEquipo>();

  for (let i = 0; i < unicos.length; i += MAX_DIAS_POR_CONSULTA) {
    const lote = unicos.slice(i, i + MAX_DIAS_POR_CONSULTA);
    const query = appagendaDb
      .collection(RESERVAS_COLLECTION)
      .where('diaKeys', 'array-contains-any', lote);
    const snap = tx ? await tx.get(query) : await query.get();
    for (const doc of snap.docs) {
      if (!porId.has(doc.id)) porId.set(doc.id, docToReserva(doc));
    }
  }
  return Array.from(porId.values());
}

const TTL_CACHE_UNIDADES_MS = 30_000;
let cacheUnidadesActivas: { conteo: Record<string, number>; expiraEn: number } | null = null;

export function invalidarCacheUnidadesActivas(): void {
  cacheUnidadesActivas = null;
}

export async function contarUnidadesActivasPorTipo(
  tx?: FirebaseFirestore.Transaction
): Promise<Record<string, number>> {
  if (!tx && cacheUnidadesActivas && cacheUnidadesActivas.expiraEn > Date.now()) {
    return cacheUnidadesActivas.conteo;
  }

  const query = appagendaDb.collection(UNIDADES_COLLECTION).where('estado', '==', 'activo');
  const snap = tx ? await tx.get(query) : await query.get();

  const conteo: Record<string, number> = {};
  for (const doc of snap.docs) {
    const tipo = doc.data().tipoActivo;
    if (!tipo) continue;
    conteo[tipo] = (conteo[tipo] || 0) + 1;
  }

  if (!tx) {
    cacheUnidadesActivas = { conteo, expiraEn: Date.now() + TTL_CACHE_UNIDADES_MS };
  }
  return conteo;
}

export function calcularDisponibilidad(
  activasPorTipo: Record<string, number>,
  reservas: ReservaEquipo[],
  diaKeys: string[],
  excluirReservaId?: string
): Map<string, DisponibilidadTipo> {
  const resultado = new Map<string, DisponibilidadTipo>();

  const tipos = new Set<string>([...Object.keys(activasPorTipo), ...reservas.map((r) => r.tipoActivo)]);

  for (const tipo of tipos) {
    let peorComprometidas = 0;
    let peorTentativas = 0;

    for (const dia of diaKeys) {
      let comprometidas = 0;
      let tentativas = 0;
      for (const r of reservas) {
        if (r.tipoActivo !== tipo) continue;
        if (r.id === excluirReservaId) continue;
        if (!r.diaKeys.includes(dia)) continue;
        if (ESTADOS_CERRADOS.includes(r.estado)) continue;
        if (ESTADOS_BLOQUEANTES.includes(r.estado)) comprometidas += r.cantidad;
        else tentativas += r.cantidad;
      }
      peorComprometidas = Math.max(peorComprometidas, comprometidas);
      peorTentativas = Math.max(peorTentativas, tentativas);
    }

    const activas = activasPorTipo[tipo] || 0;
    resultado.set(tipo, {
      tipoActivo: tipo as TipoActivo,
      activas,
      comprometidas: peorComprometidas,
      tentativas: peorTentativas,
      disponibles: activas - peorComprometidas,
    });
  }

  return resultado;
}

export function unidadesOcupadasEnDias(
  reservas: ReservaEquipo[],
  diaKeys: string[],
  excluirReservaId?: string
): Map<string, ReservaEquipo> {
  const ocupadas = new Map<string, ReservaEquipo>();
  for (const r of reservas) {
    if (r.id === excluirReservaId) continue;
    if (ESTADOS_CERRADOS.includes(r.estado)) continue;
    if (!r.diaKeys.some((d) => diaKeys.includes(d))) continue;
    for (const unidadId of r.unidadIds) ocupadas.set(unidadId, r);
  }
  return ocupadas;
}

export async function sincronizarReservasPorEstadoCotizacion(
  cotizacionId: string,
  estadoCotizacion: string,
  usuario: string
): Promise<{ actualizadas: number; nuevoEstado: ReservaEstado | null }> {
  const mapa: Record<string, { desde: ReservaEstado[]; hacia: ReservaEstado }> = {
    approved: { desde: ['tentativa'], hacia: 'confirmada' },
    waiting: { desde: ['confirmada'], hacia: 'tentativa' },
    not_approved: { desde: ['tentativa', 'confirmada'], hacia: 'cancelada' },
  };

  const regla = mapa[estadoCotizacion];
  if (!regla) return { actualizadas: 0, nuevoEstado: null };

  const snap = await appagendaDb
    .collection(RESERVAS_COLLECTION)
    .where('cotizacionId', '==', String(cotizacionId))
    .get();

  const objetivo = snap.docs.filter((doc) => {
    const estado = (doc.data().estado || 'tentativa') as ReservaEstado;
    return regla.desde.includes(estado);
  });

  if (objetivo.length === 0) return { actualizadas: 0, nuevoEstado: regla.hacia };

  const batch = appagendaDb.batch();
  const ahora = new Date();
  const quien = usuario || 'sistema';
  for (const doc of objetivo) {
    const antes = docToReserva(doc);
    batch.update(doc.ref, {
      estado: regla.hacia,
      updatedAt: ahora,
      updatedBy: quien,
    });
    registrarEvento(batch, {
      reservaId: doc.id,
      cotizacionId: antes.cotizacionId,
      clienteNombre: antes.clienteNombre,
      tipoActivo: antes.tipoActivo,
      cantidad: antes.cantidad,
      tipo: 'estado',
      resumen:
        `La cotización pasó a "${estadoCotizacion}": la reserva de ${antes.cantidad} × ` +
        `"${TIPO_ACTIVO_LABELS[antes.tipoActivo] || antes.tipoActivo}" quedó ` +
        `"${RESERVA_ESTADO_LABELS[regla.hacia]}".`,
      fuente: 'estado-cotizacion',
      usuario: quien,
      fecha: ahora,
      estadoAnterior: antes.estado,
      estadoNuevo: regla.hacia,
      unidadNombres: antes.unidadNombres,
      unidadIds: antes.unidadIds,
    });
  }
  await batch.commit();

  return { actualizadas: objetivo.length, nuevoEstado: regla.hacia };
}
