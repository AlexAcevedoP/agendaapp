import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import type {
  EventoFuente,
  EventoReserva,
  EventoReservaTipo,
} from '@/app/dashboard/modules/agendaLogistica/inventario/types/historial';
import type { ReservaEstado } from '@/app/dashboard/modules/agendaLogistica/inventario/types/reservas';
import type { TipoActivo } from '@/app/dashboard/modules/agendaLogistica/inventario/types/unidades';

export const HISTORIAL_COLLECTION = 'inventario_reservas_historial';

export interface EscritorHistorial {
  set(ref: any, data: any): unknown;
}

export interface EntradaHistorial {
  reservaId: string;
  cotizacionId: string;
  tipo: EventoReservaTipo;
  resumen: string;
  fuente: EventoFuente;
  usuario: string;
  clienteNombre?: string | null;
  tipoActivo?: TipoActivo | string | null;
  cantidad?: number | null;
  estadoAnterior?: ReservaEstado | null;
  estadoNuevo?: ReservaEstado | null;
  cantidadAnterior?: number | null;
  cantidadNueva?: number | null;
  unidadNombres?: string[];
  unidadesAgregadas?: string[];
  unidadesQuitadas?: string[];
  diaKeysAnterior?: string[];
  diaKeysNuevo?: string[];
  unidadIds?: string[];
  fecha?: Date;
  idFijo?: string;
}

export function registrarEvento(escritor: EscritorHistorial, entrada: EntradaHistorial): void {
  const coleccion = appagendaDb.collection(HISTORIAL_COLLECTION);
  const ref = entrada.idFijo ? coleccion.doc(entrada.idFijo) : coleccion.doc();

  escritor.set(ref, {
    reservaId: entrada.reservaId,
    cotizacionId: entrada.cotizacionId,
    clienteNombre: entrada.clienteNombre ?? null,
    tipoActivo: entrada.tipoActivo ?? null,
    cantidad: entrada.cantidad ?? null,
    tipo: entrada.tipo,
    resumen: entrada.resumen,
    fuente: entrada.fuente,
    usuario: entrada.usuario || 'desconocido',
    fecha: entrada.fecha ?? new Date(),
    estadoAnterior: entrada.estadoAnterior ?? null,
    estadoNuevo: entrada.estadoNuevo ?? null,
    cantidadAnterior: entrada.cantidadAnterior ?? null,
    cantidadNueva: entrada.cantidadNueva ?? null,
    unidadNombres: entrada.unidadNombres ?? [],
    unidadesAgregadas: entrada.unidadesAgregadas ?? [],
    unidadesQuitadas: entrada.unidadesQuitadas ?? [],
    diaKeysAnterior: entrada.diaKeysAnterior ?? [],
    diaKeysNuevo: entrada.diaKeysNuevo ?? [],
    unidadIds: entrada.unidadIds ?? [],
  });
}

function aIso(valor: any): string | null {
  if (!valor) return null;
  if (typeof valor?.toDate === 'function') return valor.toDate().toISOString();
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'string') return valor;
  return null;
}

function comoArray(valor: any): string[] {
  return Array.isArray(valor) ? valor.map((v) => String(v)) : [];
}

export function docToEvento(doc: FirebaseFirestore.DocumentSnapshot): EventoReserva {
  const d = doc.data() || {};
  return {
    id: doc.id,
    reservaId: String(d.reservaId || ''),
    cotizacionId: String(d.cotizacionId || ''),
    clienteNombre: d.clienteNombre ?? null,
    tipoActivo: (d.tipoActivo as TipoActivo) ?? null,
    cantidad: typeof d.cantidad === 'number' ? d.cantidad : null,
    tipo: (d.tipo || 'estado') as EventoReservaTipo,
    resumen: String(d.resumen || ''),
    fuente: (d.fuente || 'bodega') as EventoFuente,
    usuario: String(d.usuario || 'desconocido'),
    fecha: aIso(d.fecha),
    estadoAnterior: (d.estadoAnterior as ReservaEstado) ?? null,
    estadoNuevo: (d.estadoNuevo as ReservaEstado) ?? null,
    cantidadAnterior: typeof d.cantidadAnterior === 'number' ? d.cantidadAnterior : null,
    cantidadNueva: typeof d.cantidadNueva === 'number' ? d.cantidadNueva : null,
    unidadNombres: comoArray(d.unidadNombres),
    unidadesAgregadas: comoArray(d.unidadesAgregadas),
    unidadesQuitadas: comoArray(d.unidadesQuitadas),
    diaKeysAnterior: comoArray(d.diaKeysAnterior),
    diaKeysNuevo: comoArray(d.diaKeysNuevo),
    unidadIds: comoArray(d.unidadIds),
  };
}

export function diffUnidades(
  antes: { ids: string[]; nombres: string[] },
  despues: { ids: string[]; nombres: string[] }
): { agregadas: string[]; quitadas: string[] } {
  const nombreDe = (fuente: { ids: string[]; nombres: string[] }, id: string) => {
    const i = fuente.ids.indexOf(id);
    return (i >= 0 ? fuente.nombres[i] : undefined) || id;
  };

  const idsAntes = new Set(antes.ids);
  const idsDespues = new Set(despues.ids);

  return {
    agregadas: despues.ids.filter((id) => !idsAntes.has(id)).map((id) => nombreDe(despues, id)),
    quitadas: antes.ids.filter((id) => !idsDespues.has(id)).map((id) => nombreDe(antes, id)),
  };
}
