import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const hasMainConfig =
  !!firebaseConfig.apiKey &&
  !!firebaseConfig.projectId &&
  !!firebaseConfig.appId;

let mainDbTemp: ReturnType<typeof getFirestore> | null = null;
let mainAuthTemp: ReturnType<typeof getAuth> | null = null;
let mainStorageTemp: ReturnType<typeof getStorage> | null = null;
let prestadoresStorageTemp: ReturnType<typeof getStorage> | null = null;

try {
  if (hasMainConfig) {
    const app = !getApps().length ? initializeApp(firebaseConfig as any) : getApp();
    mainAuthTemp = getAuth(app);
    mainStorageTemp = getStorage(app);
    prestadoresStorageTemp = getStorage(
      app,
      "prestadores-447218"
    );
    mainDbTemp = getFirestore(app);
  }
} catch (err) {
  console.warn("No se pudo inicializar la app principal de Firebase:", err);
  mainDbTemp = null;
  mainAuthTemp = null;
  mainStorageTemp = null;
  prestadoresStorageTemp = null;
}

const medicalFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_STORAGE_BUCKET,
  appId: process.env.NEXT_PUBLIC_MEDICAL_FIREBASE_APP_ID,
};

let medicalDbTemp: ReturnType<typeof getFirestore> | null = null;
try {
  if (medicalFirebaseConfig.projectId) {
    const existing = getApps().find((a) => a.name === "medical");
    const medicalApp = existing ?? initializeApp(medicalFirebaseConfig as any, "medical");
    medicalDbTemp = getFirestore(medicalApp);
  }
} catch (err) {
  console.warn("No se pudo inicializar la app secundaria 'medical':", err);
}

export const medicalDb = medicalDbTemp as ReturnType<typeof getFirestore> | undefined;

const appagendaFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_APPAGENDA_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_APPAGENDA_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_APPAGENDA_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_APPAGENDA_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_APPAGENDA_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_APPAGENDA_APP_ID,
};

console.log('[Firebase Init] AppAgenda config:', {
  projectId: appagendaFirebaseConfig.projectId,
  hasApiKey: !!appagendaFirebaseConfig.apiKey,
  hasAppId: !!appagendaFirebaseConfig.appId,
});

let appagendaDbTemp: ReturnType<typeof getFirestore> | null = null;
try {
  if (appagendaFirebaseConfig.projectId) {
    const existing = getApps().find((a) => a.name === "appagenda");
    const appagendaApp = existing ?? initializeApp(appagendaFirebaseConfig as any, "appagenda");
    appagendaDbTemp = getFirestore(appagendaApp);
    // Laboratorio local: apunta esta base al emulador (no se reconecta si ya estaba conectada por HMR).
    const emulador = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST;
    if (emulador && !existing) {
      const [host, puerto] = emulador.split(":");
      connectFirestoreEmulator(appagendaDbTemp, host, Number(puerto));
    }
    console.log('[Firebase Init] AppAgenda DB inicializado correctamente');
  } else {
    console.warn('[Firebase Init] No se encontró NEXT_PUBLIC_APPAGENDA_PROJECT_ID');
  }
} catch (err) {
  console.warn("No se pudo inicializar la app 'appagenda':", err);
}

export const appagendaDb = appagendaDbTemp as ReturnType<typeof getFirestore> | undefined;

export const db: ReturnType<typeof getFirestore> =
  (appagendaDbTemp ?? mainDbTemp ?? medicalDbTemp ?? (undefined as any)) as any;

export const auth: ReturnType<typeof getAuth> =
  (mainAuthTemp ?? (undefined as any)) as any;

export const storage: ReturnType<typeof getStorage> =
  (mainStorageTemp ?? (undefined as any)) as any;

export const prestadoresStorage: ReturnType<typeof getStorage> =
  (prestadoresStorageTemp ?? storage) as any;
