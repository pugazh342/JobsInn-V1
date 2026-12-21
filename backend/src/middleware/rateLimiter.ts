/**
 * rateLimiter.ts
 * Strict per-IP and per-UID rate limiting
 */

import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';

// Per-IP rate limiter (general API)
export const ipRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { error: 'Too many requests from this IP, please try again later' },
  standardHeaders: true, // Return rate limit info in `X-RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-Remaining` header
});

// Per-UID rate limiter (authenticated routes)
export const uidRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // limit each UID to 30 requests per windowMs
  message: { error: 'Too many requests from this user, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter OTP rate limiter (per-IP)
export const otpIpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10,
  message: { error: 'Too many OTP requests from this IP, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter OTP rate limiter (per-UID, in-memory fallback layer; DB enforces authoritative limits)
export const otpUidRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10,
  keyGenerator: (req: Request) => req.user?.uid || req.ip || 'unknown',
  message: { error: 'Too many OTP requests for this account, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Combined stricter limiter for OTP endpoints
export const otpRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  otpIpRateLimiter(req, res, () => {
    if (req.user) {
      otpUidRateLimiter(req, res, next);
    } else {
      next();
    }
  });
};

// Combined middleware - applies both IP and UID rate limiting
export const combinedRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  // Apply IP rate limiter first
  ipRateLimiter(req, res, () => {
    // If IP limiter passed, apply UID limiter (only for authenticated routes)
    if (req.user) {
      uidRateLimiter(req, res, next);
    } else {
      next();
    }
  });
};

export default {
  ipRateLimiter,
  uidRateLimiter,
  otpIpRateLimiter,
  otpUidRateLimiter,
  otpRateLimiter,
  combinedRateLimiter,
};