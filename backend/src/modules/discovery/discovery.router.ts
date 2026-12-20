/**
 * discovery.router.ts
 * Blocklist-Aware Discovery endpoint
 * GET /api/v1/discovery/talent — recruiter, company_admin
 * Queries talent_public only and excludes any candidate whose
 * experiencedMeta.blockedDomains includes the recruiter's verified company domain.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from '../../middleware/verifyToken';
import { requireRole } from '../../middleware/requireRole';
import { admin, firestore } from '../../config/firebase';

const router = Router();

// GET /api/v1/discovery/talent
// recruiter, company_admin — queries talent_public only
// excludes any candidate whose blockedDomains contains the recruiter's verified company domain

router.get(
  '/talent',
  verifyToken,
  requireRole(['recruiter', 'company_admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const userRole = req.user?.role;

      if (!uid) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      // Find the recruiter's company domain
      let recruiterCompanyDomain = '';

      if (userRole === 'recruiter') {
        // Find the recruiter's company
        const recruiterDoc = await firestore.collection('recruiters')
          .where('uid', '==', uid)
          .where('status', '==', 'active')
          .limit(1)
          .get();

        if (recruiterDoc.empty) {
          return res.status(404).json({ error: 'Recruiter not found or inactive' });
        }

        const recruiterData = recruiterDoc.docs[0].data();
        recruiterCompanyDomain = recruiterData.companyDomain || '';
      } else if (userRole === 'company_admin') {
        // Company admin - get their company domain
        const companyDoc = await firestore.collection('companies')
          .where('companyId', '==', uid)
          .limit(1)
          .get();

        if (companyDoc.empty) {
          return res.status(404).json({ error: 'Company not found' });
        }

        const companyData = companyDoc.docs[0].data();
        recruiterCompanyDomain = companyData.domain || '';
      }

      // Query talent_public only
      const talentSnap = await firestore.collection('talent_public').get();

      const filteredTalents = talentSnap.docs
        .map(doc => {
          const data = doc.data();

          // Exclude candidates whose blockedDomains contains the recruiter's company domain
          if (data.blockedDomains && data.blockedDomains.includes(recruiterCompanyDomain)) {
            return null; // Filter out this candidate
          }

          return {
            id: doc.id,
            ...data,
          };
        })
        .filter((t): t is NonNullable<typeof t> => t !== null);

      return res.status(200).json({
        talents: filteredTalents,
        domainFiltered: recruiterCompanyDomain ? recruiterCompanyDomain : undefined,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;