import { initializeApp, getApps, deleteApp } from 'firebase/app';
import { 
  getAuth,
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export async function createUserAndSendInvite(
  email: string,
  tempPassword?: string
): Promise<{
  success: boolean;
  userCreated: boolean;
  resetEmailSent: boolean;
  error?: string;
  uid?: string;
}> {
  const normalizedEmail = email.toLowerCase().trim();
  
  const secondaryAppName = `secondary-${Date.now()}`;
  let secondaryApp = null;
  
  try {
    secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
    const secondaryAuth = getAuth(secondaryApp);

    const password = tempPassword || generateTempPassword();
    
    try {
      const userCredential = await createUserWithEmailAndPassword(
        secondaryAuth, 
        normalizedEmail, 
        password
      );
      
      await signOut(secondaryAuth);
      
      await sendPasswordResetEmail(auth, normalizedEmail);

      return {
        success: true,
        userCreated: true,
        resetEmailSent: true,
        uid: userCredential.user.uid,
      };
    } catch (createError: any) {
      if (createError.code === 'auth/email-already-in-use') {
        await sendPasswordResetEmail(auth, normalizedEmail);
        return {
          success: true,
          userCreated: false,
          resetEmailSent: true,
        };
      }
      throw createError;
    }
  } catch (error: any) {
    console.error('Error creating user:', error);
    
    let errorMessage = 'Error al crear el usuario';
    if (error.code === 'auth/invalid-email') {
      errorMessage = 'El correo electrónico no es válido';
    } else if (error.code === 'auth/weak-password') {
      errorMessage = 'Error interno de contraseña';
    } else if (error.code === 'auth/operation-not-allowed') {
      errorMessage = 'El registro de usuarios no está habilitado';
    } else if (error.code === 'auth/network-request-failed') {
      errorMessage = 'Error de conexión. Verifica tu conexión a internet e intenta de nuevo.';
    } else if (error.code === 'auth/too-many-requests') {
      errorMessage = 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';
    }

    return {
      success: false,
      userCreated: false,
      resetEmailSent: false,
      error: errorMessage,
    };
  } finally {
    if (secondaryApp) {
      try {
        await deleteApp(secondaryApp);
      } catch (e) {}
    }
  }
}

export async function sendInviteEmail(email: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await sendPasswordResetEmail(auth, email.toLowerCase().trim());
    return { success: true };
  } catch (error: any) {
    console.error('Error sending reset email:', error);
    return {
      success: false,
      error: error.code === 'auth/user-not-found' 
        ? 'El usuario no existe en el sistema'
        : 'Error al enviar el correo',
    };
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
