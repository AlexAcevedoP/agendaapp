import { db, appagendaDb } from '@/lib/firebase';
import {
  collection,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  runTransaction,
  writeBatch,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  Equipo,
  EquipoInput,
  Movimiento,
  MovimientoInput,
} from '../types';

const firestoreDb = appagendaDb || db;

const EQUIPOS_COLLECTION = 'inventario_equipos';
const MOVIMIENTOS_COLLECTION = 'inventario_movimientos';

function docToEquipo(docSnap: any): Equipo {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    nombre: data.nombre || '',
    categoria: data.categoria || 'Otros',
    marca: data.marca || undefined,
    modelo: data.modelo || undefined,
    codigo: data.codigo || undefined,
    descripcion: data.descripcion || undefined,
    ubicacion: data.ubicacion || undefined,
    cantidadTotal: Number(data.cantidadTotal) || 0,
    cantidadDisponible: Number(data.cantidadDisponible) || 0,
    stockMinimo: Number(data.stockMinimo) || 0,
    estado: data.estado === 'inactivo' ? 'inactivo' : 'activo',
    createdAt: data.createdAt?.toDate?.() || undefined,
    updatedAt: data.updatedAt?.toDate?.() || undefined,
    createdBy: data.createdBy || undefined,
  };
}

function docToMovimiento(docSnap: any): Movimiento {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    equipoId: data.equipoId || '',
    equipoNombre: data.equipoNombre || '',
    categoria: data.categoria || 'Otros',
    tipo: data.tipo || 'entrada',
    cantidad: Number(data.cantidad) || 0,
    motivo: data.motivo || undefined,
    responsable: data.responsable || undefined,
    cotizacion: data.cotizacion || undefined,
    origenBaja: data.origenBaja || undefined,
    realizadoPor: data.realizadoPor || '',
    fecha: data.fecha?.toDate?.() || new Date(),
    disponibleDespues: Number(data.disponibleDespues) || 0,
    totalDespues: Number(data.totalDespues) || 0,
  };
}

function removeUndefined(obj: Record<string, any>): Record<string, any> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  );
}

export function subscribeEquipos(
  onData: (equipos: Equipo[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const colRef = collection(firestoreDb, EQUIPOS_COLLECTION);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const equipos = snapshot.docs.map(docToEquipo);
      equipos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      onData(equipos);
    },
    (err) => onError(err instanceof Error ? err : new Error(String(err)))
  );
}

export function subscribeMovimientos(
  onData: (movimientos: Movimiento[]) => void,
  onError: (error: Error) => void,
  max: number = 300
): Unsubscribe {
  const colRef = collection(firestoreDb, MOVIMIENTOS_COLLECTION);
  const q = query(colRef, orderBy('fecha', 'desc'), limit(max));
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map(docToMovimiento)),
    (err) => onError(err instanceof Error ? err : new Error(String(err)))
  );
}

export async function createEquipo(input: EquipoInput, userEmail: string): Promise<string> {
  const cantidadInicial = Math.max(0, Math.floor(input.cantidadInicial ?? 0));
  const now = Timestamp.now();

  const batch = writeBatch(firestoreDb);
  const equipoRef = doc(collection(firestoreDb, EQUIPOS_COLLECTION));

  batch.set(equipoRef, removeUndefined({
    nombre: input.nombre.trim(),
    categoria: input.categoria.trim(),
    marca: input.marca?.trim() || undefined,
    modelo: input.modelo?.trim() || undefined,
    codigo: input.codigo?.trim() || undefined,
    descripcion: input.descripcion?.trim() || undefined,
    ubicacion: input.ubicacion?.trim() || undefined,
    cantidadTotal: cantidadInicial,
    cantidadDisponible: cantidadInicial,
    stockMinimo: Math.max(0, Math.floor(input.stockMinimo || 0)),
    estado: input.estado,
    createdAt: now,
    updatedAt: now,
    createdBy: userEmail,
  }));

  if (cantidadInicial > 0) {
    const movRef = doc(collection(firestoreDb, MOVIMIENTOS_COLLECTION));
    batch.set(movRef, removeUndefined({
      equipoId: equipoRef.id,
      equipoNombre: input.nombre.trim(),
      categoria: input.categoria.trim(),
      tipo: 'entrada',
      cantidad: cantidadInicial,
      motivo: 'Registro inicial del equipo',
      realizadoPor: userEmail,
      fecha: now,
      disponibleDespues: cantidadInicial,
      totalDespues: cantidadInicial,
    }));
  }

  await batch.commit();
  return equipoRef.id;
}

