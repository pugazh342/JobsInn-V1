/**
 * talent.profile.router.ts
 * Talent profile split endpoints
 * PUT /api/v1/talent/profile - Zod-validated split into talent_public and talent_private
 */

import { Router, Request, Response, NextFunction } from 'express';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { userProfileSchema } from '../auth/auth.schema';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { requireVerifiedEmail } from '../../middleware/requireVerifiedEmail';
import { firestore } from '../../config/firebase';

const router = Router();

// PUT /api/v1/talent/profile
// Authenticated talent users only.
// Splits payload strictly: talent_public (anonymized discovery + blockedDomains[])
// and talent_private (fullName, email, phone, linkedinUrl, githubUrl)
router.put(
  '/talent/profile',
  verifyToken,
  requireRole(['talent']),
  requireVerifiedEmail,
  combinedRateLimiter,
  validate(userProfileSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profileData = req.body as any;
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const resolvedTalentType =
        profileData.talentType ?? profileData.experienceLevel ?? null;
      const isStudent = resolvedTalentType === 'student';

      // talent_public: anonymized fields for discovery (no PII)
      const talentPublicData: Record<string, unknown> = {
        experienceLevel: resolvedTalentType,
        talentType: resolvedTalentType,
        availability: profileData.availability ?? 'open',
        headline: profileData.headline ?? '',
        skills: Array.isArray(profileData.skills) ? profileData.skills : [],
        locationPreference: profileData.locationPreference ?? null,
        remotePreference: profileData.remoteOnly ?? 'remote',
        preferredLocations: profileData.preferredLocations ?? [],
        expectedCompMin: profileData.expectedCompMin ?? null,
        expectedCompMax: profileData.expectedCompMax ?? null,
        currency: profileData.currency ?? 'USD',
        experiencedMeta: {
          blockedDomains: Array.isArray(profileData.blockedDomains) ? profileData.blockedDomains : [],
        },
        // keep legacy mirror for compatibility with existing readers
        blockedDomains: Array.isArray(profileData.blockedDomains) ? profileData.blockedDomains : [],
        updatedAt: new Date().toISOString(),
      };

      // V2 fields (optional, backward-compatible) - only set when provided to avoid clobbering.
      if (profileData.college !== undefined) talentPublicData.college = profileData.college || null;
      if (profileData.graduationYear !== undefined)
        talentPublicData.graduationYear = profileData.graduationYear ?? null;
      if (profileData.cgpa !== undefined) talentPublicData.cgpa = profileData.cgpa ?? null;
      if (profileData.projectLinks !== undefined)
        talentPublicData.projectLinks = Array.isArray(profileData.projectLinks)
          ? profileData.projectLinks
          : [];
      if (profileData.opportunityType !== undefined)
        talentPublicData.opportunityType = profileData.opportunityType ?? null;
      if (profileData.noticePeriod !== undefined)
        talentPublicData.noticePeriod = profileData.noticePeriod ?? null;
      if (profileData.buyoutNegotiable !== undefined)
        talentPublicData.buyoutNegotiable = profileData.buyoutNegotiable ?? null;

      // talent_private: PII only
      const talentPrivateData = {
        fullName: profileData.fullName,
        email: profileData.email ?? req.user?.email ?? null,
        phone: profileData.phone ?? null,
        linkedinUrl: profileData.linkedinUrl ?? null,
        githubUrl: profileData.githubUrl ?? null,
        resumePublicId: profileData.resumeFileName ?? null,
        updatedAt: new Date().toISOString(),
      };

      await firestore.collection('talent_public').doc(uid).set(talentPublicData, { merge: true });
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
