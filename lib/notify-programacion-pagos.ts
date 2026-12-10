import { appagendaDb } from './firebase-admin-appagenda';

export async function notifyProgPagosChange() {
  try {
    await appagendaDb.collection('sync').doc('programacion-pagos').set({
      updatedAt: Date.now(),
    });
  } catch (e) {
    console.error('Error notificando cambio en programacion-pagos:', e);
  }
}
