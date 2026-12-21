import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Requires a verified email (from Firebase token claim).
 * Must run after verifyToken.
 */
export const requireVerifiedEmail: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (req.user.emailVerified !== true) {
    return res.status(403).json({
      error: 'Email verification required.',
      code: 'EMAIL_NOT_VERIFIED',
    });
  }

  return next();
};

export default requireVerifiedEmail;
