import { Timestamp } from 'firebase-admin/firestore';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { normalizarRfid } from '@/lib/rfid';
import { COL_UNIDADES, ErrorInventario, resolverGrupoEnTx } from '@/lib/inventario-grupos';
import {
  CAMPOS_FICHA_OBLIGATORIOS,
  MAX_LARGO_CAMPO_FICHA,
  camposDeTipo,
  etiquetaCampo,
  type FichaEquipo,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/ficha';
import type { NovedadEquipo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/novedades';
import { novedadesDeUnidad } from '@/lib/inventario-novedades';
import {
  TIPOS_ACTIVO,
  UNIDAD_ESTADO_LABELS,
  type TipoActivo,
  type UnidadEstado,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';

export const COL_FICHAS = 'inventario_fichas';

export interface EntradaUnidad {
  tipoActivo: TipoActivo;
  nombre: string;
  estado: UnidadEstado;
  grupo: string | null;
  rfid: string | null;
  idExterno: string | null;
  requiereRevision: boolean;
  notaRevision: string | null;
}

function texto(v: unknown, campo: string, max = 200): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') throw new ErrorInventario(`El campo "${campo}" no es válido.`);
  const t = v.trim();
  if (t.length > max) throw new ErrorInventario(`El campo "${campo}" no puede pasar de ${max} caracteres.`);
  return t || null;
}

export function leerEntradaUnidad(crudo: unknown): EntradaUnidad {
  const x = (crudo ?? {}) as Record<string, unknown>;
  const tipoActivo = x.tipoActivo as TipoActivo;
  if (!TIPOS_ACTIVO.includes(tipoActivo)) throw new ErrorInventario('El tipo de activo no es válido.');
  const estado = (x.estado ?? 'activo') as UnidadEstado;
  if (!(estado in UNIDAD_ESTADO_LABELS)) throw new ErrorInventario('El estado no es válido.');
  const requiereRevision = !!x.requiereRevision;
  return {
    tipoActivo,
    nombre: (texto(x.nombre, 'Nombre') ?? '').replace(/\s+/g, ' '),
    estado,
    grupo: texto(x.grupo, 'Grupo'),
    rfid: normalizarRfid(texto(x.rfid, 'RFID', 64)) || null,
    idExterno: texto(x.idExterno, 'ID externo'),
    requiereRevision,
    notaRevision: requiereRevision ? texto(x.notaRevision, 'Nota de revisión', 1000) : null,
  };
}

export function leerCamposFicha(tipo: TipoActivo, crudo: unknown): Record<string, string> {
  const x = (crudo ?? {}) as Record<string, unknown>;
  const campos: Record<string, string> = {};
  for (const c of camposDeTipo(tipo)) {
    const v = texto(x[c.key], c.label, MAX_LARGO_CAMPO_FICHA);
    if (v) campos[c.key] = v;
  }
  return campos;
}

function extraerNumero(nombre: string): number | null {
  const lead = nombre.match(/^(\d{1,3})\b/);
  if (lead) return parseInt(lead[1], 10);
  const trail = nombre.match(/(\d{1,3})$/);
  if (trail) return parseInt(trail[1], 10);
  return null;
}

function validarAlta(entrada: EntradaUnidad, campos: Record<string, string>) {
  const faltan: string[] = [];
  if (!entrada.nombre) faltan.push('Nombre');
  if (!entrada.grupo) faltan.push('Grupo');
  for (const key of CAMPOS_FICHA_OBLIGATORIOS) if (!campos[key]) faltan.push(etiquetaCampo(key));
  if (faltan.length) throw new ErrorInventario(`Faltan datos obligatorios: ${faltan.join(', ')}.`);
}

const COL_RFID_HISTORIAL = 'inventario_rfid_historial';

// No se usa inventario_movimientos: es el historial de stock de equipos y su pantalla no espera este tipo.
function registrarCambioRfid(
  tx: FirebaseFirestore.Transaction,
  unidadId: string,
  unidadNombre: unknown,
  rfidAnterior: string | null,
  rfidNuevo: string | null,
  email: string,
  fecha: Timestamp
) {
  tx.set(appagendaDb.collection(COL_RFID_HISTORIAL).doc(), {
    unidadId,
    unidadNombre: unidadNombre ?? '',
    rfidAnterior,
    rfidNuevo,
    usuario: email,
    fecha,
  });
}

async function rfidOcupadoEnTx(
  tx: FirebaseFirestore.Transaction,
  rfid: string | null,
  excluirId?: string
): Promise<void> {
  if (!rfid) return;
  const snap = await tx.get(appagendaDb.collection(COL_UNIDADES).where('rfid', '==', rfid));
  const otra = snap.docs.find((d) => d.id !== excluirId);
  if (otra) throw new ErrorInventario(`El RFID "${rfid}" ya está asignado a "${otra.get('nombre')}".`, 409);
}

/** Registra el tag UHF de una unidad (alta inicial o reemplazo del código viejo) y deja rastro del cambio. */
export async function asignarRfidUnidad(
  id: string,
  codigo: unknown,
  email: string
): Promise<{ rfidAnterior: string | null; rfid: string }> {
  const rfid = normalizarRfid(typeof codigo === 'string' ? codigo : '');
  if (!rfid) throw new ErrorInventario('El código del tag está vacío.');
  if (!/^[0-9A-F]{8,64}$/.test(rfid)) throw new ErrorInventario('El código del tag no es válido (debe ser hexadecimal de 8 a 64 caracteres).');
  const unidadRef = appagendaDb.collection(COL_UNIDADES).doc(id);
  return appagendaDb.runTransaction(async (tx) => {
    const [unidad, otras] = await Promise.all([
      tx.get(unidadRef),
      tx.get(appagendaDb.collection(COL_UNIDADES).where('rfid', '==', rfid)),
    ]);
    if (!unidad.exists) throw new ErrorInventario('La unidad ya no existe.', 404);
    if (unidad.get('estado') === 'dado_de_baja') throw new ErrorInventario('La unidad está dada de baja.', 409);
    const otra = otras.docs.find((d) => d.id !== id);
    if (otra) throw new ErrorInventario(`Este tag ya es de "${otra.get('nombre')}".`, 409);
    const rfidAnterior = (unidad.get('rfid') as string | null) ?? null;
    if (rfidAnterior === rfid) return { rfidAnterior, rfid };
    const ahora = Timestamp.now();
    tx.update(unidadRef, { rfid, updatedAt: ahora, updatedBy: email });
    registrarCambioRfid(tx, id, unidad.get('nombre'), rfidAnterior, rfid, email, ahora);
    return { rfidAnterior, rfid };
  });
}

/** Quita el tag de una unidad (queda sin RFID) y deja rastro del cambio. */
export async function quitarRfidUnidad(id: string, email: string): Promise<{ rfidAnterior: string | null }> {
  const unidadRef = appagendaDb.collection(COL_UNIDADES).doc(id);
  return appagendaDb.runTransaction(async (tx) => {
    const unidad = await tx.get(unidadRef);
    if (!unidad.exists) throw new ErrorInventario('La unidad ya no existe.', 404);
    if (unidad.get('estado') === 'dado_de_baja') throw new ErrorInventario('La unidad está dada de baja.', 409);
    const rfidAnterior = (unidad.get('rfid') as string | null) ?? null;
    if (!rfidAnterior) return { rfidAnterior };
    const ahora = Timestamp.now();
    tx.update(unidadRef, { rfid: null, updatedAt: ahora, updatedBy: email });
    registrarCambioRfid(tx, id, unidad.get('nombre'), rfidAnterior, null, email, ahora);
    return { rfidAnterior };
  });
}

export interface CambioRfid {
  id: string;
  unidadId: string;
  unidadNombre: string;
  rfidAnterior: string | null;
  rfidNuevo: string | null;
  usuario: string;
  fecha: string | null;
}

/** Últimos cambios de tags, de todo el inventario o de una unidad. */
export async function listarHistorialRfid(unidadId: string | null, limite = 50): Promise<CambioRfid[]> {
  const col = appagendaDb.collection(COL_RFID_HISTORIAL);
  // Por unidad se ordena en memoria: where + orderBy pediría un índice compuesto y son pocos registros.
  const snap = unidadId
    ? await col.where('unidadId', '==', unidadId).get()
    : await col.orderBy('fecha', 'desc').limit(limite).get();
  return snap.docs
    .map((d) => ({
      id: d.id,
      unidadId: String(d.get('unidadId') ?? ''),
      unidadNombre: String(d.get('unidadNombre') ?? ''),
      rfidAnterior: d.get('rfidAnterior') ?? null,
      rfidNuevo: d.get('rfidNuevo') ?? null,
      usuario: String(d.get('usuario') ?? ''),
      fecha: aIso(d.get('fecha')),
    }))
    .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''))
    .slice(0, limite);
}

