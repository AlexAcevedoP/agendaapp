import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { autenticarPanel, esErrorPanel, SOLO_ADMINISTRADORES } from '@/lib/auth-panel';

const adminDb = appagendaDb;
const PERMISSIONS_LOG_COLLECTION = 'permissions_log';

export async function GET(request: NextRequest) {
  const sesion = await autenticarPanel(request, SOLO_ADMINISTRADORES);
  if (esErrorPanel(sesion)) {
    return NextResponse.json({ error: sesion.error }, { status: sesion.status });
  }
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    const limitCount = Math.min(Math.max(parseInt(limitParam || '100', 10) || 100, 1), 200);
    const before = searchParams.get('before');
    const beforeDate = before ? new Date(before) : null;
    if (beforeDate && isNaN(beforeDate.getTime())) {
      return NextResponse.json({ error: 'Fecha inválida' }, { status: 400 });
    }

    let consulta = adminDb.collection(PERMISSIONS_LOG_COLLECTION).orderBy('timestamp', 'desc');
    if (beforeDate) consulta = consulta.where('timestamp', '<', beforeDate);
    const snapshot = await consulta.limit(limitCount).get();
    
    const logs = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        action: data.action,
        targetEmail: data.targetEmail,
        performedBy: data.performedBy,
        details: data.details,
        changes: data.changes || null,
        moduleId: data.moduleId || null,
        timestamp: data.timestamp?.toDate?.()?.toISOString() || new Date().toISOString(),
      };
    });

    return NextResponse.json({ logs });
  } catch (error: any) {
    console.error('Error fetching permission logs:', error);
    return NextResponse.json({ 
      error: 'Error al obtener logs',
      details: error.message 
    }, { status: 500 });
  }
}
