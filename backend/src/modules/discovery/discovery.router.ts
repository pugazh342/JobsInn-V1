/**
 * discovery.router.ts
 * Blocklist-Aware Discovery endpoint
 * GET /api/v1/discovery/talent - recruiter, company_admin
 * Queries talent_public only and excludes any candidate whose
 * experiencedMeta.blockedDomains includes the recruiter's verified company domain.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { validate } from '../../middleware/validate';
import { combinedRateLimiter } from '../../middleware/rateLimiter';
import { firestore } from '../../config/firebase';
import { discoveryTalentQuerySchema } from './discovery.schema';

const router = Router();

type PublicTalent = Record<string, any>;

// GET /api/v1/discovery/talent
router.get(
  '/discovery/talent',
  verifyToken,
  requireRole(['recruiter', 'company_admin']),
  combinedRateLimiter,
  validate(discoveryTalentQuerySchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const companyId = req.user?.companyId;
      let companyDomain = '';
      const q = req.query as {
        talentType?: 'student' | 'experienced' | '';
        experienceLevel?: 'student' | 'experienced' | '';
        opportunityType?: 'internship' | 'full_time' | 'both' | '';
        noticePeriod?: 'immediate' | '15d' | '30d' | '60d' | '90d' | '';
      };
      const talentTypeFilter = (q.talentType || q.experienceLevel || '').trim() as
        | 'student'
        | 'experienced'
        | '';
      const opportunityTypeFilter = (q.opportunityType || '').trim();
      const noticePeriodFilter = (q.noticePeriod || '').trim();

      // Resolve requesting company domain (used for blocklist enforcement).
      if (companyId) {
        const companyDoc = await firestore.collection('companies').doc(companyId).get();
        if (companyDoc.exists) {
          const company = companyDoc.data() as Record<string, any>;
          companyDomain = typeof company.domain === 'string' ? company.domain.toLowerCase().trim() : '';
        }
      }

      // Query talent_public ONLY (never talent_private).
      const talentSnap = await firestore.collection('talent_public').get();

      const cards = talentSnap.docs
        .map((doc) => {
          const data = doc.data() as PublicTalent;

          // Blocklist enforcement: exclude candidates who blocked this company domain.
          const blockedDomains: string[] = Array.isArray(data?.experiencedMeta?.blockedDomains)
            ? data.experiencedMeta.blockedDomains
            : Array.isArray(data?.blockedDomains)
              ? data.blockedDomains
              : [];

          const normalizedBlocked = blockedDomains
            .filter((d): d is string => typeof d === 'string')
            .map((d) => d.toLowerCase().trim());

          if (companyDomain && normalizedBlocked.includes(companyDomain)) {
            return null;
          }

          const resolvedTalentType =
            data.talentType === 'student' || data.talentType === 'experienced'
              ? data.talentType
              : data.experienceLevel === 'experienced'
                ? 'experienced'
                : 'student';

          if (talentTypeFilter && resolvedTalentType !== talentTypeFilter) {
            return null;
          }
          if (opportunityTypeFilter && data.opportunityType !== opportunityTypeFilter) {
            return null;
          }
          if (noticePeriodFilter && data.noticePeriod !== noticePeriodFilter) {
            return null;
          }

          // Return anonymized card only (no PII / no talent_private fields).
          return {
            id: doc.id,
            alias: typeof data.alias === 'string' && data.alias ? data.alias : `Talent ${doc.id.slice(0, 6)}`,
            headline: typeof data.headline === 'string' ? data.headline : '',
            experienceLevel: resolvedTalentType,
            talentType: resolvedTalentType,
            skills: Array.isArray(data.skills) ? data.skills.filter((s: unknown) => typeof s === 'string') : [],
            ...(typeof data.yearsOfExperience === 'number' ? { yearsOfExperience: data.yearsOfExperience } : {}),
            ...(typeof data.university === 'string' ? { university: data.university } : {}),
            ...(typeof data.graduationYear === 'number' ? { graduationYear: data.graduationYear } : {}),
            preferredLocations: Array.isArray(data.preferredLocations)
              ? data.preferredLocations.filter((s: unknown) => typeof s === 'string')
              : [],
            remotePreference:
              data.remotePreference === 'remote' || data.remotePreference === 'hybrid' || data.remotePreference === 'onsite'
                ? data.remotePreference
                : 'remote',
            availability:
              data.availability === 'active' || data.availability === 'open' || data.availability === 'paused'
                ? data.availability
                : 'open',
            ...(typeof data.expectedCompMin === 'number' ? { expectedCompMin: data.expectedCompMin } : {}),
            ...(typeof data.expectedCompMax === 'number' ? { expectedCompMax: data.expectedCompMax } : {}),
            currency: typeof data.currency === 'string' ? data.currency : 'USD',
            ...(typeof data.bio === 'string' ? { bio: data.bio } : {}),
            hasResume: typeof data.resumePublicId === 'string' ? data.resumePublicId.length > 0 : Boolean(data.hasResume),
            ...(typeof data.opportunityType === 'string' ? { opportunityType: data.opportunityType } : {}),
            ...(typeof data.noticePeriod === 'string' ? { noticePeriod: data.noticePeriod } : {}),
            ...(typeof data.college === 'string' && data.college ? { college: data.college } : {}),
            ...(typeof data.cgpa === 'number' ? { cgpa: data.cgpa } : {}),
            ...(Array.isArray(data.projectLinks) ? { projectLinks: data.projectLinks.filter((l: unknown) => typeof l === 'string') } : {}),
            ...(typeof data.buyoutNegotiable === 'boolean' ? { buyoutNegotiable: data.buyoutNegotiable } : {}),
          };
        })
        .filter((c): c is NonNullable<typeof c> => c !== null);

      return res.status(200).json(cards);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
