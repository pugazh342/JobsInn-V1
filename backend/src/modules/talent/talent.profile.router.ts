/**
 * talent.profile.router.ts
 * Talent profile split endpoints
 * PUT /api/v1/talent/profile — Zod-validated split into talent_public and talent_private
 */

import { Router, Request, Response, NextFunction } from 'express';
import { validate } from '../../middleware/validate';
import { userProfileSchema } from '../../modules/auth/auth.schema';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { admin, firestore } from '../../config/firebase';

const router = Router();

// PUT /api/v1/talent/profile
// Zod-validated split into talent_public/{uid} and talent_private/{uid}
// Authenticated talent users only
// Splits payload strictly: talent_public (anonymized discovery + blockedDomains[])
// and talent_private (fullName, email, phone, linkedinUrl, githubUrl)

router.put(
  '/profile',
  verifyToken,
  requireRole(['talent']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate payload against Zod schema
      const result = userProfileSchema.safeParse(req.body);

      if (!result.success) {
        return res.status(400).json({
          error: 'Validation failed',
          details: result.error.errors.map((err: any) => ({
            path: err.path.join('.'),
            message: err.message,
          })),
        });
      }

      const profileData = result.data;
      const uid = req.user?.uid;

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Split payload into talent_public and talent_private
      // talent_public: anonymized fields for discovery
      const talentPublicData = {
        experienceLevel: profileData.experienceLevel,
        availability: profileData.availability,
        headline: profileData.headline,
        skills: profileData.skills,
        locationPreference: profileData.locationPreference,
        remoteOnly: profileData.remoteOnly,
        expectedCompMin: profileData.expectedCompMin,
        expectedCompMax: profileData.expectedCompMax,
        currency: profileData.currency,
        blockedDomains: profileData.blockedDomains,
        updatedAt: new Date().toISOString(),
      };

      // talent_private: full PII fields
      const talentPrivateData = {
        fullName: profileData.fullName,
        email: profileData.email,
        phone: profileData.phone,
        linkedinUrl: profileData.linkedinUrl,
        githubUrl: profileData.githubUrl,
        resumePublicId: profileData.resumeFileName,
        updatedAt: new Date().toISOString(),
      };

      // Update talent_public profile
      await firestore.collection('talent_public').doc(uid).set(talentPublicData, { merge: true });

      // Update talent_private profile
      await firestore.collection('talent_private').doc(uid).set(talentPrivateData, { merge: true });

      return res.status(200).json({
        message: 'Profile updated successfully',
        talentPublic: talentPublicData,
        talentPrivateUpdated: true,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;