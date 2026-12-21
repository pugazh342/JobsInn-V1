import { Request, Response, NextFunction } from 'express';
import { admin } from '../config/firebase';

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
    const decoded = await admin.auth().verifyIdToken(token, true);
    if (req.user && decoded.uid !== req.user.uid) {
      res.status(403).json({ error: 'Token does not match authenticated user.' });
      return;
    }
    // Preserve/ensure req.user fields identically to verifyToken.
    if (!req.user) {
      const customClaims = (decoded as any).customClaims || {};
      req.user = {
        uid: decoded.uid,
        email: decoded.email,
        emailVerified: (decoded as any).email_verified === true,
        role: customClaims.role,
        companyId: customClaims.companyId,
      };
    }
    next();
  } catch {
    res.status(401).json({ error: 'Recent authentication required. Please sign in again.' });
  }
}
