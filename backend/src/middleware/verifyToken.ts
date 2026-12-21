/**
 * verifyToken.ts
 * Verifies Authorization: Bearer <token> via firebase-admin
 * Rejects revoked/expired tokens (401)
 * Attaches req.user = { uid, email, role, companyId }
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { admin } from '../config/firebase';

type JobsInnDecodedIdToken = DecodedIdToken & {
  role?: 'talent' | 'recruiter' | 'company_admin' | 'platform_admin';
  companyId?: string;
  email_verified?: boolean;
};

export const verifyToken: RequestHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.split('Bearer ')[1].trim();

    if (!token) {
      return res.status(401).json({ error: 'Missing token' });
    }

    const decoded = await admin.auth().verifyIdToken(token) as JobsInnDecodedIdToken;

    // Read role and companyId strictly from top-level decoded token claims.
    // Firebase Admin SDK exposes custom claims at top-level (not decoded.customClaims).
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: decoded.email_verified === true,
      role: decoded.role,
      companyId: decoded.companyId,
    };

    next();
  } catch (error: any) {
    // Handle specific error cases
    if (error.code === 'auth/expired-id-token') {
      return res.status(401).json({ error: 'Token has expired' });
    }
    if (error.code === 'auth/invalid-id-token') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    if (error.code === 'auth/revoked-id-token') {
      return res.status(401).json({ error: 'Token has been revoked' });
    }
    if (error.message?.includes('Firebase:') || error.message?.includes('FIR')) {
      return res.status(401).json({ error: 'Authentication failed' });
    }

    console.error('Token verification error:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

export default verifyToken;