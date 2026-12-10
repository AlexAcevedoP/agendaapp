import { NextRequest, NextResponse } from 'next/server';
import { appagendaAuth, appagendaDb } from '@/../lib/firebase-admin-appagenda';
import { auth } from '@/lib/firebase';
import { sendPasswordResetEmail } from 'firebase/auth';

const adminAuth = appagendaAuth;
const adminDb = appagendaDb;
const PERMISSIONS_LOG_COLLECTION = 'permissions_log';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, performedBy } = body;

    if (!email) {
      return NextResponse.json({ error: 'El email es requerido' }, { status: 400 });
    }

    if (!performedBy) {
      return NextResponse.json({ error: 'El usuario que realiza la acción es requerido' }, { status: 400 });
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
      console.error('Error verificando usuario:', error);
      return NextResponse.json({ 
        error: 'Error al verificar usuario',
        details: error.message 
      }, { status: 500 });
    }

    await sendPasswordResetEmail(auth, normalizedEmail, {
      url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001'}/login`,
      handleCodeInApp: false,
    });

    console.log('Password reset email sent to:', normalizedEmail);

    await adminDb.collection(PERMISSIONS_LOG_COLLECTION).add({
      action: 'password_reset',
      targetEmail: normalizedEmail,
      performedBy: performedBy,
      details: 'Correo de restablecimiento de contraseña enviado',
      timestamp: new Date(),
    });

    return NextResponse.json({
      success: true,
      message: 'Correo de restablecimiento de contraseña enviado exitosamente',
    });

  } catch (error: any) {
    console.error('Error sending password reset:', error);
    return NextResponse.json({ 
      error: 'Error al enviar el correo de restablecimiento',
      details: error.message 
    }, { status: 500 });
  }
}
