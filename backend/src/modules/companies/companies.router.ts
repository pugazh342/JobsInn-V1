/**
 * companies.router.ts
 * Company admin endpoints.
 * GET/POST /api/v1/companies/me/recruiters (company_admin)
 */

import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { requireFreshAuth } from '../../middleware/requireFreshAuth';
import { requireVerifiedEmail } from '../../middleware/requireVerifiedEmail';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { firestore } from '../../config/firebase';
import { inviteRecruiterSchema, updateCompanyProfileSchema } from './companies.schema';

const router = Router();

function toRecruiterMember(doc: FirebaseFirestore.DocumentSnapshot): {
  uid: string;
  email: string;
  fullName?: string;
  role: 'recruiter' | 'company_admin';
  status: 'active' | 'invited' | 'suspended';
  pitchesSentCount?: number;
  createdAt: string;
} {
  const data = doc.data() || {};
  const role = data.role === 'company_admin' ? 'company_admin' : 'recruiter';
  const status =
    data.status === 'active' || data.status === 'suspended' ? data.status : 'invited';

  return {
    uid: doc.id,
    email: typeof data.email === 'string' ? data.email : '',
    ...(typeof data.fullName === 'string' && data.fullName ? { fullName: data.fullName } : {}),
    role,
    status,
    ...(typeof data.pitchesSentCount === 'number' ? { pitchesSentCount: data.pitchesSentCount } : {}),
    createdAt:
      typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
  };
}

