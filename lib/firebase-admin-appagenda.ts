import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { getAuth, Auth } from 'firebase-admin/auth';

const firebaseAdminConfig = {
  projectId: process.env.APPAGENDA_ADMIN_PROJECT_ID || 'prestadores-449be',
  clientEmail: process.env.APPAGENDA_ADMIN_CLIENT_EMAIL,
  privateKey: (process.env.APPAGENDA_ADMIN_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
};

let adminApp: App;
let adminDb: Firestore;
let adminAuth: Auth;

const APP_NAME = 'appagenda-admin';

function initializeAppAgendaAdmin() {
  const existingApp = getApps().find(app => app.name === APP_NAME);
  
  if (existingApp) {
    adminApp = existingApp;
  } else {
    try {
      adminApp = initializeApp({
        credential: cert({
          projectId: firebaseAdminConfig.projectId,
          clientEmail: firebaseAdminConfig.clientEmail,
          privateKey: firebaseAdminConfig.privateKey,
        }),
      }, APP_NAME);
    } catch (error) {
      console.error('Error initializing Firebase Admin for AppAgenda:', error);
      throw error;
    }
  }
  
  adminDb = getFirestore(adminApp);
  adminAuth = getAuth(adminApp);
  
  return { adminApp, adminDb, adminAuth };
}

const { adminDb: db, adminAuth: auth } = initializeAppAgendaAdmin();

export { db as appagendaDb, auth as appagendaAuth };
export default initializeAppAgendaAdmin;
