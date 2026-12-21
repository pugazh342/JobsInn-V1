/**
 * src/server.ts
 * Express application setup with middleware and routes
 */

import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import crypto from 'node:crypto';
import { ipRateLimiter } from './middleware/rateLimiter';
import authRouter from './modules/auth/auth.router';
import companiesRouter from './modules/companies/companies.router';
import adminRouter from './modules/admin/admin.router';
import discoveryRouter from './modules/discovery/discovery.router';
import pitchesRouter from './modules/pitches/pitches.router';
import resumeRouter from './modules/resumes/resume.router';
import talentProfileRouter from './modules/talent/talent.profile.router';
import notificationsRouter from './modules/notifications/notifications.router';
import privacyRouter from './modules/privacy/privacy.router';

const app = express();

// Behind InstaBox/reverse proxy; required so express-rate-limit reads X-Forwarded-For safely.
app.set('trust proxy', 1);

// Security middleware - apply in specified order: verifyToken → requireRole → rateLimiter → validate(schema)
// For now, we set up the foundation; verifyToken will be applied per-route

// Parse JSON bodies (strict size bound)
app.use(express.json({ limit: '100kb' }));

// Security headers
app.use(helmet({
  frameguard: { action: 'deny' },
  noSniff: true,
  referrerPolicy: { policy: 'no-referrer' },
  hsts: process.env.NODE_ENV === 'production' ? undefined : false,
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
}));

// CORS - strict env-driven allowlist (no wildcard with credentials)
const defaultAllowedOrigins = ['http://localhost:5173', 'http://localhost:4173'];
const configuredOrigins = (process.env.ALLOWED_ORIGINS || process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const allowedOrigins = new Set([...defaultAllowedOrigins, ...configuredOrigins]);

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser/server-to-server requests with no Origin header.
    if (!origin) return callback(null, true);
    if (allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('CORS origin not allowed'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
}));

// Rate limiting - apply per-IP (per-UID applied on authenticated routes as needed)
app.use(ipRateLimiter);

// Request ID + basic security audit on authz failures.
app.use((req: Request, res: Response, next: NextFunction) => {
  const requestId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  (req as any).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  res.on('finish', () => {
    if (res.statusCode === 401 || res.statusCode === 403) {
      console.warn(JSON.stringify({
        level: 'security',
        eventType: res.statusCode === 401 ? 'AUTH_FAILURE' : 'AUTHZ_DENIED',
        status: res.statusCode,
        requestId,
        method: req.method,
        path: req.originalUrl,
        actorUid: req.user?.uid ?? null,
        role: req.user?.role ?? null,
        timestamp: new Date().toISOString(),
      }));
    }
  });
  next();
});

// Health check route
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API v1 routes
app.use('/api/v1', authRouter);
app.use('/api/v1', companiesRouter);
app.use('/api/v1', adminRouter);
app.use('/api/v1', discoveryRouter);
app.use('/api/v1', pitchesRouter);
app.use('/api/v1', resumeRouter);
app.use('/api/v1', talentProfileRouter);
app.use('/api/v1/notifications', notificationsRouter);
app.use('/api/v1/privacy', privacyRouter);

// 404 handler for unknown routes
app.use('*', (req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// Global error handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (err?.message === 'CORS origin not allowed') {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  console.error(JSON.stringify({ level: 'error', requestId: (req as any).requestId ?? null, message: err?.message || 'Unhandled error' }));
  res.status(500).json({ error: 'Internal server error' });
});

// Do NOT call app.listen() here - let the test infrastructure or infrastructure handle it
// The app is exported default for Supertest to use directly

export default app;