// GET /api/v1/companies/me
// Authenticated recruiter/company_admin gets their own company (from token companyId).
router.get(
  '/companies/me',
  verifyToken,
  requireRole(['company_admin', 'recruiter']),
  combinedRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(403).json({ error: 'Company context required' });
      }

      const companyDoc = await firestore.collection('companies').doc(companyId).get();
      if (!companyDoc.exists) {
        return res.status(404).json({ error: 'Company not found' });
      }

      const data = companyDoc.data() || {};
      return res.status(200).json({
        id: companyDoc.id,
        name: typeof data.name === 'string' ? data.name : '',
        domain: typeof data.domain === 'string' ? data.domain : '',
        ...(typeof data.industry === 'string' && data.industry ? { industry: data.industry } : {}),
        ...(typeof data.size === 'string' && data.size ? { size: data.size } : {}),
        ...(typeof data.website === 'string' && data.website ? { website: data.website } : {}),
        ...(typeof data.location === 'string' && data.location ? { location: data.location } : {}),
        ...(typeof data.logoUrl === 'string' && data.logoUrl ? { logoUrl: data.logoUrl } : {}),
        verificationStatus:
          data.verificationStatus === 'verified' || data.verificationStatus === 'rejected'
            ? data.verificationStatus
            : 'pending',
        ...(typeof data.verificationNote === 'string' && data.verificationNote
          ? { verificationNote: data.verificationNote }
          : {}),
        dailyPitchLimit: typeof data.dailyPitchLimit === 'number' ? data.dailyPitchLimit : 100,
        ...(typeof data.recruiterCount === 'number' ? { recruiterCount: data.recruiterCount } : {}),
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/companies/me
// company_admin updates their own company profile (companyId from token only).
router.patch(
  '/companies/me',
  verifyToken,
  requireFreshAuth,
  requireRole(['company_admin']),
  requireVerifiedEmail,
  combinedRateLimiter,
  validate(updateCompanyProfileSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(403).json({ error: 'Company context required' });
      }

      const companyRef = firestore.collection('companies').doc(companyId);
      const companyDoc = await companyRef.get();
      if (!companyDoc.exists) {
        return res.status(404).json({ error: 'Company not found' });
      }

      const body = req.body as {
        name: string;
        domain: string;
        website?: string;
        size: '1-10' | '11-50' | '51-200' | '201-500' | '500+';
        location?: string;
      };

      const now = new Date().toISOString();
      const updates: Record<string, unknown> = {
        name: body.name.trim(),
        domain: body.domain.trim().toLowerCase(),
        size: body.size,
        updatedAt: now,
      };

      if (typeof body.website === 'string' && body.website.trim()) {
        updates.website = body.website.trim();
      } else {
        // Allow clearing optional field explicitly when empty string is sent.
        updates.website = null;
      }

      if (typeof body.location === 'string' && body.location.trim()) {
        updates.location = body.location.trim();
      } else {
        updates.location = null;
      }

      await companyRef.set(updates, { merge: true });

      const updatedDoc = await companyRef.get();
      const data = updatedDoc.data() || {};
      return res.status(200).json({
        id: updatedDoc.id,
        name: typeof data.name === 'string' ? data.name : '',
        domain: typeof data.domain === 'string' ? data.domain : '',
        ...(typeof data.industry === 'string' && data.industry ? { industry: data.industry } : {}),
        ...(typeof data.size === 'string' && data.size ? { size: data.size } : {}),
        ...(typeof data.website === 'string' && data.website ? { website: data.website } : {}),
        ...(typeof data.location === 'string' && data.location ? { location: data.location } : {}),
        ...(typeof data.logoUrl === 'string' && data.logoUrl ? { logoUrl: data.logoUrl } : {}),
        verificationStatus:
          data.verificationStatus === 'verified' || data.verificationStatus === 'rejected'
            ? data.verificationStatus
            : 'pending',
        ...(typeof data.verificationNote === 'string' && data.verificationNote
          ? { verificationNote: data.verificationNote }
          : {}),
        dailyPitchLimit: typeof data.dailyPitchLimit === 'number' ? data.dailyPitchLimit : 100,
        ...(typeof data.recruiterCount === 'number' ? { recruiterCount: data.recruiterCount } : {}),
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : now,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/v1/companies/me/recruiters
// company_admin gets recruiters belonging to their company (from token/companyId).
router.get(
  '/companies/me/recruiters',
  verifyToken,
  requireRole(['company_admin']),
  combinedRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(403).json({ error: 'Company context required' });
      }

      const snap = await firestore
        .collection('users')
        .where('companyId', '==', companyId)
        .where('role', '==', 'recruiter')
        .get();

      const recruiters = snap.docs
        .map(toRecruiterMember)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      return res.status(200).json(recruiters);
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/v1/companies/me/recruiters
// company_admin invites/adds a recruiter to their company.
// Never trusts companyId from req.body.
router.post(
  '/companies/me/recruiters',
  verifyToken,
  requireRole(['company_admin']),
  combinedRateLimiter,
  validate(inviteRecruiterSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(403).json({ error: 'Company context required' });
      }

      const { email, fullName } = req.body as { email: string; fullName?: string };
      const normalizedEmail = email.trim().toLowerCase();

      // Prevent duplicate recruiter invite/member for same company+email.
      const existing = await firestore
        .collection('users')
        .where('companyId', '==', companyId)
        .where('email', '==', normalizedEmail)
        .limit(1)
        .get();

      if (!existing.empty) {
        const existingMember = toRecruiterMember(existing.docs[0]);
        return res.status(409).json({ error: 'Recruiter already exists for this company', recruiter: existingMember });
      }

      const uid = `invite_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const recruiterDoc = {
        uid,
        email: normalizedEmail,
        ...(fullName ? { fullName: fullName.trim() } : {}),
        role: 'recruiter' as const,
        companyId,
        status: 'invited' as const,
        pitchesSentCount: 0,
        createdAt: now,
        updatedAt: now,
        invitedBy: req.user?.uid ?? null,
      };

      await firestore.collection('users').doc(uid).set(recruiterDoc, { merge: false });

      return res.status(201).json({
        uid,
        email: normalizedEmail,
        ...(fullName ? { fullName: fullName.trim() } : {}),
        role: 'recruiter',
        status: 'invited',
        pitchesSentCount: 0,
        createdAt: now,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
