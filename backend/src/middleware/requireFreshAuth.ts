import { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { admin } from '../config/firebase';

type JobsInnDecodedIdToken = DecodedIdToken & {
  role?: 'talent' | 'recruiter' | 'company_admin' | 'platform_admin';
  companyId?: string;
  email_verified?: boolean;
};

/**
 * Requires a fresh (non-revoked) Firebase ID token.
 * Use on sensitive endpoints (account erasure, company profile changes, resume access, admin verification).
 */
export async function requireFreshAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    const decoded = await admin.auth().verifyIdToken(token, true) as JobsInnDecodedIdToken;
    if (req.user && decoded.uid !== req.user.uid) {
      res.status(403).json({ error: 'Token does not match authenticated user.' });
      return;
    }
    // Preserve/ensure req.user fields identically to verifyToken.
    if (!req.user) {
      req.user = {
        uid: decoded.uid,
        email: decoded.email,
        emailVerified: decoded.email_verified === true,
        role: decoded.role,
        companyId: decoded.companyId,
      };
    }
    next();
  } catch {
    res.status(401).json({ error: 'Recent authentication required. Please sign in again.' });
  }
}
