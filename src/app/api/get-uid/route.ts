import { NextResponse } from 'next/server';
import { getSistevotAdminAuth } from '@/../lib/firebase-admin';

export async function POST(req: Request) {
  
  try {
    const body = await req.json();
    
    const { email } = body;
    
    if (!email) {
      console.error('No se proporcionó un email');
      return NextResponse.json(
        { 
          error: 'Email es requerido',
          receivedData: body
        },
        { status: 400 }
      );
    }

    
    try {
      const auth = getSistevotAdminAuth();
      const user = await auth.getUserByEmail(email);
      
      
      
      return NextResponse.json({ 
        success: true,
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified
      });
    } catch (error: any) {
      console.error('Error al buscar usuario en Firebase Auth:', {
        error: error.message,
        code: error.code,
        stack: error.stack
      });
      
      if (error.code === 'auth/user-not-found') {
        return NextResponse.json(
          { 
            success: false,
            error: 'Usuario no encontrado',
            code: 'user-not-found'
          },
          { status: 404 }
        );
      }
      
      throw error;
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    console.error('Error en el endpoint /api/get-uid:', {
      message: errorMessage,
      stack: errorStack,
      error: JSON.stringify(error, Object.getOwnPropertyNames(error))
    });
    
    return NextResponse.json(
      { 
        success: false,
        error: 'Error interno del servidor',
        message: errorMessage,
        code: 'internal-server-error'
      },
      { status: 500 }
    );
  }
}
