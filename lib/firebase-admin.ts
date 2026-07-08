import * as admin from 'firebase-admin';

function ensureInitialized() {
  if (admin.apps.length === 0) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      }),
    });
  }
}

export function getAdminAuth() {
  ensureInitialized();
  return admin.auth();
}

export function getFirestore() {
  ensureInitialized();
  return admin.firestore();
}
