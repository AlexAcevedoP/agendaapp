import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb } from '@/../lib/firebase-admin-appagenda';

const db = appagendaDb;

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

function sanitizeModules(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input.filter((m): m is string => typeof m === 'string' && ALL_MODULE_IDS.includes(m));
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');
    const moduleId = searchParams.get('module');

    if (!email) {
      return NextResponse.json({ 
        error: 'El parámetro email es requerido' 
      }, { status: 400 });
    }

    const permissionsRef = db.collection('user_permissions');
    const snapshot = await permissionsRef
      .where('email', '==', email.toLowerCase().trim())
      .get();

    if (snapshot.empty) {
      return NextResponse.json({
        hasAccess: false,
        isAdmin: false,
        isActive: false,
        allowedModules: [],
        message: 'Usuario no encontrado en el sistema de permisos',
      });
    }

    const permissionData = snapshot.docs[0].data();
    
    if (!permissionData.isActive) {
      return NextResponse.json({
        hasAccess: false,
        isAdmin: permissionData.isAdmin || false,
        isActive: false,
        allowedModules: [],
        message: 'Su cuenta está desactivada. Contacte al administrador.',
      });
    }

    if (permissionData.isAdmin) {
      const hasAccess = moduleId ? true : true;
      return NextResponse.json({
        hasAccess,
        isAdmin: true,
        isActive: true,
        allowedModules: ALL_MODULE_IDS,
      });
    }

    const userModules = sanitizeModules(permissionData.modules);
    
    if (moduleId) {
      const hasAccess = userModules.includes(moduleId);
      return NextResponse.json({
        hasAccess,
        isAdmin: false,
        isActive: true,
        allowedModules: userModules,
        message: hasAccess ? undefined : 'No tiene permisos para acceder a este módulo.',
      });
    }

    return NextResponse.json({
      hasAccess: true,
      isAdmin: false,
      isActive: true,
      allowedModules: userModules,
    });
  } catch (error: any) {
    console.error('Error checking permissions:', error);
    return NextResponse.json({ 
      error: 'Error al verificar permisos',
      details: error.message 
    }, { status: 500 });
  }
}
