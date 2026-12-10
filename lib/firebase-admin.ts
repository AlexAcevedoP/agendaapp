import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const firebaseAdminConfig = {
  projectId: process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
  privateKey: (process.env.FIREBASE_ADMIN_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
};

export function getAdminAuth() {
  const app = getSistevotAdminApp();
  if (!app) {
    throw new Error(
      'Firebase Admin no está configurado. Revisa FIREBASE_ADMIN_PROJECT_ID (o NEXT_PUBLIC_FIREBASE_PROJECT_ID), FIREBASE_ADMIN_CLIENT_EMAIL y FIREBASE_ADMIN_PRIVATE_KEY.'
    );
  }
  return getAuth(app);
}

const SISTEVOT_ADMIN_APP_NAME = 'sistevot-admin';

function getSistevotAdminApp() {
  const existing = getApps().find((a) => a.name === SISTEVOT_ADMIN_APP_NAME);
  if (existing) return existing;

  const { projectId, clientEmail, privateKey } = firebaseAdminConfig;
  if (!projectId || !clientEmail || !privateKey) return null;

  try {
    return initializeApp(
      {
        credential: cert({ projectId, clientEmail, privateKey }),
      },
      SISTEVOT_ADMIN_APP_NAME
    );
  } catch (error) {
    console.error('Error al inicializar Firebase Admin (sistevot):', error);
    return null;
  }
}

export function getAdminDb(): Firestore {
  const app = getSistevotAdminApp();
  if (!app) {
    throw new Error(
      'Firebase Admin (Firestore) no está configurado. Revisa FIREBASE_ADMIN_PROJECT_ID (o NEXT_PUBLIC_FIREBASE_PROJECT_ID), FIREBASE_ADMIN_CLIENT_EMAIL y FIREBASE_ADMIN_PRIVATE_KEY.'
    );
  }
  return getFirestore(app);
}

export function getSistevotBucket() {
  const app = getSistevotAdminApp();
  const bucketName =
    process.env.FIREBASE_ADMIN_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!app || !bucketName) {
    throw new Error(
      'Firebase Admin (Storage) no está configurado. Revisa las credenciales de Admin y NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET.'
    );
  }
  return getStorage(app).bucket(bucketName);
}

export function getSistevotAdminAuth() {
  const app = getSistevotAdminApp();
  if (!app) {
    throw new Error(
      'Firebase Admin (Auth) no está configurado. Revisa FIREBASE_ADMIN_PROJECT_ID (o NEXT_PUBLIC_FIREBASE_PROJECT_ID), FIREBASE_ADMIN_CLIENT_EMAIL y FIREBASE_ADMIN_PRIVATE_KEY.'
    );
  }
  return getAuth(app);
}
