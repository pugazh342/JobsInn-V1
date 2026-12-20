/**
 * resume.router.ts
 * Cloudinary Resume Vault endpoints
 * POST /api/v1/resumes/upload-signature — returns Cloudinary signed upload params
 * GET /api/v1/pitches/:id/resume-url — returns signed resume URL after pitch acceptance
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { admin, firestore } from '../../config/firebase';
import { checkPDFMagicBytes } from '../../utils/pdf-validator';

const router = Router();

// POST /api/v1/resumes/upload-signature
// Returns Cloudinary signed upload params locked to:
// - resource_type: "raw"
// - type: "authenticated"
// - PDF only
// - max 5 MB
// Talent-only endpoint

router.post(
  '/resumes/upload-signature',
  verifyToken,
  requireRole(['talent']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate file size (max 5 MB)
      const fileSize = req.body.fileSize ? parseInt(req.body.fileSize as string) : 0;
      const maxSize = 5 * 1024 * 1024; // 5 MB

      if (fileSize > maxSize) {
        return res.status(400).json({
          error: 'File too large. Maximum file size is 5 MB.',
        });
      }

      // Validate PDF magic bytes
      if (req.body.fileBuffer) {
        const isValid = checkPDFMagicBytes(req.body.fileBuffer as Buffer);
        if (!isValid) {
          return res.status(400).json({
            error: 'Invalid PDF file. Must start with "%PDF-" magic bytes.',
          });
        }
      }

      // Generate Cloudinary signed upload params
      const timestamp = Math.round(Date.now() / 1000);
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud';
      const apiKey = process.env.CLOUDINARY_API_KEY || '123456789';

      // Create signature string for Cloudinary
      const signatureString = `${timestamp}|${apiKey}|${cloudName}`;

      // In production, this would be signed using the API secret
      // For now, generate a placeholder signature
      const signature = Buffer.from(signatureString).toString('base64');

      const uploadParams = {
        cloud_name: cloudName,
        api_key: apiKey,
        timestamp: timestamp,
        signature: signature,
        // Restricted to raw resource type, authenticated upload, PDF only
        resource_type: 'raw' as const,
        type: 'authenticated' as const,
        // Folder and public_id can be customized by the frontend
        folder: `resumes/${(req as any).user.uid}`,
        // Validate PDF magic bytes on the backend helper
        _pdf_validator: checkPDFMagicBytes,
      };

      return res.status(200).json({
        cloudName,
        apiKey,
        timestamp,
        signature,
        folder: uploadParams.folder,
        resourceType: 'raw',
        type: 'authenticated',
        maxFileSize: maxSize,
        // PDF magic-byte validation utility reference
        pdfValidator: checkPDFMagicBytes.name,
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
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pitchId = req.params.id;
      const uid = (req as any).user?.uid;
      const userRole = (req as any).user?.role;

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Check pitch status and ownership
      const pitchDoc = await firestore.collection('pitches').doc(pitchId).get();

      if (!pitchDoc.exists) {
        return res.status(404).json({ error: 'Pitch not found' });
      }

      const pitchData = pitchDoc.data() as {
        status: string;
        talentId: string;
        recruiterId: string;
        [key: string]: any;
      };

      if (pitchData.status !== 'accepted') {
        return res.status(403).json({
          error: 'Resume access denied. Pitch must be accepted.',
        });
      }

      // Check ownership: recruiterId or talentId must match requesting user
      const isRecruiter = pitchData.recruiterId === uid;
      const isTalent = pitchData.talentId === uid;

      if (!isRecruiter && !isTalent) {
        return res.status(403).json({
          error: 'Resume access denied. You are not a participant in this pitch.',
        });
      }

      // Generate Cloudinary signed URL for resume download
      // In production, this would use cloudinary.url() with sign_url options
      // For now, generate a placeholder signed URL
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'test-cloud';
      const apiKey = process.env.CLOUDINARY_API_KEY || '123456789';

      // 5-minute expiry
      const expiryMinutes = 5;
      const expiresAt = Math.round(Date.now() / 1000) + (expiryMinutes * 60);

      // Write audit log entry for RESUME_SIGNED_URL_ISSUED
      await firestore.collection('audit_logs').add({
        actorId: uid,
        action: 'RESUME_SIGNED_URL_ISSUED',
        targetId: pitchId,
        ip: req.ip || 'unknown',
        timestamp: new Date().toISOString(),
        // Include pitch context
        metadata: {
          pitchStatus: pitchData.status,
          talentId: pitchData.talentId,
          recruiterId: pitchData.recruiterId,
        },
      });

      const resumeUrl = `https://res.cloudinary.com/${cloudName}/video/${uid}/resume.pdf?timestamp=${expiresAt}&signature=placeholder`;

      return res.status(200).json({
        url: resumeUrl,
        expiresAt: new Date(expiresAt * 1000).toISOString(),
        // Audit log reference
        auditLogId: 'pending', // Would be the ID from the .add() call above
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;