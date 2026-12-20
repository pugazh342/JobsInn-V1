/**
 * Firebase Admin initialization for JobsInn Backend
 * Initializes firebase-admin from environment variables
 */

import admin from 'firebase-admin';
import path from 'path';

// Load env vars at module level - dotenv should be configured before this
if (!admin.apps.length) {
  // Attempt initialization - will fail gracefully if no credentials configured
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY
          ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
          : undefined,
      }),
    });
  } catch (error) {
    // If initialization fails (e.g., during tests with mocks), skip
    // The routes will handle missing admin gracefully
    if (process.env.NODE_ENV !== 'test') {
      console.error('Firebase Admin initialization error:', error);
    }
  }
}

export const adminApp = admin.app();
export const firestore = adminApp.firestore();
export const auth = adminApp.auth();

export { admin };