export async function updateEquipo(id: string, input: EquipoInput): Promise<void> {
  const docRef = doc(firestoreDb, EQUIPOS_COLLECTION, id);
  await updateDoc(docRef, removeUndefined({
    nombre: input.nombre.trim(),
    categoria: input.categoria.trim(),
    marca: input.marca?.trim() || '',
    modelo: input.modelo?.trim() || '',
    codigo: input.codigo?.trim() || '',
    descripcion: input.descripcion?.trim() || '',
    ubicacion: input.ubicacion?.trim() || '',
    stockMinimo: Math.max(0, Math.floor(input.stockMinimo || 0)),
    estado: input.estado,
    updatedAt: Timestamp.now(),
  }));
}

export async function deleteEquipo(id: string): Promise<void> {
  await deleteDoc(doc(firestoreDb, EQUIPOS_COLLECTION, id));
}

export async function registrarMovimiento(input: MovimientoInput, userEmail: string): Promise<void> {
  const cantidad = Number.isFinite(input.cantidad) ? Math.floor(input.cantidad) : 0;

  await runTransaction(firestoreDb, async (transaction) => {
    const equipoRef = doc(firestoreDb, EQUIPOS_COLLECTION, input.equipoId);
    const equipoSnap = await transaction.get(equipoRef);
    if (!equipoSnap.exists()) {
      throw new Error('El equipo ya no existe en el catálogo.');
    }

    const equipo = docToEquipo(equipoSnap);
    const disponible = equipo.cantidadDisponible;
    const total = equipo.cantidadTotal;
    const enUso = total - disponible;

    let nuevoDisponible = disponible;
    let nuevoTotal = total;
    let cantidadRegistro = cantidad;

    switch (input.tipo) {
      case 'entrada': {
        if (cantidad < 1) throw new Error('La cantidad debe ser mayor a cero.');
        nuevoTotal = total + cantidad;
        nuevoDisponible = disponible + cantidad;
        break;
      }
      case 'salida': {
        if (cantidad < 1) throw new Error('La cantidad debe ser mayor a cero.');
        if (cantidad > disponible) {
          throw new Error(`Solo hay ${disponible} unidad(es) disponible(s) en bodega de "${equipo.nombre}".`);
        }
        nuevoDisponible = disponible - cantidad;
        break;
      }
      case 'devolucion': {
        if (cantidad < 1) throw new Error('La cantidad debe ser mayor a cero.');
        if (cantidad > enUso) {
          throw new Error(`Solo hay ${enUso} unidad(es) en uso de "${equipo.nombre}" para devolver.`);
        }
        nuevoDisponible = disponible + cantidad;
        break;
      }
      case 'baja': {
        if (cantidad < 1) throw new Error('La cantidad debe ser mayor a cero.');
        if (input.origenBaja === 'en-uso') {
          if (cantidad > enUso) {
            throw new Error(`Solo hay ${enUso} unidad(es) en uso de "${equipo.nombre}" para dar de baja.`);
          }
          nuevoTotal = total - cantidad;
        } else {
          if (cantidad > disponible) {
            throw new Error(`Solo hay ${disponible} unidad(es) en bodega de "${equipo.nombre}" para dar de baja.`);
          }
          nuevoTotal = total - cantidad;
          nuevoDisponible = disponible - cantidad;
        }
        break;
      }
      case 'ajuste': {
        const t = Math.floor(input.nuevoTotal ?? total);
        const d = Math.floor(input.nuevoDisponible ?? disponible);
        if (!Number.isFinite(t) || !Number.isFinite(d)) {
          throw new Error('Ingresa cantidades válidas para el ajuste.');
        }
        if (t < 0 || d < 0) throw new Error('Las cantidades no pueden ser negativas.');
        if (d > t) throw new Error('Las unidades disponibles no pueden superar el total.');
        if (t === total && d === disponible) {
          throw new Error('El ajuste no cambia ninguna cantidad.');
        }
        nuevoTotal = t;
        nuevoDisponible = d;
        cantidadRegistro = Math.abs(t - total) || Math.abs(d - disponible);
        break;
      }
    }

    const now = Timestamp.now();

    transaction.update(equipoRef, {
      cantidadTotal: nuevoTotal,
      cantidadDisponible: nuevoDisponible,
      updatedAt: now,
    });

    const movRef = doc(collection(firestoreDb, MOVIMIENTOS_COLLECTION));
    transaction.set(movRef, removeUndefined({
      equipoId: input.equipoId,
      equipoNombre: equipo.nombre,
      categoria: equipo.categoria,
      tipo: input.tipo,
      cantidad: cantidadRegistro,
      motivo: input.motivo?.trim() || undefined,
      responsable: input.responsable?.trim() || undefined,
      cotizacion: input.cotizacion?.trim() || undefined,
      origenBaja: input.tipo === 'baja' ? (input.origenBaja || 'bodega') : undefined,
      realizadoPor: userEmail,
      fecha: now,
      disponibleDespues: nuevoDisponible,
      totalDespues: nuevoTotal,
    }));
  });
}