export async function crearUnidadConFicha(
  entrada: EntradaUnidad,
  campos: Record<string, string>,
  email: string
): Promise<string> {
  validarAlta(entrada, campos);
  const unidadRef = appagendaDb.collection(COL_UNIDADES).doc();
  await appagendaDb.runTransaction(async (tx) => {
    await rfidOcupadoEnTx(tx, entrada.rfid);
    const grupo = await resolverGrupoEnTx(tx, entrada.grupo, email);
    const ahora = Timestamp.now();
    grupo.escribir();
    tx.set(unidadRef, {
      tipoActivo: entrada.tipoActivo,
      nombre: entrada.nombre,
      nombreOriginal: null,
      numero: extraerNumero(entrada.nombre),
      estado: entrada.estado,
      grupo: grupo.nombre,
      rfid: entrada.rfid,
      idExterno: entrada.idExterno,
      requiereRevision: entrada.requiereRevision,
      notaRevision: entrada.notaRevision,
      createdAt: ahora,
      updatedAt: ahora,
      createdBy: email,
    });
    tx.set(appagendaDb.collection(COL_FICHAS).doc(unidadRef.id), {
      unidadId: unidadRef.id,
      tipoActivo: entrada.tipoActivo,
      campos,
      origen: 'app',
      jogetId: null,
      migradoEn: null,
      updatedAt: ahora,
      updatedBy: email,
    });
  });
  return unidadRef.id;
}

