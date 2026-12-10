import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';

const adminDb = appagendaDb;

const PERMISSIONS_COLLECTION = 'user_permissions';
const PERMISSIONS_LOG_COLLECTION = 'permissions_log';

const ALL_MODULE_IDS = [
  'dashboard',
  'programacion-pagos',
  'cuentas-cobro',
  'cuentas-cobro-aprobacion',
  'cuentas-cobro-pagos',
  'control-pagos',
  'relatorias-actas',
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

export async function GET() {
  try {
    const permissionsRef = adminDb.collection(PERMISSIONS_COLLECTION);
    const snapshot = await permissionsRef.limit(1).get();
    
    return NextResponse.json({
      needsSetup: snapshot.empty,
      hasUsers: !snapshot.empty,
    });
  } catch (error: any) {
    console.error('Error checking setup status:', error);
    return NextResponse.json({ 
      error: 'Error al verificar estado de configuración',
      details: error.message 
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, displayName } = body;

    if (!email) {
      return NextResponse.json({ 
        error: 'El email es requerido' 
      }, { status: 400 });
    }

    const permissionsRef = adminDb.collection(PERMISSIONS_COLLECTION);
    const existingSnapshot = await permissionsRef.limit(1).get();
    
    if (!existingSnapshot.empty) {
      return NextResponse.json({ 
        error: 'Ya existe al menos un usuario configurado. No se puede usar el setup inicial.',
        alreadyConfigured: true,
      }, { status: 400 });
    }

    const emailCheck = await permissionsRef.where('email', '==', email.toLowerCase().trim()).get();
    if (!emailCheck.empty) {
      return NextResponse.json({ 
        error: 'Este email ya tiene permisos configurados' 
      }, { status: 400 });
    }

    const now = new Date();
    const newPermission = {
      email: email.toLowerCase().trim(),
      displayName: displayName || 'Administrador',
      modules: ALL_MODULE_IDS,
      isAdmin: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      createdBy: 'system-setup',
      notes: 'Primer usuario administrador creado durante la configuración inicial',
    };

    const docRef = await permissionsRef.add(newPermission);

    await adminDb.collection(PERMISSIONS_LOG_COLLECTION).add({
      action: 'create',
      targetEmail: email.toLowerCase().trim(),
      performedBy: 'system-setup',
      details: 'Administrador inicial creado durante setup',
      timestamp: now,
    });

    return NextResponse.json({
      success: true,
      message: 'Administrador creado exitosamente',
      permissionId: docRef.id,
    });
  } catch (error: any) {
    console.error('Error creating admin:', error);
    return NextResponse.json({ 
      error: 'Error al crear administrador',
      details: error.message 
    }, { status: 500 });
  }
}
