/**
 * requireRole.ts
 * Enforces Firebase Custom Claims (talent, recruiter, company_admin, platform_admin)
 * Returns 403 on mismatch
 */

import { Request, Response, NextFunction } from 'express';
import { admin } from '../config/firebase';

export const requireRole = (allowedRoles: string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const userRole = req.user.role;

      if (!userRole || !allowedRoles.includes(userRole)) {
        return res.status(403).json({ error: `Insufficient permissions. Required roles: ${allowedRoles.join(', ')}` });
      }

      next();
    } catch (error) {
      console.error('Role requirement error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
};

export default requireRole;