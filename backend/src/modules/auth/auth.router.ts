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

const onboardRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  uidRateLimiter(req, res, next);
};

router.post(
  '/auth/onboard',
  // Exception to the default verifyToken → requireRole → rateLimiter → validate chain:
  // onboarding happens before a role claim exists, so requireRole cannot run here.
  // The controller enforces "no existing role" and returns 409 on re-onboard attempts.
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
