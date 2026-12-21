/**
 * types/index.ts
 * Type definitions for JobsInn Backend
 */

import { Request } from 'express';

declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email?: string;
        emailVerified?: boolean;
        role?: 'talent' | 'recruiter' | 'company_admin' | 'platform_admin';
        companyId?: string;
      };
    }
  }
}

export {};