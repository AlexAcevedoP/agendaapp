import type { Transaction } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import {
  MAX_LARGO_NOMBRE_GRUPO,
  claveNombreGrupo,
  compararNombresGrupo,
  normalizarNombreGrupo,
  type GrupoInventario,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/grupos';

export const COL_GRUPOS = 'inventario_grupos';
export const COL_UNIDADES = 'inventario_unidades';

const TOPE_BATCH = 450;

export class ErrorInventario extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function errorAHttp(error: unknown, contexto: string): { status: number; error: string } {
  if (error instanceof ErrorInventario) return { status: error.status, error: error.message };
  console.error(`[${contexto}]`, error);
  return { status: 500, error: 'No se pudo completar la operación. Inténtalo de nuevo.' };
}

function aIso(v: unknown): string | null {
  const fecha = (v as { toDate?: () => Date } | null)?.toDate?.();
  return fecha ? fecha.toISOString() : null;
}

function docAGrupo(d: FirebaseFirestore.DocumentSnapshot): GrupoInventario {
  const x = d.data() ?? {};
  return {
    id: d.id,
    nombre: String(x.nombre ?? ''),
    origen: x.origen === 'joget' ? 'joget' : 'app',
    createdAt: aIso(x.createdAt),
    createdBy: typeof x.createdBy === 'string' ? x.createdBy : null,
  };
}

export function validarNombreGrupo(crudo: unknown): string {
  const nombre = typeof crudo === 'string' ? normalizarNombreGrupo(crudo) : '';
  if (!nombre) throw new ErrorInventario('El nombre del grupo es obligatorio.');
  if (nombre.length > MAX_LARGO_NOMBRE_GRUPO) {
    throw new ErrorInventario(`El nombre del grupo no puede pasar de ${MAX_LARGO_NOMBRE_GRUPO} caracteres.`);
  }
  return nombre;
}

export async function listarGrupos(): Promise<GrupoInventario[]> {
  const snap = await appagendaDb.collection(COL_GRUPOS).get();
  return snap.docs.map(docAGrupo).sort((a, b) => compararNombresGrupo(a.nombre, b.nombre));
}

export async function resolverGrupoEnTx(
  tx: Transaction,
  crudo: string | null,
  email: string
): Promise<{ nombre: string | null; escribir: () => void }> {
  if (!crudo) return { nombre: null, escribir: () => {} };
  const nombre = validarNombreGrupo(crudo);
  const snap = await tx.get(appagendaDb.collection(COL_GRUPOS));
  const doc = snap.docs.find((d) => claveNombreGrupo(String(d.get('nombre') ?? '')) === claveNombreGrupo(nombre));
  if (doc) return { nombre: String(doc.get('nombre')), escribir: () => {} };
  return {
    nombre,
    escribir: () => {
      tx.set(appagendaDb.collection(COL_GRUPOS).doc(), {
        nombre,
        origen: 'app',
        createdAt: Timestamp.now(),
        createdBy: email,
      });
    },
  };
}

export async function crearGrupo(crudo: unknown, email: string): Promise<GrupoInventario> {
  const nombre = validarNombreGrupo(crudo);
  const ref = appagendaDb.collection(COL_GRUPOS).doc();
  await appagendaDb.runTransaction(async (tx) => {
    const snap = await tx.get(appagendaDb.collection(COL_GRUPOS));
    if (snap.docs.some((d) => claveNombreGrupo(String(d.get('nombre') ?? '')) === claveNombreGrupo(nombre))) {
      throw new ErrorInventario(`Ya existe un grupo llamado "${nombre}".`, 409);
    }
    tx.set(ref, { nombre, origen: 'app', createdAt: Timestamp.now(), createdBy: email });
  });
  return docAGrupo(await ref.get());
}

async function enLotes(refs: FirebaseFirestore.DocumentReference[], datos: Record<string, unknown>) {
  for (let i = 0; i < refs.length; i += TOPE_BATCH) {
    const batch = appagendaDb.batch();
    for (const ref of refs.slice(i, i + TOPE_BATCH)) batch.update(ref, datos);
    await batch.commit();
  }
}

export interface CambioGrupo {
  nombre?: unknown;
  agregar?: unknown;
  quitar?: unknown;
}

function listaDeIds(v: unknown): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || !x.trim())) {
    throw new ErrorInventario('La lista de unidades no es válida.');
  }
  return Array.from(new Set(v.map((x: string) => x.trim())));
}

export async function actualizarGrupo(id: string, cambio: CambioGrupo): Promise<GrupoInventario> {
  const ref = appagendaDb.collection(COL_GRUPOS).doc(id);
  const actual = await ref.get();
  if (!actual.exists) throw new ErrorInventario('El grupo no existe.', 404);
  let nombre = String(actual.get('nombre') ?? '');

  const agregar = listaDeIds(cambio.agregar);
  const quitar = listaDeIds(cambio.quitar);

  if (cambio.nombre !== undefined) {
    const nuevo = validarNombreGrupo(cambio.nombre);
    if (nuevo !== nombre) {
      const todos = await appagendaDb.collection(COL_GRUPOS).get();
      if (todos.docs.some((d) => d.id !== id && claveNombreGrupo(String(d.get('nombre') ?? '')) === claveNombreGrupo(nuevo))) {
        throw new ErrorInventario(`Ya existe un grupo llamado "${nuevo}".`, 409);
      }
      const unidades = await appagendaDb.collection(COL_UNIDADES).where('grupo', '==', nombre).get();
      await ref.update({ nombre: nuevo });
      await enLotes(unidades.docs.map((d) => d.ref), { grupo: nuevo, updatedAt: Timestamp.now() });
      nombre = nuevo;
    }
  }

  if (agregar.length || quitar.length) {
    const refsAgregar = agregar.map((u) => appagendaDb.collection(COL_UNIDADES).doc(u));
    const refsQuitar = quitar.map((u) => appagendaDb.collection(COL_UNIDADES).doc(u));
    const leidas = refsAgregar.length + refsQuitar.length
      ? await appagendaDb.getAll(...refsAgregar, ...refsQuitar)
      : [];
    const faltan = leidas.filter((d) => !d.exists);
    if (faltan.length) throw new ErrorInventario('Alguna de las unidades ya no existe. Recarga e inténtalo de nuevo.', 404);

    await enLotes(refsAgregar, { grupo: nombre, updatedAt: Timestamp.now() });
    const sueltas = leidas
      .slice(refsAgregar.length)
      .filter((d) => d.get('grupo') === nombre)
      .map((d) => d.ref);
    await enLotes(sueltas, { grupo: null, updatedAt: Timestamp.now() });
  }

  return docAGrupo(await ref.get());
}

export async function eliminarGrupo(id: string): Promise<void> {
  const ref = appagendaDb.collection(COL_GRUPOS).doc(id);
  const actual = await ref.get();
  if (!actual.exists) throw new ErrorInventario('El grupo no existe.', 404);
  const nombre = String(actual.get('nombre') ?? '');
  const conUnidades = await appagendaDb.collection(COL_UNIDADES).where('grupo', '==', nombre).limit(1).get();
  if (!conUnidades.empty) {
    throw new ErrorInventario('El grupo todavía tiene equipos. Quítalos o muévelos antes de eliminarlo.', 409);
  }
  await ref.delete();
}
