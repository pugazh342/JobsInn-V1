/**
 * src/server.ts
 * Express application setup with middleware and routes
 */

import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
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

// Parse JSON bodies
app.use(express.json());

// Security headers
app.use(helmet());

// CORS - configure for production
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Rate limiting - apply per-IP (per-UID applied on authenticated routes as needed)
app.use(ipRateLimiter);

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
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Do NOT call app.listen() here - let the test infrastructure or infrastructure handle it
// The app is exported default for Supertest to use directly

export default app;