/**
 * validate.ts
 * Generic Zod middleware for body, params, and query returning clean 400 errors
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, z } from 'zod';

export const validate = (schema: ZodSchema, source: 'body' | 'params' | 'query' = 'body') => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req[source];

      if (!data) {
        return res.status(400).json({ error: `${source} is required` });
      }

      const result = schema.parse(data);

      // Replace parsed data on the request
      req[source] = result;

      next();
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        const issues = ((error as any).issues ?? (error as any).errors ?? []) as any[];
        return res.status(400).json({
          error: 'Validation failed',
          details: issues.map((err: any) => ({
            path: Array.isArray(err.path) ? err.path.join('.') : '',
            message: err.message,
          })),
        });
      }

      console.error('Validation error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
};

export default validate;