/**
 * tests/company-admin.test.ts
 * Company & Platform Admin route tests (Firebase Admin mocked).
 * Covers: 401, 403 (talent/recruiter attempting admin/company_admin actions), 400, 200/201 happy paths.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/server';

const firebaseMocks = (globalThis as any).__firebaseMocks as {
  mockVerifyIdToken: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockGetUser: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockSetCustomUserClaims: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockDocGet: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockDocSet: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockDocUpdate: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockDoc: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockCollectionAdd: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockCollectionGet: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockQueryWhere: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockQueryLimit: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockQueryGet: ReturnType<typeof import('vitest')['vi']['fn']>;
  mockQuery: any;
  mockCollection: ReturnType<typeof import('vitest')['vi']['fn']>;
};

const {
  mockVerifyIdToken,
  mockGetUser,
  mockDocGet,
  mockDocSet,
  mockCollectionAdd,
  mockCollectionGet,
  mockQueryWhere,
  mockQueryLimit,
  mockQueryGet,
  mockQuery,
} = firebaseMocks;

function mockAuthUser(user: { uid: string; email?: string; role?: string; companyId?: string }) {
  mockVerifyIdToken.mockResolvedValue({
    uid: user.uid,
    email: user.email ?? `${user.uid}@example.com`,
    email_verified: true,
    role: user.role,
    companyId: user.companyId,
  });
  // verifyToken reads role/companyId from top-level decoded token claims (no Firestore user-doc lookup).
}

describe('Company & Platform Admin routes', () => {
  beforeEach(() => {
    mockVerifyIdToken.mockReset();
    mockGetUser.mockReset();
    mockDocGet.mockReset();
    mockDocSet.mockReset();
    firebaseMocks.mockDocUpdate.mockReset();
    mockCollectionAdd.mockReset();
    mockCollectionGet.mockReset();
    mockQueryGet.mockReset();
    mockQueryWhere.mockReset();
    mockQueryLimit.mockReset();

    // restore query chaining after reset
    mockQueryWhere.mockImplementation(() => mockQuery);
    mockQueryLimit.mockImplementation(() => mockQuery);

    mockDocSet.mockResolvedValue(undefined);
    firebaseMocks.mockDocUpdate.mockResolvedValue(undefined);
    mockCollectionAdd.mockResolvedValue({ id: 'audit-log-1' });
    mockGetUser.mockResolvedValue({ customClaims: {} });
  });

  describe('GET /api/v1/companies/me/recruiters', () => {
    it('returns 401 when missing token', async () => {
      const res = await request(app).get('/api/v1/companies/me/recruiters');
      expect(res.status).toBe(401);
    });

    it('returns 403 when talent attempts company_admin action', async () => {
      mockAuthUser({ uid: 'talent-1', role: 'talent' });

      const res = await request(app)
        .get('/api/v1/companies/me/recruiters')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(403);
    });

    it('returns 200 with recruiters for company_admin', async () => {
      mockAuthUser({ uid: 'admin-1', role: 'company_admin', companyId: 'company-1' });
      mockQueryGet.mockResolvedValueOnce({
        docs: [
          {
            id: 'rec-1',
            data: () => ({
              email: 'recruiter@example.com',
              fullName: 'Recruiter One',
              role: 'recruiter',
              status: 'invited',
              pitchesSentCount: 0,
              createdAt: '2026-01-01T00:00:00.000Z',
            }),
          },
        ],
      });

      const res = await request(app)
        .get('/api/v1/companies/me/recruiters')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0]).toMatchObject({
        uid: 'rec-1',
        email: 'recruiter@example.com',
        role: 'recruiter',
        status: 'invited',
      });
    });
  });

  describe('POST /api/v1/companies/me/recruiters', () => {
    it('returns 403 when recruiter attempts company_admin action', async () => {
      mockAuthUser({ uid: 'rec-actor', role: 'recruiter', companyId: 'company-1' });

      const res = await request(app)
        .post('/api/v1/companies/me/recruiters')
        .set('Authorization', 'Bearer valid-token')
        .send({ email: 'new@example.com', fullName: 'New Recruiter' });

      expect(res.status).toBe(403);
    });

    it('returns 400 for invalid payload', async () => {
      mockAuthUser({ uid: 'admin-2', role: 'company_admin', companyId: 'company-1' });

      const res = await request(app)
        .post('/api/v1/companies/me/recruiters')
        .set('Authorization', 'Bearer valid-token')
        .send({ email: 'not-an-email' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Validation failed');
    });

    it('returns 400 when body includes untrusted companyId (strict schema)', async () => {
      mockAuthUser({ uid: 'admin-3', role: 'company_admin', companyId: 'company-1' });

      const res = await request(app)
        .post('/api/v1/companies/me/recruiters')
        .set('Authorization', 'Bearer valid-token')
        .send({ email: 'newhire@example.com', fullName: 'New Hire', companyId: 'evil-company' });

      // strict schema rejects unknown companyId (never trust companyId from req.body)
      expect(res.status).toBe(400);
    });

    it('returns 201 for valid invite payload', async () => {
      mockAuthUser({ uid: 'admin-4', role: 'company_admin', companyId: 'company-1' });
      mockQueryGet.mockResolvedValueOnce({ empty: true, docs: [] }); // no existing

      const res = await request(app)
        .post('/api/v1/companies/me/recruiters')
        .set('Authorization', 'Bearer valid-token')
        .send({ email: 'newhire@example.com', fullName: 'New Hire' });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        email: 'newhire@example.com',
        fullName: 'New Hire',
        role: 'recruiter',
        status: 'invited',
      });
      expect(res.body.uid).toBeTruthy();
      expect(mockDocSet).toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/admin/companies', () => {
    it('returns 403 when talent attempts platform_admin action', async () => {
      mockAuthUser({ uid: 'talent-2', role: 'talent' });

      const res = await request(app)
        .get('/api/v1/admin/companies')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(403);
    });

    it('returns 400 for invalid status filter', async () => {
      mockAuthUser({ uid: 'platform-1', role: 'platform_admin' });

      const res = await request(app)
        .get('/api/v1/admin/companies?status=bad')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(400);
    });

    it('returns 200 with companies list for platform_admin', async () => {
      mockAuthUser({ uid: 'platform-2', role: 'platform_admin' });
      mockQueryGet.mockResolvedValueOnce({
        docs: [
          {
            id: 'company-1',
            data: () => ({
              name: 'Acme',
              domain: 'acme.com',
              verificationStatus: 'pending',
              dailyPitchLimit: 100,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            }),
          },
        ],
      });

      const res = await request(app)
        .get('/api/v1/admin/companies?status=pending')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0]).toMatchObject({
        id: 'company-1',
        name: 'Acme',
        domain: 'acme.com',
        verificationStatus: 'pending',
      });
    });
  });

  describe('PATCH /api/v1/admin/companies/:id/verify', () => {
    it('returns 403 when recruiter attempts platform_admin action', async () => {
      mockAuthUser({ uid: 'rec-2', role: 'recruiter', companyId: 'company-1' });

      const res = await request(app)
        .patch('/api/v1/admin/companies/company-1/verify')
        .set('Authorization', 'Bearer valid-token')
        .send({ status: 'verified' });

      expect(res.status).toBe(403);
    });

    it('returns 400 for invalid payload', async () => {
      mockAuthUser({ uid: 'platform-3', role: 'platform_admin' });

      const res = await request(app)
        .patch('/api/v1/admin/companies/company-1/verify')
        .set('Authorization', 'Bearer valid-token')
        .send({ status: 'maybe' });

      expect(res.status).toBe(400);
    });

    it('returns 200 and writes COMPANY_VERIFIED audit log for platform_admin', async () => {
      mockAuthUser({ uid: 'platform-4', role: 'platform_admin', email: 'platform-4@example.com' });
      // company lookup
      mockDocGet.mockResolvedValueOnce({
        exists: true,
        id: 'company-1',
        data: () => ({
          name: 'Acme',
          domain: 'acme.com',
          verificationStatus: 'pending',
          dailyPitchLimit: 100,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        }),
      });

      const res = await request(app)
        .patch('/api/v1/admin/companies/company-1/verify')
        .set('Authorization', 'Bearer valid-token')
        .send({ status: 'verified', note: 'Approved' });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: 'company-1',
        verificationStatus: 'verified',
        verificationNote: 'Approved',
      });
      expect(mockDocSet).toHaveBeenCalled();
      expect(mockCollectionAdd).toHaveBeenCalled();
      const auditArg = mockCollectionAdd.mock.calls[0][0];
      expect(auditArg.action).toBe('COMPANY_VERIFIED');
      expect(auditArg.targetId).toBe('company-1');
      expect(auditArg.actorId).toBe('platform-4');
    });
  });
});
