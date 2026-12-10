import { appagendaDb } from './firebase-admin-appagenda';

export async function notifyControlPagosChange() {
  try {
    await appagendaDb.collection('sync').doc('control-pagos').set({
      updatedAt: Date.now(),
    });
  } catch (e) {
    console.error('Error notificando cambio en control-pagos:', e);
  }
}
