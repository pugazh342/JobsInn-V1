/**
 * resume.router.ts
 * Cloudinary Resume Vault endpoints
 * POST /api/v1/resumes/upload - server-proxied, hardened PDF upload (talent only)
 * GET  /api/v1/pitches/:id/resume-url - signed resume URL (accepted pitch participants)
 * GET  /api/v1/pitches/:id/resume-download - backend-proxied PDF download (accepted pitch participants)
 */

import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { requireVerifiedEmail } from '../../middleware/requireVerifiedEmail';
import { requireFreshAuth } from '../../middleware/requireFreshAuth';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { firestore } from '../../config/firebase';
import cloudinary from '../../config/cloudinary';
import { writeAuditLog } from '../../utils/auditLogger';
import { resumeUrlParamsSchema } from './resume.schema';
import { MAX_RESUME_BYTES, PdfValidationError, validatePdfBuffer } from './pdfSecurity';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
});

function setSafeDownloadHeaders(res: Response) {
  res.setHeader('Content-Disposition', 'attachment; filename="resume.pdf"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
}

function getSafeDownloadName(originalName: string): string {
  // Never persist or expose the original filename; keep a stable safe name.
  const base = originalName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'resume.pdf';
  return base.toLowerCase().endsWith('.pdf') ? 'resume.pdf' : 'resume.pdf';
}

async function uploadPdfToCloudinary(buffer: Buffer, publicId: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'raw',
        type: 'authenticated',
        public_id: publicId,
        overwrite: false,
      },
      (error) => {
        if (error) return reject(error);
        resolve();
      }
    );
    stream.end(buffer);
  });
}

async function deleteCloudinaryAsset(publicId: string): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'raw', type: 'authenticated', invalidate: true });
  } catch (err) {
    console.error('[resume-cleanup] failed to delete old Cloudinary asset', { publicId, err });
  }
}

async function authorizeResumeAccess(req: Request, pitchId: string): Promise<
  | { ok: true; uid: string; pitch: any; talentId: string; resumePublicId: string }
  | { ok: false; status: number; error: string }
> {
  const uid = req.user?.uid;
  if (!uid) return { ok: false, status: 401, error: 'Authentication required' };

  const pitchDoc = await firestore.collection('pitches').doc(pitchId).get();
  if (!pitchDoc.exists) return { ok: false, status: 404, error: 'Pitch not found' };

  const pitchData = (pitchDoc.data() || {}) as {
    status?: string;
    talentId?: string;
    recruiterId?: string;
    companyId?: string;
  };

  if (pitchData.status !== 'accepted') {
    return { ok: false, status: 403, error: 'Resume access denied. Pitch must be accepted.' };
  }

  const isRecruiterOwner = pitchData.recruiterId === uid;
  const isCompanyAdminOwner =
    req.user?.role === 'company_admin' &&
    !!req.user.companyId &&
    pitchData.companyId === req.user.companyId;
  if (!isRecruiterOwner && !isCompanyAdminOwner) {
    return { ok: false, status: 403, error: 'Resume access denied. You are not a participant in this pitch.' };
  }

  const talentId = pitchData.talentId;
  if (!talentId) return { ok: false, status: 404, error: 'Talent resume not found' };

  const talentPrivateDoc = await firestore.collection('talent_private').doc(talentId).get();
  const talentPrivate = (talentPrivateDoc.data() || {}) as { resumePublicId?: string };
  const publicId = talentPrivate.resumePublicId;
  if (!publicId || typeof publicId !== 'string') {
    return { ok: false, status: 404, error: 'Talent resume not found' };
  }

  return { ok: true, uid, pitch: pitchData, talentId, resumePublicId: publicId };
}

// POST /api/v1/resumes/upload-signature (legacy) - explicitly disabled.
router.post('/resumes/upload-signature', (_req: Request, res: Response) => {
  return res.status(410).json({
    error: 'Direct upload signature issuance is disabled. Use POST /api/v1/resumes/upload.',
    code: 'UPLOAD_SIGNATURE_DISABLED',
  });
});

