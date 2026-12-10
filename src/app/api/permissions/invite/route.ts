import { NextRequest, NextResponse } from 'next/server';
import { appagendaDb, appagendaAuth } from '@/../lib/firebase-admin-appagenda';

const adminAuth = appagendaAuth;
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

function sanitizeModules(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input.filter((m): m is string => typeof m === 'string' && ALL_MODULE_IDS.includes(m));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      email, 
      displayName, 
      modules, 
      isAdmin, 
      isActive, 
      createdBy, 
      notes,
      sendInvite = true 
    } = body;

    if (!email) {
      return NextResponse.json({ error: 'El email es requerido' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();
    let userCreated = false;
    let inviteLinkGenerated = false;
    let firebaseUid = '';

    try {
      const existingUser = await adminAuth.getUserByEmail(normalizedEmail);
      firebaseUid = existingUser.uid;
      console.log('Usuario ya existe en Firebase Auth:', existingUser.uid);
    } catch (authError: any) {
      if (authError.code === 'auth/user-not-found') {
        try {
          const tempPassword = generateTempPassword();
          const newUser = await adminAuth.createUser({
            email: normalizedEmail,
            displayName: displayName || undefined,
            password: tempPassword,
            emailVerified: false,
          });
          firebaseUid = newUser.uid;
          userCreated = true;
          console.log('Usuario creado en Firebase Auth:', newUser.uid);
        } catch (createError: any) {
          console.error('Error creando usuario en Auth:', createError);
          return NextResponse.json({ 
            error: 'Error al crear usuario en el sistema de autenticación',
            details: createError.message 
          }, { status: 500 });
        }
      } else {
        console.error('Error verificando usuario:', authError);
        return NextResponse.json({ 
          error: 'Error al verificar usuario',
          details: authError.message 
        }, { status: 500 });
      }
    }

    const permissionsRef = adminDb.collection(PERMISSIONS_COLLECTION);
    
    const existingPerm = await permissionsRef.where('email', '==', normalizedEmail).get();
    
    let permissionId = '';
    const now = new Date();
    
    if (!existingPerm.empty) {
      permissionId = existingPerm.docs[0].id;
      await permissionsRef.doc(permissionId).update({
        displayName: displayName || null,
        modules: (() => {
          const sanitized = sanitizeModules(modules);
          return sanitized.length ? sanitized : ['dashboard'];
        })(),
        isAdmin: isAdmin === true,
        isActive: isActive !== false,
        updatedAt: now,
        notes: notes || null,
      });
    } else {
      const newPermission = {
        email: normalizedEmail,
        displayName: displayName || null,
        modules: (() => {
          const sanitized = sanitizeModules(modules);
          return sanitized.length ? sanitized : ['dashboard'];
        })(),
        isAdmin: isAdmin === true,
        isActive: isActive !== false,
        createdAt: now,
        updatedAt: now,
        createdBy: createdBy || 'admin',
        notes: notes || null,
        firebaseUid: firebaseUid,
      };
      const docRef = await permissionsRef.add(newPermission);
      permissionId = docRef.id;
    }

    let passwordResetLink = '';
    if (sendInvite && userCreated) {
      try {
        const actionCodeSettings = {
          url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login`,
          handleCodeInApp: false,
        };
        
        passwordResetLink = await adminAuth.generatePasswordResetLink(
          normalizedEmail,
          actionCodeSettings
        );
        inviteLinkGenerated = true;
        console.log('Link de reset generado para:', normalizedEmail);
      } catch (linkError: any) {
        console.error('Error generando link de reset:', linkError);
      }
    }

    await adminDb.collection(PERMISSIONS_LOG_COLLECTION).add({
      action: existingPerm.empty ? 'invite' : 'update',
      targetEmail: normalizedEmail,
      performedBy: createdBy || 'admin',
      details: userCreated 
        ? `Usuario invitado. Auth creado: ${userCreated}. Link enviado: ${inviteLinkGenerated}`
        : `Permisos actualizados para usuario existente`,
      timestamp: now,
    });

    return NextResponse.json({
      success: true,
      message: userCreated 
        ? 'Usuario creado e invitación generada' 
        : 'Permisos actualizados para usuario existente',
      userCreated,
      inviteLinkGenerated,
      permissionId,
      firebaseUid,
      passwordResetLink: inviteLinkGenerated ? passwordResetLink : undefined,
    });

  } catch (error: any) {
    console.error('Error in invite API:', error);
    return NextResponse.json({ 
      error: 'Error al procesar la invitación',
      details: error.message 
    }, { status: 500 });
  }
}

function generateTempPassword(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
  let password = '';
  for (let i = 0; i < 16; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get('email');

    if (!email) {
      return NextResponse.json({ error: 'El email es requerido' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    try {
      await adminAuth.getUserByEmail(normalizedEmail);
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        return NextResponse.json({ 
          error: 'El usuario no existe en el sistema de autenticación' 
        }, { status: 404 });
      }
      throw error;
    }

    const actionCodeSettings = {
      url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login`,
      handleCodeInApp: false,
    };
    
    const passwordResetLink = await adminAuth.generatePasswordResetLink(
      normalizedEmail,
      actionCodeSettings
    );

    await adminDb.collection(PERMISSIONS_LOG_COLLECTION).add({
      action: 'resend_invite',
      targetEmail: normalizedEmail,
      performedBy: searchParams.get('performedBy') || 'admin',
      details: 'Link de invitación regenerado',
      timestamp: new Date(),
    });

    return NextResponse.json({
      success: true,
      message: 'Link de invitación regenerado',
      passwordResetLink,
    });

  } catch (error: any) {
    console.error('Error resending invite:', error);
    return NextResponse.json({ 
      error: 'Error al regenerar la invitación',
      details: error.message 
    }, { status: 500 });
  }
}
