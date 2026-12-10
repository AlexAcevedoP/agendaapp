import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';

const db = appagendaDb;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    const permissionsRef = db.collection('user_permissions');
    
    if (email) {
      const snapshot = await permissionsRef
        .where('email', '==', email.toLowerCase().trim())
        .get();
      
      if (snapshot.empty) {
        return NextResponse.json({ 
          error: 'Usuario no encontrado en el sistema de permisos' 
        }, { status: 404 });
      }
      
      const doc = snapshot.docs[0];
      const permission = { id: doc.id, ...doc.data() };
      
      return NextResponse.json({ permission });
    }

    const snapshot = await permissionsRef.orderBy('email', 'asc').get();
    const permissions = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({ permissions });
  } catch (error: any) {
    console.error('Error fetching permissions:', error);
    return NextResponse.json({ 
      error: 'Error al obtener permisos',
      details: error.message 
    }, { status: 500 });
  }
}
