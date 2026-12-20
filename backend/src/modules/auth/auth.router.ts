/**
 * auth.router.ts
 * Authentication routes
 */

import { Router, Request, Response, NextFunction } from 'express';
import { onboard } from './auth.controller';
import { validate } from '../../middleware/validate';
import { onboardSchema } from './auth.schema';
import { verifyToken } from '../../middleware/verifyToken';
import { uidRateLimiter } from '../../middleware/rateLimiter';

const router = Router();

// POST /api/v1/auth/onboard
// Authenticated user selects "talent" or "company_admin" (never "platform_admin")
// Sets Firebase Custom Claims server-side via admin.auth().setCustomUserClaims()
// Creates base users/{uid} doc (and companies/{companyId} with verificationStatus: "pending" if company_admin)
// Prevents re-onboarding if a role claim already exists (409)

// Rate limiting: per-UID for authenticated onboarding routes
const onboardRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  uidRateLimiter(req, res, next);
};

router.post(
  '/auth/onboard',
  verifyToken,
  onboardRateLimiter,
  validate(onboardSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await onboard(req, res);
    } catch (error) {
      next(error);
    }
  }
);

export default router;