/**
 * admin.router.ts
 * Platform admin endpoints.
 * GET /api/v1/admin/companies
 * PATCH /api/v1/admin/companies/:id/verify
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { requireFreshAuth } from '../../middleware/requireFreshAuth';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { firestore } from '../../config/firebase';
import {
  listCompaniesQuerySchema,
  verifyCompanyBodySchema,
  verifyCompanyParamsSchema,
} from './admin.schema';

const router = Router();

function toCompany(doc: FirebaseFirestore.DocumentSnapshot) {
  const data = doc.data() || {};
  const verificationStatus =
    data.verificationStatus === 'verified' || data.verificationStatus === 'rejected'
      ? data.verificationStatus
      : 'pending';

  return {
    id: doc.id,
    name: typeof data.name === 'string' ? data.name : '',
    domain: typeof data.domain === 'string' ? data.domain : '',
    ...(typeof data.industry === 'string' && data.industry ? { industry: data.industry } : {}),
    ...(typeof data.size === 'string' && data.size ? { size: data.size } : {}),
    ...(typeof data.website === 'string' && data.website ? { website: data.website } : {}),
    ...(typeof data.logoUrl === 'string' && data.logoUrl ? { logoUrl: data.logoUrl } : {}),
    verificationStatus,
    ...(typeof data.verificationNote === 'string' && data.verificationNote
      ? { verificationNote: data.verificationNote }
      : {}),
    dailyPitchLimit:
      typeof data.dailyPitchLimit === 'number' ? data.dailyPitchLimit : 100,
    ...(typeof data.recruiterCount === 'number' ? { recruiterCount: data.recruiterCount } : {}),
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
  };
}

// GET /api/v1/admin/companies
// Platform admin lists companies, optionally filtered by verificationStatus.
router.get(
  '/admin/companies',
  verifyToken,
  requireRole(['platform_admin']),
  combinedRateLimiter,
  validate(listCompaniesQuerySchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status } = req.query as { status?: 'pending' | 'verified' | 'rejected' };

      let query: FirebaseFirestore.Query = firestore.collection('companies');
      if (status) {
        query = query.where('verificationStatus', '==', status);
      }

      const snap = await query.get();
      const companies = snap.docs
        .map(toCompany)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      return res.status(200).json(companies);
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/admin/companies/:id/verify
// Platform admin approves/rejects company and writes COMPANY_VERIFIED to audit_logs.
router.patch(
  '/admin/companies/:id/verify',
  verifyToken,
  requireFreshAuth,
  requireRole(['platform_admin']),
  combinedRateLimiter,
  validate(verifyCompanyParamsSchema, 'params'),
  validate(verifyCompanyBodySchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id: companyId } = req.params as { id: string };
      const { status, note } = req.body as { status: 'verified' | 'rejected'; note?: string };

      const companyRef = firestore.collection('companies').doc(companyId);
      const companyDoc = await companyRef.get();

      if (!companyDoc.exists) {
        return res.status(404).json({ error: 'Company not found' });
      }

      const existing = toCompany(companyDoc);
      const now = new Date().toISOString();

      await companyRef.set(
        {
          verificationStatus: status,
          ...(note ? { verificationNote: note } : { verificationNote: null }),
          updatedAt: now,
          verifiedAt: now,
          verifiedBy: req.user?.uid ?? null,
        },
        { merge: true }
      );

      // Required audit log event.
      await firestore.collection('audit_logs').add({
        actorId: req.user?.uid ?? null,
        action: 'COMPANY_VERIFIED',
        targetId: companyId,
        ip: req.ip || 'unknown',
        timestamp: now,
        metadata: {
          companyName: existing.name,
          previousStatus: existing.verificationStatus,
          newStatus: status,
          note: note ?? null,
        },
      });

      return res.status(200).json({
        ...existing,
        verificationStatus: status,
        ...(note ? { verificationNote: note } : {}),
        updatedAt: now,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
