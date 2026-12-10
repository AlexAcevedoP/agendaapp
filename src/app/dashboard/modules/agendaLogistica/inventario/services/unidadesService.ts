import { db, appagendaDb } from '@/lib/firebase';
import {
  collection,
  doc,
  getDocs,
  updateDoc,
  onSnapshot,
  query,
  where,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { TipoActivo, UnidadEquipo } from '../types/unidades';

const firestoreDb = appagendaDb || db;

export const UNIDADES_COLLECTION = 'inventario_unidades';

function docToUnidad(docSnap: any): UnidadEquipo {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    tipoActivo: data.tipoActivo,
    nombre: data.nombre || '',
    nombreOriginal: data.nombreOriginal ?? null,
    numero: typeof data.numero === 'number' ? data.numero : null,
    estado: data.estado || 'activo',
    grupo: data.grupo ?? null,
    rfid: data.rfid ?? null,
    idExterno: data.idExterno ?? null,
    requiereRevision: !!data.requiereRevision,
    notaRevision: data.notaRevision ?? null,
    bajaMotivo: data.bajaMotivo ?? null,
    bajaFecha: data.bajaFecha?.toDate?.() ?? null,
    bajaPor: data.bajaPor ?? null,
    createdAt: data.createdAt?.toDate?.() || undefined,
    updatedAt: data.updatedAt?.toDate?.() || undefined,
    createdBy: data.createdBy || undefined,
  };
}

export function compareUnidades(a: UnidadEquipo, b: UnidadEquipo): number {
  if (a.tipoActivo !== b.tipoActivo) return a.tipoActivo.localeCompare(b.tipoActivo);
  const na = a.numero ?? Number.MAX_SAFE_INTEGER;
  const nb = b.numero ?? Number.MAX_SAFE_INTEGER;
  if (na !== nb) return na - nb;
  return a.nombre.localeCompare(b.nombre, 'es');
}

export function subscribeUnidades(
  onData: (unidades: UnidadEquipo[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const colRef = collection(firestoreDb, UNIDADES_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const unidades = snapshot.docs.map(docToUnidad);
      unidades.sort(compareUnidades);
      onData(unidades);
    },
    (err) => onError(err instanceof Error ? err : new Error(String(err)))
  );
}

export async function darDeBajaUnidad(id: string, motivo: string, userEmail: string): Promise<void> {
  await updateDoc(doc(firestoreDb, UNIDADES_COLLECTION, id), {
    estado: 'dado_de_baja',
    bajaMotivo: motivo.trim() || null,
    bajaFecha: Timestamp.now(),
    bajaPor: userEmail,
    updatedAt: Timestamp.now(),
  });
}

export async function reactivarUnidad(id: string): Promise<void> {
  await updateDoc(doc(firestoreDb, UNIDADES_COLLECTION, id), {
    estado: 'activo',
    bajaMotivo: null,
    bajaFecha: null,
    bajaPor: null,
    updatedAt: Timestamp.now(),
  });
}

export async function listarUnidadesDisponibles(tipo?: TipoActivo): Promise<UnidadEquipo[]> {
  const colRef = collection(firestoreDb, UNIDADES_COLLECTION);
  const q = tipo
    ? query(colRef, where('estado', '==', 'activo'), where('tipoActivo', '==', tipo))
    : query(colRef, where('estado', '==', 'activo'));
  const snap = await getDocs(q);
  const unidades = snap.docs.map(docToUnidad);
  unidades.sort(compareUnidades);
  return unidades;
}
