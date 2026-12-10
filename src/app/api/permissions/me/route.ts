import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';

const adminDb = appagendaDb;

const PERMISSIONS_COLLECTION = 'user_permissions';

const ALL_MODULE_IDS = [
  'dashboard',
  'programacion-pagos',
  'cuentas-cobro',
  'cuentas-cobro-aprobacion',
  'cuentas-cobro-pagos',
  'control-pagos',
  'relatorias-actas',
  'relatorias-actas-readonly',
  'contratos',
  'agendas-asesorias',
  'agenda-rh',
  'agendas-lectura',
  'calendario-contabilidad',
  'contactos-prestadores',
  'admin-panel',
  'fopagos-contabilidad',
  'informes',
  'agenda-logistica',
  'quejas-sugerencias',
  'informes-aprobados',
];

function sanitizeModules(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input.filter((m): m is string => typeof m === 'string' && ALL_MODULE_IDS.includes(m));
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    if (!email) {
      return NextResponse.json({ 
        error: 'El parámetro email es requerido' 
      }, { status: 400 });
    }

    const permissionsRef = adminDb.collection(PERMISSIONS_COLLECTION);
    const snapshot = await permissionsRef
      .where('email', '==', email.toLowerCase().trim())
      .limit(1)
      .get();

    if (snapshot.empty) {
      return NextResponse.json({
        found: false,
        permission: null,
        message: 'No se encontraron permisos para este usuario',
      });
    }

    const doc = snapshot.docs[0];
    const data = doc.data();

    const permission = {
      id: doc.id,
      email: data.email,
      displayName: data.displayName || null,
      modules: sanitizeModules(data.modules),
      isAdmin: data.isAdmin === true,
      isActive: data.isActive === true,
      createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
      updatedAt: data.updatedAt?.toDate?.()?.toISOString() || new Date().toISOString(),
      createdBy: data.createdBy || 'unknown',
      notes: data.notes || null,
      photoURL: data.photoURL || null,
      sidebarOrder: sanitizeModules(data.sidebarOrder),
    };

    const allowedModules = permission.isAdmin ? ALL_MODULE_IDS : permission.modules;

    return NextResponse.json({
      found: true,
      permission,
      allowedModules,
      isAdmin: permission.isAdmin,
      isActive: permission.isActive,
    });
  } catch (error: any) {
    console.error('Error fetching user permissions:', error);
    return NextResponse.json({
      error: 'Error al obtener permisos del usuario',
      details: error.message
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.email !== 'string') {
      return NextResponse.json({ error: 'email es requerido' }, { status: 400 });
    }

    const email = body.email.toLowerCase().trim();
    const sidebarOrder = sanitizeModules(body.sidebarOrder);

    const permissionsRef = adminDb.collection(PERMISSIONS_COLLECTION);
    const snapshot = await permissionsRef.where('email', '==', email).limit(1).get();

    if (snapshot.empty) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    await snapshot.docs[0].ref.update({
      sidebarOrder,
      updatedAt: new Date(),
    });

    return NextResponse.json({ ok: true, sidebarOrder });
  } catch (error: any) {
    console.error('Error saving sidebar order:', error);
    return NextResponse.json({
      error: 'Error al guardar el orden del sidebar',
      details: error.message,
    }, { status: 500 });
  }
}
