import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb, appagendaAuth } from '@/../lib/firebase-admin-appagenda';
import { getAdminAuth } from '@/../lib/firebase-admin';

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

async function getLastSeenByEmail(emails: string[]): Promise<Record<string, string | null>> {
  const result: Record<string, string | null> = {};
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100);
    try {
      const { users } = await appagendaAuth.getUsers(chunk.map(email => ({ email })));
      for (const u of users) {
        if (!u.email) continue;
        const times = [u.metadata.lastSignInTime, u.metadata.lastRefreshTime]
          .filter((t): t is string => !!t)
          .map(t => new Date(t).getTime())
          .filter(t => !Number.isNaN(t));
        result[u.email.toLowerCase()] = times.length ? new Date(Math.max(...times)).toISOString() : null;
      }
    } catch (error: any) {
      console.warn('No se pudo consultar la última conexión en Firebase Auth:', error?.message);
    }
  }
  return result;
}

export async function GET() {
  try {
    const permissionsRef = adminDb.collection(PERMISSIONS_COLLECTION);
    const snapshot = await permissionsRef.get();
    
    const permissions = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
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
      };
    });

    permissions.sort((a, b) => a.email.localeCompare(b.email));

    const lastSeen = await getLastSeenByEmail(
      permissions.map(p => p.email?.toLowerCase()).filter(Boolean)
    );

    return NextResponse.json({
      permissions: permissions.map(p => ({
        ...p,
        lastSeenAt: lastSeen[p.email?.toLowerCase()] ?? null,
      })),
    });
  } catch (error: any) {
    console.error('Error fetching permissions:', error);
    return NextResponse.json({ 
      error: 'Error al obtener permisos',
      details: error.message 
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, displayName, modules, isAdmin, isActive, createdBy, notes, photoURL } = body;

    if (!email) {
      return NextResponse.json({ error: 'El email es requerido' }, { status: 400 });
    }

    const permissionsRef = adminDb.collection(PERMISSIONS_COLLECTION);
    
    const existing = await permissionsRef.where('email', '==', email.toLowerCase().trim()).get();
    if (!existing.empty) {
      return NextResponse.json({ 
        error: 'Ya existe un permiso para este correo electrónico' 
      }, { status: 400 });
    }

    const now = new Date();
    const sanitizedModules = sanitizeModules(modules);
    const newPermission = {
      email: email.toLowerCase().trim(),
      displayName: displayName || null,
      modules: sanitizedModules.length ? sanitizedModules : ['dashboard'],
      isAdmin: isAdmin === true,
      isActive: isActive !== false,
      createdAt: now,
      updatedAt: now,
      createdBy: createdBy || 'admin',
      notes: notes || null,
      ...(photoURL ? { photoURL } : {}),
    };

    const docRef = await permissionsRef.add(newPermission);

    await adminDb.collection(PERMISSIONS_LOG_COLLECTION).add({
      action: 'create',
      targetEmail: email.toLowerCase().trim(),
      performedBy: createdBy || 'admin',
      details: `Permisos creados con ${modules?.length || 1} módulos. Admin: ${isAdmin}`,
      timestamp: now,
    });

    return NextResponse.json({
      success: true,
      id: docRef.id,
      message: 'Permiso creado exitosamente',
    });
  } catch (error: any) {
    console.error('Error creating permission:', error);
    return NextResponse.json({ 
      error: 'Error al crear permiso',
      details: error.message 
    }, { status: 500 });
  }
}

const FIELD_LABELS: Record<string, string> = {
  displayName: 'Nombre',
  modules: 'Módulos',
  isAdmin: 'Administrador',
  isActive: 'Estado',
  photoURL: 'Foto de perfil',
  notes: 'Notas',
};

const MODULE_LABELS: Record<string, string> = {
  'dashboard': 'Dashboard',
  'programacion-pagos': 'Programación de Pagos',
  'cuentas-cobro': 'Cuentas de cobro',
  'cuentas-cobro-aprobacion': 'Cuentas de cobro (Aprobación)',
  'cuentas-cobro-pagos': 'Cuentas de cobro (Pagos)',
  'control-pagos': 'Fopagos',
  'fopagos-contabilidad': 'Fopagos (Contabilidad)',
  'relatorias-actas': 'Relatorias de Actas',
  'relatorias-actas-readonly': 'Relatorias (Solo Lectura)',
  'contratos': 'Contratos',
  'contactos-prestadores': 'Contactos Prestadores',
  'agendas-asesorias': 'Agendas Asesorias',
  'agenda-rh': 'Agenda RH',
  'agendas-lectura': 'Agendas Lectura',
  'calendario-contabilidad': 'Calendario Contabilidad',
  'informes': 'Informes',
  'informes-aprobados': 'Informes Aprobados',
  'admin-panel': 'Panel de Administración',
};

