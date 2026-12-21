import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { verifyToken } from '../../middleware/verifyToken';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { admin, firestore } from '../../config/firebase';
import cloudinary from '../../config/cloudinary';
import { consentSchema, deleteAccountSchema } from './privacy.schema';

const router = Router();

function hashUid(uid: string): string {
  const secret = process.env.OTP_HMAC_SECRET || 'jobsinn-erasure-audit';
  return crypto.createHmac('sha256', secret).update(uid).digest('hex');
}

async function deleteDocsByQuery(query: FirebaseFirestore.Query): Promise<number> {
  const snap = await query.get();
  if (snap.empty) return 0;
  let deleted = 0;
  // Firestore batch limit 500
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = firestore.batch();
    const chunk = snap.docs.slice(i, i + 400);
    chunk.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

// POST /api/v1/privacy/consent
router.post(
  '/consent',
  verifyToken,
  combinedRateLimiter,
  validate(consentSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const body = req.body as { version: 'v1'; functional: boolean; analytics: boolean; marketing: boolean; source?: string };
      const now = new Date().toISOString();

      await firestore.collection('consent_logs').add({
        uid,
        version: body.version,
        functional: body.functional === true,
        analytics: body.analytics === true,
        marketing: body.marketing === true,
        necessary: true,
        source: body.source || 'settings',
        updatedAt: now,
        createdAt: now,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 200) : null,
      });

      // Also keep a latest pointer for easy reads by backend/admin tooling (no client access).
      await firestore.collection('users').doc(uid).set({
        consentLatest: {
          version: body.version,
          functional: body.functional === true,
          analytics: body.analytics === true,
          marketing: body.marketing === true,
          necessary: true,
          updatedAt: now,
        },
        updatedAt: now,
      }, { merge: true });

      return res.status(200).json({ message: 'Consent preferences saved.', updatedAt: now });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/v1/privacy/account
router.delete(
  '/account',
  verifyToken,
  combinedRateLimiter,
  validate(deleteAccountSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      // Explicit recent-auth / revocation check.
      const authHeader = req.headers.authorization;
      const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.split('Bearer ')[1].trim()
        : '';
      if (!token) return res.status(401).json({ error: 'Authentication required' });
      let decoded: any;
      try {
        decoded = await admin.auth().verifyIdToken(token, true);
      } catch {
        return res.status(401).json({ error: 'Recent authentication required. Please sign in again and retry.', code: 'REAUTH_REQUIRED' });
      }

      if (decoded.uid !== uid) {
        return res.status(403).json({ error: 'Token does not match authenticated user.' });
      }

      const authTime = typeof decoded.auth_time === 'number' ? decoded.auth_time : 0;
      const nowSec = Math.floor(Date.now() / 1000);
      if (!authTime || (nowSec - authTime) > 600) {
        return res.status(401).json({ error: 'Recent authentication required. Please sign in again.', code: 'REAUTH_REQUIRED' });
      }

      // Find resume for deletion.
      const talentPrivateRef = firestore.collection('talent_private').doc(uid);
      const talentPrivateSnap = await talentPrivateRef.get();
      const talentPrivate = (talentPrivateSnap.data() || {}) as { resumePublicId?: string };
      const resumePublicId = typeof talentPrivate.resumePublicId === 'string' ? talentPrivate.resumePublicId : null;

      if (resumePublicId) {
        try {
          await cloudinary.uploader.destroy(resumePublicId, { resource_type: 'raw', type: 'authenticated', invalidate: true });
        } catch (err: any) {
          // Ignore 404-like outcomes; log for manual retry.
          console.error('[account-erasure] resume delete failed (manual retry may be needed)', {
            hashedUid: hashUid(uid),
            resumePublicId,
            error: err?.message || String(err),
          });
        }
      }

      // Delete user-owned docs/collections.
      await firestore.collection('talent_private').doc(uid).delete().catch(() => undefined);
      await firestore.collection('talent_public').doc(uid).delete().catch(() => undefined);
      await firestore.collection('email_otps').doc(uid).delete().catch(() => undefined);
      await firestore.collection('users').doc(uid).delete().catch(() => undefined);

      await deleteDocsByQuery(firestore.collection('notifications').where('userId', '==', uid));
      await deleteDocsByQuery(firestore.collection('push_tokens').where('userId', '==', uid));
      // Also support uid-keyed push token docs if used.
      await firestore.collection('push_tokens').doc(uid).delete().catch(() => undefined);

      // Minimal PII-free audit event.
      const now = new Date().toISOString();
      await firestore.collection('erasure_audit').add({
        action: 'ACCOUNT_ERASURE',
        timestamp: now,
        hashedUid: hashUid(uid),
        result: 'completed',
      });

      // Delete Firebase Auth user last.
      try {
        await admin.auth().deleteUser(uid);
      } catch (err: any) {
        // If already deleted, continue.
        if (err?.code !== 'auth/user-not-found') {
          throw err;
        }
      }

      return res.status(200).json({ message: 'Account and associated data erased.' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
