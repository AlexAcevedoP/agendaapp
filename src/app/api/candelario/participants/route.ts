import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '@/../lib/firebase-admin';

export const runtime = 'nodejs';

async function countParticipants(cotKey: string): Promise<number> {
  const db = getAdminDb();
  const ref = db.collection(cotKey).doc('Users').collection('Participants');
  const agg = await ref.count().get();
  return agg.data().count;
}

function normalizeCot(cot: string): string {
  const up = cot.toUpperCase();
  return up.startsWith('COT-') ? up : `COT-${up}`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const cotizacion = searchParams.get('cotizacion');
    const cotizaciones = searchParams.get('cotizaciones');

    if (!cotizacion && !cotizaciones) {
      return NextResponse.json(
        { error: 'Parámetro cotizacion o cotizaciones es requerido' },
        { status: 400 }
      );
    }

    if (cotizaciones) {
      const cotList = cotizaciones.split(',').map(c => c.trim()).filter(Boolean);

      const results: Record<string, number> = {};

      const batchSize = 5;
      for (let i = 0; i < cotList.length; i += batchSize) {
        const batch = cotList.slice(i, i + batchSize);
        const promises = batch.map(async (cot) => {
          const cotKey = normalizeCot(cot);
          try {
            const count = await countParticipants(cotKey);
            return { cotKey, count };
          } catch (error) {
            console.warn(`[API] Error en ${cotKey}:`, error);
            return { cotKey, count: 0 };
          }
        });

        const batchResults = await Promise.all(promises);
        batchResults.forEach(({ cotKey, count }) => {
          results[cotKey] = count;
        });
      }

      return NextResponse.json({
        results,
        success: true,
        total: Object.keys(results).length
      });
    }

    const cotKey = normalizeCot(cotizacion!);

    try {
      const count = await countParticipants(cotKey);

      return NextResponse.json({
        cotizacion: cotKey,
        count,
        success: true
      });
    } catch (firestoreError: any) {
      console.error(`[API] Error de Firestore para ${cotKey}:`, firestoreError);

      return NextResponse.json({
        cotizacion: cotKey,
        count: 0,
        success: true,
        note: 'Colección no existe o error'
      });
    }

  } catch (error: any) {
    console.error('[API] Error general:', error);
    return NextResponse.json(
      {
        error: 'Error interno del servidor',
        details: error.message
      },
      { status: 500 }
    );
  }
}