export async function actualizarUnidadConFicha(
  id: string,
  entrada: EntradaUnidad,
  campos: Record<string, string>,
  email: string
): Promise<void> {
  if (!entrada.nombre) throw new ErrorInventario('El nombre de la unidad es obligatorio.');
  const unidadRef = appagendaDb.collection(COL_UNIDADES).doc(id);
  const fichaRef = appagendaDb.collection(COL_FICHAS).doc(id);
  await appagendaDb.runTransaction(async (tx) => {
    const [unidad, ficha] = await Promise.all([tx.get(unidadRef), tx.get(fichaRef)]);
    if (!unidad.exists) throw new ErrorInventario('La unidad ya no existe.', 404);
    await rfidOcupadoEnTx(tx, entrada.rfid, id);
    const grupo = await resolverGrupoEnTx(tx, entrada.grupo, email);

    const propias = new Set(camposDeTipo(entrada.tipoActivo).map((c) => c.key));
    const anteriores = (ficha.get('campos') ?? {}) as Record<string, string>;
    const conservados = Object.fromEntries(Object.entries(anteriores).filter(([k]) => !propias.has(k)));

    const ahora = Timestamp.now();
    grupo.escribir();
    tx.update(unidadRef, {
      tipoActivo: entrada.tipoActivo,
      nombre: entrada.nombre,
      numero: extraerNumero(entrada.nombre),
      estado: entrada.estado,
      grupo: grupo.nombre,
      rfid: entrada.rfid,
      idExterno: entrada.idExterno,
      requiereRevision: entrada.requiereRevision,
      notaRevision: entrada.notaRevision,
      updatedAt: ahora,
    });
    const rfidAnterior = (unidad.get('rfid') as string | null) ?? null;
    if (rfidAnterior !== entrada.rfid) {
      registrarCambioRfid(tx, id, entrada.nombre, rfidAnterior, entrada.rfid, email, ahora);
    }
    tx.set(fichaRef, {
      unidadId: id,
      tipoActivo: entrada.tipoActivo,
      campos: { ...conservados, ...campos },
      origen: 'app',
      jogetId: ficha.get('jogetId') ?? null,
      migradoEn: ficha.get('migradoEn') ?? null,
      updatedAt: ahora,
      updatedBy: email,
    });
  });
}

function aIso(v: unknown): string | null {
  const fecha = (v as { toDate?: () => Date } | null)?.toDate?.();
  return fecha ? fecha.toISOString() : null;
}

const textoONulo = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

export async function leerFichaYNovedades(
  id: string
): Promise<{ ficha: FichaEquipo | null; novedades: NovedadEquipo[] }> {
  const [ficha, novedades] = await Promise.all([
    appagendaDb.collection(COL_FICHAS).doc(id).get(),
    novedadesDeUnidad(id),
  ]);
  return {
    ficha: ficha.exists
      ? {
          unidadId: id,
          tipoActivo: ficha.get('tipoActivo'),
          campos: (ficha.get('campos') ?? {}) as Record<string, string>,
          origen: ficha.get('origen') === 'joget' ? 'joget' : 'app',
          jogetId: textoONulo(ficha.get('jogetId')),
          migradoEn: aIso(ficha.get('migradoEn')),
          updatedAt: aIso(ficha.get('updatedAt')),
          updatedBy: textoONulo(ficha.get('updatedBy')),
        }
      : null,
    novedades,
  };
}
