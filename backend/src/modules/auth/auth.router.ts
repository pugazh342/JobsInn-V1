/**
 * auth.router.ts
 * Authentication routes
 */

import { Router, Request, Response, NextFunction } from 'express';
import { onboard } from './auth.controller';
import { validate } from '../../middleware/validate';
import { onboardSchema, sendOtpSchema, verifyOtpSchema } from './auth.schema';
import { verifyToken } from '../../middleware/verifyToken';
import { combinedRateLimiter, otpRateLimiter, uidRateLimiter } from '../../middleware/rateLimiter';
import { verifyTurnstileToken } from './turnstile';
import { createOrRefreshOtp, verifyOtpCode } from './otp.service';
import { sendAccountActivatedEmail, sendOtpVerificationEmail } from '../mail/mail.service';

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
  // Exception to the default verifyToken  requireRole  rateLimiter  validate chain:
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

// POST /api/v1/auth/send-otp
// Sends a 6-digit email OTP (hashed at rest) with Turnstile + strict rate limits.
router.post(
  '/auth/send-otp',
  verifyToken,
  combinedRateLimiter,
  otpRateLimiter,
  validate(sendOtpSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (req.user?.emailVerified === true) {
        return res.status(200).json({ message: 'Email is already verified.' });
      }

      const { turnstileToken } = req.body as { turnstileToken?: string };
      const turnstile = await verifyTurnstileToken({
        token: turnstileToken,
        remoteIp: req.ip,
        expectedAction: process.env.TURNSTILE_EXPECTED_ACTION || undefined,
        expectedHostname: process.env.TURNSTILE_EXPECTED_HOSTNAME || undefined,
      });
      if (!turnstile.success) {
        return res.status(403).json({
          error: 'Bot verification failed. Please retry.',
          code: 'TURNSTILE_FAILED',
        });
      }

      const created = await createOrRefreshOtp(uid);
      if (!created.ok) {
        return res.status(created.status).json({
          error: created.error,
          ...(created.retryAfterSeconds ? { retryAfterSeconds: created.retryAfterSeconds } : {}),
        });
      }

      await sendOtpVerificationEmail({
        toEmail: email,
        code: created.code,
        expiresMinutes: 10,
      });

      return res.status(200).json({
        message: 'Verification code sent.',
        expiresAt: created.expiresAt,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/v1/auth/verify-otp
// Verifies 6-digit OTP, marks Firebase Auth emailVerified=true, fires non-blocking welcome email.
router.post(
  '/auth/verify-otp',
  verifyToken,
  combinedRateLimiter,
  otpRateLimiter,
  validate(verifyOtpSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const uid = req.user?.uid;
      const email = req.user?.email;
      if (!uid || !email) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (req.user?.emailVerified === true) {
        return res.status(200).json({ message: 'Email is already verified.', emailVerified: true });
      }

      const { code } = req.body as { code: string };
      const result = await verifyOtpCode(uid, code);
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error, code: result.code });
      }

      // Non-blocking welcome/activation email.
      void sendAccountActivatedEmail({
        toEmail: email,
        role: req.user?.role,
      }).catch((err) => {
        console.error('Activation email failed (non-blocking):', err);
      });

      return res.status(200).json({
        message: 'Email verified successfully.',
        emailVerified: true,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
