import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

const prestadoresBucket = process.env.NEXT_PUBLIC_PRESTADORES_STORAGE_BUCKET || firebaseConfig.storageBucket;
export const prestadoresStorage = getStorage(app, prestadoresBucket || undefined);

let medicalDb: ReturnType<typeof getFirestore> | null = null;
try {
  const medicalProjectId = process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_PROJECT_ID;
  const medicalApiKey = process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_API_KEY;
  const medicalAppId = process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_APP_ID;
  const medicalAuthDomain = process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_AUTH_DOMAIN;
  const medicalStorageBucket = process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_STORAGE_BUCKET;
  const medicalMessagingSenderId = process.env.NEXT_PUBLIC_MEDICAL_MESSAGING_SENDER_ID;

  if (medicalProjectId && medicalApiKey && medicalAppId) {
    const medicalConfig = {
      apiKey: medicalApiKey,
      authDomain: medicalAuthDomain,
      projectId: medicalProjectId,
      storageBucket: medicalStorageBucket,
      messagingSenderId: medicalMessagingSenderId,
      appId: medicalAppId,
    };
    const medicalAppName = 'medical-app';
    const existing = getApps().find(a => a.name === medicalAppName);
    const medicalApp = existing ?? initializeApp(medicalConfig, medicalAppName);
    medicalDb = getFirestore(medicalApp);
  }
} catch (err) {
  medicalDb = null;
}

export { medicalDb };

let appagendaDb: ReturnType<typeof getFirestore> | null = null;
try {
  const appagendaProjectId = process.env.NEXT_PUBLIC_APPAGENDA_PROJECT_ID;
  const appagendaApiKey = process.env.NEXT_PUBLIC_APPAGENDA_API_KEY;
  const appagendaAppId = process.env.NEXT_PUBLIC_APPAGENDA_APP_ID;
  const appagendaAuthDomain = process.env.NEXT_PUBLIC_APPAGENDA_AUTH_DOMAIN;
  const appagendaStorageBucket = process.env.NEXT_PUBLIC_APPAGENDA_STORAGE_BUCKET;
  const appagendaMessagingSenderId = process.env.NEXT_PUBLIC_APPAGENDA_MESSAGING_SENDER_ID;

  if (appagendaProjectId && appagendaApiKey && appagendaAppId) {
    const appagendaConfig = {
      apiKey: appagendaApiKey,
      authDomain: appagendaAuthDomain,
      projectId: appagendaProjectId,
      storageBucket: appagendaStorageBucket,
      messagingSenderId: appagendaMessagingSenderId,
      appId: appagendaAppId,
    };
    const appagendaAppName = 'appagenda-client';
    const existing = getApps().find(a => a.name === appagendaAppName);
    const appagendaApp = existing ?? initializeApp(appagendaConfig, appagendaAppName);
    appagendaDb = getFirestore(appagendaApp);
  }
} catch (err) {
  console.error('Error initializing AppAgenda Firebase:', err);
  appagendaDb = null;
}

export { appagendaDb };
