/**
 * tests/auth.test.ts
 * Vitest + Supertest integration tests (Firebase Admin mocked).
 * Covers: 401 missing/invalid token, 400 invalid Zod payload,
 * 409 duplicate onboarding, and 201 happy path.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/server';

const firebaseMocks = (globalThis as any).__firebaseMocks as {
  mockVerifyIdToken: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockGetUser: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockGetCustomUserClaims: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockSetCustomUserClaims: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockDocGet: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockDocSet: ReturnType<typeof import('vitest')['vi']['fn']>;
};

const {
  mockVerifyIdToken,
  mockGetUser,
  mockSetCustomUserClaims,
  mockDocGet,
  mockDocSet,
} = firebaseMocks;

describe('Auth Onboarding Endpoint', () => {
  beforeEach(() => {
    mockVerifyIdToken.mockReset();
    mockGetUser.mockReset();
    mockSetCustomUserClaims.mockReset();
    mockDocGet.mockReset();
    mockDocSet.mockReset();

    mockSetCustomUserClaims.mockResolvedValue(undefined);
    mockDocSet.mockResolvedValue(undefined);
    // Default: no existing Firebase Auth user record / no role claims
    mockGetUser.mockResolvedValue({ customClaims: {} });
    // Default: user doc does not exist yet (new user)
    mockDocGet.mockResolvedValue({ exists: false, data: () => undefined });
  });

  describe('POST /api/v1/auth/onboard', () => {
    it('should return 401 when no Authorization header', async () => {
      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .send({ role: 'talent' });

      expect(response.status).toBe(401);
      expect(response.body.error).toContain('Missing or invalid Authorization header');
    });

    it('should return 401 when Authorization header format is invalid', async () => {
      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .send({ role: 'talent' })
        .set('Authorization', 'InvalidFormat token123');

      expect(response.status).toBe(401);
    });

    it('should return 401 when token verification fails', async () => {
      mockVerifyIdToken.mockRejectedValueOnce({ code: 'auth/invalid-id-token' });

      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .send({ role: 'talent' })
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.error).toContain('Invalid token');
    });

    it('should return 400 if role is missing', async () => {
      mockVerifyIdToken.mockResolvedValueOnce({
        uid: 'user-1',
        email: 'user1@example.com',
        customClaims: {},
      });

      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .send({})
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    it('should return 400 if role is invalid', async () => {
      mockVerifyIdToken.mockResolvedValueOnce({
        uid: 'user-2',
        email: 'user2@example.com',
        customClaims: {},
      });

      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .send({ role: 'platform_admin' })
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(400);
    });

    it('should return 409 if role already exists', async () => {
      mockVerifyIdToken.mockResolvedValueOnce({
        uid: 'user-3',
        email: 'user3@example.com',
        customClaims: { role: 'talent' },
      });
      mockGetUser.mockResolvedValueOnce({ customClaims: { role: 'talent' } });

      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .send({ role: 'talent' })
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(409);
      expect(response.body.error).toContain('already onboarded');
    });

    it('should return 201 for a valid new talent onboarding', async () => {
      mockVerifyIdToken.mockResolvedValueOnce({
        uid: 'user-4',
        email: 'user4@example.com',
        customClaims: {},
      });
      // no existing role claim
      mockGetUser.mockResolvedValueOnce({ customClaims: {} });

      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .send({ role: 'talent' })
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(201);
      expect(response.body.user).toMatchObject({
        uid: 'user-4',
        role: 'talent',
        email: 'user4@example.com',
      });
      expect(mockSetCustomUserClaims).toHaveBeenCalledWith('user-4', { role: 'talent' });
      expect(mockDocSet).toHaveBeenCalled();
    });
  });

    it('ignores bogus nested customClaims and reads top-level role/companyId (regression)', async () => {
      // Regression: Firebase Admin SDK puts custom claims at top-level, not nested customClaims.
      mockVerifyIdToken.mockResolvedValueOnce({
        uid: 'user-nested-claims',
        email: 'nested@example.com',
        email_verified: true,
        customClaims: { role: 'platform_admin', companyId: 'evil-company' },
      });
      mockGetUser.mockResolvedValueOnce({});

      const response = await request(app)
        .post('/api/v1/auth/onboard')
        .set('Authorization', 'Bearer valid-token')
        .send({ role: 'talent' });

      // Should be treated as no existing role (top-level role missing), not as platform_admin.
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message', 'Onboarding successful');
      expect(response.body.user).toMatchObject({ uid: 'user-nested-claims', role: 'talent' });
      expect(response.body.user.companyId).toBeUndefined();
    });

  describe('GET /health', () => {
    it('should return 200 with status ok', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body).toHaveProperty('timestamp');
    });
  });
});
