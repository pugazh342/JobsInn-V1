/**
 * companies.router.ts
 * Company & Platform Admin endpoints
 * GET/POST /api/v1/companies/me/recruiters (company_admin)
 * PATCH /api/v1/admin/companies/:id/verify (platform_admin + audit_logs)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { admin, firestore } from '../../config/firebase';

const router = Router();

// GET /api/v1/companies/me/recruiters
// company_admin gets their recruiters

router.get(
  '/companies/me/recruiters',
  verifyToken,
  requireRole(['company_admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const recruitersSnap = await firestore.collection('recruiters')
        .where('companyId', '==', uid)
        .where('status', '==', 'active')
        .get();

      const recruiterList = recruitersSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));

      return res.status(200).json({
        recruiters: recruiterList,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/v1/companies/me/recruiters
// company_admin adds a new recruiter

router.post(
  '/companies/me/recruiters',
  verifyToken,
  requireRole(['company_admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { email, fullName, role } = req.body;

      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      const recruiterId = `recruiter_${uid}_${Date.now()}`;

      await firestore.collection('recruiters').doc(recruiterId).set({
        email,
        fullName,
        role: role || 'recruiter',
        companyId: uid,
        status: 'invited',
        pitchesSentCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      return res.status(201).json({
        recruiter: {
          id: recruiterId,
          email,
          fullName,
          role: role || 'recruiter',
          status: 'invited',
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/v1/admin/companies/:id/verify
// platform_admin approves/rejects company workspace and writes COMPANY_VERIFIED to audit_logs

router.patch(
  '/admin/companies/:id/verify',
  verifyToken,
  requireRole(['platform_admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.params.id;
      const { status, note } = req.body;

      if (!status || !['verified', 'rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be "verified" or "rejected".' });
      }

      const companyRef = firestore.collection('companies').doc(companyId);
      const companyDoc = await companyRef.get();

      if (!companyDoc.exists) {
        return res.status(404).json({ error: 'Company not found' });
      }

      const companyData = companyDoc.data()!;

      // Update company verification status
      await companyRef.update({
        verificationStatus: status,
        verificationNote: note,
        verifiedAt: new Date().toISOString(),
      });

      // Write audit log entry for COMPANY_VERIFIED or COMPANY_REJECTED
      await firestore.collection('audit_logs').add({
        actorId: req.user?.uid,
        action: status === 'verified' ? 'COMPANY_VERIFIED' : 'COMPANY_REJECTED',
        targetId: companyId,
        ip: req.ip || 'unknown',
        timestamp: new Date().toISOString(),
        metadata: {
          companyName: companyData.name,
          previousStatus: companyData.verificationStatus,
          newStatus: status,
          note,
        },
      });

      return res.status(200).json({
        companyId,
        verificationStatus: status,
        note,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;