function formatValue(field: string, value: any): string {
  if (value === null || value === undefined || value === '') return '(vacío)';
  if (field === 'isAdmin') return value ? 'Sí' : 'No';
  if (field === 'isActive') return value ? 'Activo' : 'Inactivo';
  if (field === 'photoURL') return value ? 'Imagen asignada' : 'Sin imagen';
  if (field === 'modules' && Array.isArray(value)) {
    return value.map((m: string) => MODULE_LABELS[m] || m).join(', ');
  }
  return String(value);
}

function buildChanges(prev: Record<string, any>, updates: Record<string, any>): { field: string; label: string; from: string; to: string }[] {
  const changes: { field: string; label: string; from: string; to: string }[] = [];

  for (const key of Object.keys(updates)) {
    if (key === 'updatedAt') continue;
    const oldVal = prev[key];
    const newVal = updates[key];

    if (key === 'modules' && Array.isArray(oldVal) && Array.isArray(newVal)) {
      const oldSet = new Set(oldVal);
      const newSet = new Set(newVal);
      if (oldSet.size === newSet.size && [...oldSet].every(m => newSet.has(m))) continue;
    } else if (oldVal === newVal) {
      continue;
    }

    changes.push({
      field: key,
      label: FIELD_LABELS[key] || key,
      from: formatValue(key, oldVal),
      to: formatValue(key, newVal),
    });
  }
  return changes;
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, displayName, modules, isAdmin, isActive, updatedBy, notes, targetEmail, photoURL } = body;

    if (!id) {
      return NextResponse.json({ error: 'El ID es requerido' }, { status: 400 });
    }

    const permissionRef = adminDb.collection(PERMISSIONS_COLLECTION).doc(id);
    const doc = await permissionRef.get();

    if (!doc.exists) {
      return NextResponse.json({ error: 'Permiso no encontrado' }, { status: 404 });
    }

    const prevData = doc.data() || {};
    const now = new Date();
    const updates: any = { updatedAt: now };

    if (displayName !== undefined) updates.displayName = displayName;
    if (modules !== undefined) {
      const sanitizedModules = sanitizeModules(modules);
      updates.modules = sanitizedModules.length ? sanitizedModules : ['dashboard'];
    }
    if (isAdmin !== undefined) updates.isAdmin = isAdmin;
    if (isActive !== undefined) updates.isActive = isActive;
    if (photoURL !== undefined) updates.photoURL = photoURL;
    if (notes !== undefined) updates.notes = notes;

    const changes = buildChanges(prevData, updates);

    await permissionRef.update(updates);

    if (changes.length > 0) {
      const summary = changes.map(c => `${c.label}: ${c.from} → ${c.to}`).join(' | ');
      await adminDb.collection(PERMISSIONS_LOG_COLLECTION).add({
        action: 'update',
        targetEmail: targetEmail || prevData.email || 'unknown',
        performedBy: updatedBy || 'admin',
        details: summary,
        changes,
        timestamp: now,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Permiso actualizado exitosamente',
    });
  } catch (error: any) {
    console.error('Error updating permission:', error);
    return NextResponse.json({
      error: 'Error al actualizar permiso',
      details: error.message
    }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const deletedBy = searchParams.get('deletedBy') || 'admin';
    const targetEmail = searchParams.get('email') || 'unknown';

    if (!id) {
      return NextResponse.json({ error: 'El ID es requerido' }, { status: 400 });
    }

    const permissionRef = adminDb.collection(PERMISSIONS_COLLECTION).doc(id);
    const doc = await permissionRef.get();
    
    if (!doc.exists) {
      return NextResponse.json({ error: 'Permiso no encontrado' }, { status: 404 });
    }

    await permissionRef.delete();

    let authDeleted = false;
    try {
      const adminAuth = getAdminAuth();
      const userRecord = await adminAuth.getUserByEmail(targetEmail);
      await adminAuth.deleteUser(userRecord.uid);
      authDeleted = true;
    } catch (authError: any) {
      console.warn(`No se pudo eliminar usuario de Auth (${targetEmail}):`, authError.message);
    }

    await adminDb.collection(PERMISSIONS_LOG_COLLECTION).add({
      action: 'delete',
      targetEmail,
      performedBy: deletedBy,
      details: authDeleted
        ? 'Usuario y permisos eliminados completamente'
        : 'Permisos eliminados (usuario no encontrado en Auth)',
      timestamp: new Date(),
    });

    return NextResponse.json({
      success: true,
      message: 'Permiso eliminado exitosamente',
    });
  } catch (error: any) {
    console.error('Error deleting permission:', error);
    return NextResponse.json({ 
      error: 'Error al eliminar permiso',
      details: error.message 
    }, { status: 500 });
  }
}
