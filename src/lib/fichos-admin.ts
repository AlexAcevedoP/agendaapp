import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { registrarEvento } from '@/lib/reservas-historial';
import type { EventoFuente } from '@/app/dashboard/modules/agendaLogistica/inventario/types/historial';
import type { FichosCotizacion } from '@/app/dashboard/modules/agendaLogistica/inventario/types/fichos';

export const FICHOS_COLLECTION = 'inventario_fichos';

function docIdDeCotizacion(cotizacionId: string): string {
  return cotizacionId.replace(/[^A-Za-z0-9_-]/g, '-');
}

function aIso(valor: any): string | null {
  if (!valor) return null;
  if (typeof valor?.toDate === 'function') return valor.toDate().toISOString();
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'string') return valor;
  return null;
}

function docToFichos(doc: FirebaseFirestore.DocumentSnapshot): FichosCotizacion {
  const d = doc.data() || {};
  return {
    cotizacionId: String(d.cotizacionId || doc.id),
    clienteNombre: d.clienteNombre ?? null,
    cantidad: typeof d.cantidad === 'number' ? d.cantidad : parseInt(d.cantidad, 10) || 0,
    updatedAt: aIso(d.updatedAt),
    updatedBy: d.updatedBy ?? null,
  };
}

export async function fichosPorCotizacion(cotIds: string[]): Promise<Map<string, FichosCotizacion>> {
  const unicos = Array.from(new Set(cotIds.filter(Boolean)));
  const mapa = new Map<string, FichosCotizacion>();
  if (unicos.length === 0) return mapa;

  const refs = unicos.map((cot) => appagendaDb.collection(FICHOS_COLLECTION).doc(docIdDeCotizacion(cot)));
  const docs = await appagendaDb.getAll(...refs);
  for (const doc of docs) {
    if (!doc.exists) continue;
    const fichos = docToFichos(doc);
    mapa.set(fichos.cotizacionId, fichos);
  }
  return mapa;
}

export async function guardarFichos({
  cotizacionId,
  cantidad,
  clienteNombre,
  usuario,
  fuente,
}: {
  cotizacionId: string;
  cantidad: number;
  clienteNombre: string | null;
  usuario: string;
  fuente: EventoFuente;
}): Promise<FichosCotizacion> {
  const docId = docIdDeCotizacion(cotizacionId);
  const ref = appagendaDb.collection(FICHOS_COLLECTION).doc(docId);

  await appagendaDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const anterior = snap.exists ? docToFichos(snap).cantidad : 0;
    if (anterior === cantidad) return;

    const ahora = new Date();
    tx.set(
      ref,
      {
        cotizacionId,
        clienteNombre,
        cantidad,
        updatedAt: ahora,
        updatedBy: usuario,
        ...(snap.exists ? {} : { createdAt: ahora, createdBy: usuario }),
      },
      { merge: true }
    );

    registrarEvento(tx, {
      reservaId: `${docId}__fichos`,
      cotizacionId,
      clienteNombre,
      tipoActivo: null,
      cantidad,
      tipo: 'fichos',
      resumen:
        cantidad === 0
          ? `Ya no se mandan fichos (eran ${anterior}).`
          : anterior === 0
            ? `Se mandan ${cantidad} fichos.`
            : `Los fichos pasaron de ${anterior} a ${cantidad}.`,
      fuente,
      usuario,
      fecha: ahora,
      cantidadAnterior: anterior,
      cantidadNueva: cantidad,
    });
  });

  const final = await ref.get();
  return final.exists
    ? docToFichos(final)
    : { cotizacionId, clienteNombre, cantidad: 0, updatedAt: null, updatedBy: null };
}
