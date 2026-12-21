/**
 * Firebase Client SDK initialization (Auth + read-only Firestore for consent-gated chat).
 * Uses public VITE_FIREBASE_* environment variables ONLY — never Admin SDK credentials.
 */

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureApp(): FirebaseApp {
  if (!isFirebaseConfigured) {
    throw new Error(
      'Firebase is not configured. Please set VITE_FIREBASE_* variables in frontend/.env.',
    );
  }
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return appInstance;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(ensureApp());
  }
  return authInstance;
}

/**
 * Firestore instance used strictly for READ-ONLY onSnapshot listeners on
 * `conversations/{pitchId}/messages` when `pitch.status === "accepted"`.
 * NEVER perform direct Firestore writes from frontend/src/.
 */
export function getFirebaseFirestore(): Firestore {
  if (!dbInstance) {
    dbInstance = getFirestore(ensureApp());
  }
  return dbInstance;
}

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured ? ensureApp() : null;
export const auth: Auth | null = isFirebaseConfigured ? getFirebaseAuth() : null;
export const db: Firestore | null = isFirebaseConfigured ? getFirebaseFirestore() : null;

export async function getFirebaseMessaging(): Promise<Messaging | null> {
  if (!isFirebaseConfigured) return null;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    return getMessaging(ensureApp());
  } catch {
    return null;
  }
}

export function getFirebasePublicConfig() {
  return { ...firebaseConfig };
}