// POST /api/v1/resumes/upload
// Server-proxied PDF upload (no direct client-to-Cloudinary upload).
router.post(
  '/resumes/upload',
  verifyToken,
  requireRole(['talent']),
  requireVerifiedEmail,
  combinedRateLimiter,
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('file')(req, res, (err: any) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'Resume PDF must be 5 MB or smaller.', code: 'PDF_TOO_LARGE' });
        }
        return res.status(400).json({ error: 'Invalid resume upload.', code: 'PDF_INVALID_UPLOAD' });
      }
      return next(err);
    });
  },
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required' });

      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file) {
        return res.status(400).json({ error: 'A PDF resume file is required.', code: 'PDF_MISSING' });
      }

      // Defense-in-depth: do not trust client MIME/extension.
      const originalName = String(file.originalname || 'resume.pdf');
      const validation = validatePdfBuffer(file.buffer, originalName, uid);

      const publicId = `jobsinn/resumes/${uid}_${crypto.randomUUID()}`;
      await uploadPdfToCloudinary(file.buffer, publicId);

      const privateRef = firestore.collection('talent_private').doc(uid);
      const existing = await privateRef.get();
      const existingData = (existing.data() || {}) as { resumePublicId?: string };
      const previousPublicId = typeof existingData.resumePublicId === 'string' ? existingData.resumePublicId : null;

      const now = new Date().toISOString();
      await privateRef.set(
        {
          resumePublicId: publicId,
          resumeFileName: 'resume.pdf',
          resumeOriginalNameSafe: getSafeDownloadName(originalName),
          resumeSha256: validation.sha256,
          resumeUpdatedAt: now,
          updatedAt: now,
        },
        { merge: true }
      );

      // Keep talent_public in sync for discovery "has resume" indicator (no PII).
      await firestore.collection('talent_public').doc(uid).set(
        { hasResume: true, resumeUpdatedAt: now, updatedAt: now },
        { merge: true }
      );

      if (previousPublicId && previousPublicId !== publicId) {
        void deleteCloudinaryAsset(previousPublicId);
      }

      return res.status(201).json({
        message: 'Resume uploaded successfully.',
        fileName: 'resume.pdf',
        resumeUpdatedAt: now,
      });
    } catch (error: any) {
      if (error instanceof PdfValidationError) {
        return res.status(400).json({ error: error.message, code: error.code });
      }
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
  requireFreshAuth,
  requireRole(['recruiter', 'company_admin']),
  combinedRateLimiter,
  validate(resumeUrlParamsSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pitchId = (req.params as { id: string }).id;
      const authz = await authorizeResumeAccess(req, pitchId);
      if (!authz.ok) return res.status(authz.status).json({ error: authz.error });

      const expiresAtUnix = Math.floor(Date.now() / 1000) + 300; // strict 5-minute TTL (<=15m)
      const url = cloudinary.utils.private_download_url(authz.resumePublicId, 'pdf', {
        expires_at: expiresAtUnix,
        attachment: true,
      });

      await writeAuditLog({
        actorId: authz.uid,
        action: 'RESUME_SIGNED_URL_ISSUED',
        targetId: pitchId,
        ip: req.ip,
        metadata: {
          pitchStatus: authz.pitch.status,
          talentId: authz.talentId,
          recruiterId: authz.pitch.recruiterId ?? null,
          companyId: authz.pitch.companyId ?? null,
          expiresAt: expiresAtUnix,
        },
      });

      setSafeDownloadHeaders(res);
      return res.status(200).json({
        url,
        expiresAt: new Date(expiresAtUnix * 1000).toISOString(),
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/v1/pitches/:id/resume-download
// Backend-proxied PDF download with safe headers (no direct Cloudinary URL exposure to browser).
router.get(
  '/pitches/:id/resume-download',
  verifyToken,
  requireFreshAuth,
  requireRole(['recruiter', 'company_admin']),
  combinedRateLimiter,
  validate(resumeUrlParamsSchema, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pitchId = (req.params as { id: string }).id;
      const authz = await authorizeResumeAccess(req, pitchId);
      if (!authz.ok) return res.status(authz.status).json({ error: authz.error });

      const expiresAtUnix = Math.floor(Date.now() / 1000) + 300; // strict 5-minute TTL
      const signedUrl = cloudinary.utils.private_download_url(authz.resumePublicId, 'pdf', {
        expires_at: expiresAtUnix,
        attachment: true,
      });

      const upstream = await fetch(signedUrl);
      if (!upstream.ok || !upstream.body) {
        return res.status(502).json({ error: 'Unable to fetch resume file.' });
      }

      await writeAuditLog({
        actorId: authz.uid,
        action: 'RESUME_SIGNED_URL_ISSUED',
        targetId: pitchId,
        ip: req.ip,
        metadata: {
          pitchStatus: authz.pitch.status,
          talentId: authz.talentId,
          recruiterId: authz.pitch.recruiterId ?? null,
          companyId: authz.pitch.companyId ?? null,
          expiresAt: expiresAtUnix,
          mode: 'proxy_download',
        },
      });

      setSafeDownloadHeaders(res);
      res.setHeader('Content-Type', 'application/pdf');
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);

      // Stream bytes through (no full-buffering for Node streams).
      const body = upstream.body as any;
      if (body && typeof Readable.fromWeb === 'function') {
        Readable.fromWeb(body as any).pipe(res);
        return;
      }
      const arrayBuffer = await upstream.arrayBuffer();
      return res.status(200).send(Buffer.from(arrayBuffer));
    } catch (error) {
      next(error);
    }
  }
);

export default router;
