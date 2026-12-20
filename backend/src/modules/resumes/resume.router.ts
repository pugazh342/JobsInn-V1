/**
 * resume.router.ts
 * Cloudinary Resume Vault endpoints
 * POST /api/v1/resumes/upload-signature - returns Cloudinary signed upload params
 * GET /api/v1/pitches/:id/resume-url - returns signed resume URL after pitch acceptance
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { firestore } from '../../config/firebase';
import cloudinary from '../../config/cloudinary';
import { writeAuditLog } from '../../utils/auditLogger';
import { resumeUrlParamsSchema, uploadSignatureBodySchema } from './resume.schema';

const router = Router();

// POST /api/v1/resumes/upload-signature
// Returns Cloudinary signed upload params locked to:
// - resource_type: "raw"
// - type: "authenticated"
// - PDF only (allowed_formats=pdf)
// - max 5 MB
// Talent-only endpoint
router.post(
  '/resumes/upload-signature',
  verifyToken,
  requireRole(['talent']),
  combinedRateLimiter,
  validate(uploadSignatureBodySchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const { fileName } = req.body as { fileName: string; contentType: 'application/pdf'; sizeBytes: number };

      const timestamp = Math.floor(Date.now() / 1000);
      const folder = 'jobsinn/resumes';
      const publicId = `${folder}/${uid}`;

      // Real Cloudinary signature (server-side, uses CLOUDINARY_API_SECRET).
      const paramsToSign: Record<string, string | number> = {
        timestamp,
        folder,
        public_id: publicId,
        type: 'authenticated',
        resource_type: 'raw',
        allowed_formats: 'pdf',
      };
      const signature = cloudinary.utils.api_sign_request(
        paramsToSign,
        process.env.CLOUDINARY_API_SECRET as string
      );

      return res.status(200).json({
        cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        apiKey: process.env.CLOUDINARY_API_KEY,
        timestamp,
        signature,
        folder,
        publicId,
        uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/raw/upload`,
        resourceType: 'raw',
        type: 'authenticated',
        allowedFormats: 'pdf',
        maxFileSizeBytes: 5 * 1024 * 1024,
        fileName,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/v1/pitches/:id/resume-url
// Verifies pitch.status === "accepted" and requester ownership
// Returns a 5-minute expiring signed URL and writes RESUME_SIGNED_URL_ISSUED to audit_logs
router.get(
  '/pitches/:id/resume-url',
  verifyToken,
  requireRole(['recruiter', 'company_admin']),
  combinedRateLimiter,
  validate(resumeUrlParamsSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pitchId = (req.params as { id: string }).id;
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const pitchDoc = await firestore.collection('pitches').doc(pitchId).get();
      if (!pitchDoc.exists) {
        return res.status(404).json({ error: 'Pitch not found' });
      }

      const pitchData = (pitchDoc.data() || {}) as {
        status?: string;
        talentId?: string;
        recruiterId?: string;
        companyId?: string;
      };

      if (pitchData.status !== 'accepted') {
        return res.status(403).json({ error: 'Resume access denied. Pitch must be accepted.' });
      }

      // Ownership: recruiter who owns the pitch, or company_admin from same company.
      const isRecruiterOwner = pitchData.recruiterId === uid;
      const isCompanyAdminOwner =
        req.user?.role === 'company_admin' &&
        !!req.user.companyId &&
        pitchData.companyId === req.user.companyId;
      if (!isRecruiterOwner && !isCompanyAdminOwner) {
        return res.status(403).json({ error: 'Resume access denied. You are not a participant in this pitch.' });
      }

      // Resolve talent's stored resume public id (never expose public URL).
      const talentId = pitchData.talentId;
      if (!talentId) {
        return res.status(404).json({ error: 'Talent resume not found' });
      }
      const talentPrivateDoc = await firestore.collection('talent_private').doc(talentId).get();
      const talentPrivate = (talentPrivateDoc.data() || {}) as { resumePublicId?: string };
      const publicId = talentPrivate.resumePublicId;
      if (!publicId || typeof publicId !== 'string') {
        return res.status(404).json({ error: 'Talent resume not found' });
      }

      const expiresAtUnix = Math.floor(Date.now() / 1000) + 300; // strict 5-minute TTL
      const url = cloudinary.utils.private_download_url(publicId, 'pdf', {
        resource_type: 'raw',
        type: 'authenticated',
        expires_at: expiresAtUnix,
      });

      await writeAuditLog({
        actorId: uid,
        action: 'RESUME_SIGNED_URL_ISSUED',
        targetId: pitchId,
        ip: req.ip,
        metadata: {
          pitchStatus: pitchData.status,
          talentId,
          recruiterId: pitchData.recruiterId ?? null,
          companyId: pitchData.companyId ?? null,
          expiresAt: expiresAtUnix,
        },
      });

      return res.status(200).json({
        url,
        expiresAt: new Date(expiresAtUnix * 1000).toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
