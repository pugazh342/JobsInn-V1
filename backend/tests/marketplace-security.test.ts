/**
 * tests/marketplace-security.test.ts
 * Mandatory negative security tests (STLC).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/server';

const firebaseMocks = (globalThis as any).__firebaseMocks as any;
const {
  mockVerifyIdToken,
  mockDocGet,
  mockDocSet,
  mockCollectionGet,
  mockQueryGet,
  mockQueryWhere,
  mockQueryLimit,
  mockCollectionAdd,
  mockQuery,
} = firebaseMocks;

function authAs(user: { uid: string; role: string; companyId?: string; email?: string; emailVerified?: boolean }) {
  mockVerifyIdToken.mockResolvedValue({
    uid: user.uid,
    email: user.email ?? `${user.uid}@example.com`,
    email_verified: user.emailVerified ?? true,
    customClaims: { role: user.role, companyId: user.companyId },
  });
}

describe('Marketplace negative security (mandatory)', () => {
  beforeEach(() => {
    mockVerifyIdToken.mockReset();
    mockDocGet.mockReset();
    mockDocSet.mockReset();
    mockCollectionGet.mockReset();
    mockQueryGet.mockReset();
    mockQueryWhere.mockReset();
    mockQueryLimit.mockReset();
    mockCollectionAdd.mockReset();
    firebaseMocks.mockDocUpdate?.mockReset?.();

    mockQueryWhere.mockImplementation(() => mockQuery);
    mockQueryLimit.mockImplementation(() => mockQuery);
    mockDocSet.mockResolvedValue(undefined);
    mockCollectionAdd.mockResolvedValue({ id: 'audit-1' });
    firebaseMocks.mockDocUpdate?.mockResolvedValue?.(undefined);
  });

  it('Unverified company attempting POST /api/v1/pitches -> 403', async () => {
    authAs({ uid: 'recruiter-1', role: 'recruiter', companyId: 'company-unverified' });

    // company lookup (verifyToken uses custom claims, no Firestore lookup)
    mockDocGet.mockResolvedValueOnce({
      exists: true,
      id: 'company-unverified',
      data: () => ({ name: 'Acme', domain: 'acme.com', verificationStatus: 'pending', dailyPitchLimit: 100 }),
    });

    const res = await request(app)
      .post('/api/v1/pitches')
      .set('Authorization', 'Bearer valid-token')
      .send({
        talentId: 'talent-1',
        roleTitle: 'Engineer',
        location: 'Remote',
        workMode: 'remote',
        compensation: { min: 1000, max: 2000, currency: 'USD', period: 'monthly' },
        pitchMessage: 'Hello',
      });

    expect(res.status).toBe(403);
  });

  it('Pitch omitting compMin/compMax -> 400', async () => {
    authAs({ uid: 'recruiter-2', role: 'recruiter', companyId: 'company-verified' });
    // validation fails before business logic; no Firestore lookups needed.

    const res = await request(app)
      .post('/api/v1/pitches')
      .set('Authorization', 'Bearer valid-token')
      .send({
        talentId: 'talent-1',
        roleTitle: 'Engineer',
        location: 'Remote',
        workMode: 'remote',
        // compensation missing min/max (and no compMin/compMax)
        compensation: { currency: 'USD', period: 'monthly' },
        pitchMessage: 'Hello',
      });

    expect(res.status).toBe(400);
  });

  it('Recruiter requesting /resume-url or posting a chat message on a pending/declined pitch -> 403', async () => {
    // resume-url on pending pitch
    authAs({ uid: 'recruiter-3', role: 'recruiter', companyId: 'company-verified' });
    mockDocGet.mockResolvedValueOnce({
      exists: true,
      id: 'pitch-pending',
      data: () => ({ status: 'pending', talentId: 'talent-1', recruiterId: 'recruiter-3', companyId: 'company-verified' }),
    });

    const resumeRes = await request(app)
      .get('/api/v1/pitches/pitch-pending/resume-url')
      .set('Authorization', 'Bearer valid-token');

    expect(resumeRes.status).toBe(403);

    // chat message on declined pitch
    authAs({ uid: 'recruiter-3', role: 'recruiter', companyId: 'company-verified' });
    mockDocGet.mockResolvedValueOnce({
      exists: true,
      id: 'pitch-declined',
      data: () => ({ status: 'declined', talentId: 'talent-1', recruiterId: 'recruiter-3', companyId: 'company-verified' }),
    });

    const chatRes = await request(app)
      .post('/api/v1/conversations/pitch-declined/messages')
      .set('Authorization', 'Bearer valid-token')
      .send({ body: 'Hello there' });

    expect(chatRes.status).toBe(403);
  });

  it('Recruiter from a blocklisted domain querying /discovery/talent -> candidate is omitted', async () => {
    authAs({ uid: 'recruiter-4', role: 'recruiter', companyId: 'company-blocked' });

    // company lookup (for blocklist domain resolution)
    mockDocGet.mockResolvedValueOnce({
      exists: true,
      id: 'company-blocked',
      data: () => ({ name: 'BlockedCo', domain: 'blocked.com', verificationStatus: 'verified' }),
    });

    // talent_public query
    mockCollectionGet.mockResolvedValueOnce({
      docs: [
        {
          id: 'talent-blocked',
          data: () => ({
            headline: 'Hidden Candidate',
            experienceLevel: 'experienced',
            skills: ['Node.js'],
            preferredLocations: ['Remote'],
            remotePreference: 'remote',
            availability: 'open',
            currency: 'USD',
            experiencedMeta: { blockedDomains: ['blocked.com'] },
          }),
        },
        {
          id: 'talent-visible',
          data: () => ({
            headline: 'Visible Candidate',
            experienceLevel: 'student',
            skills: ['React'],
            preferredLocations: ['NYC'],
            remotePreference: 'hybrid',
            availability: 'active',
            currency: 'USD',
            experiencedMeta: { blockedDomains: ['other.com'] },
          }),
        },
      ],
    });

    const res = await request(app)
      .get('/api/v1/discovery/talent')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const ids = res.body.map((t: any) => t.id);
    expect(ids).not.toContain('talent-blocked');
    expect(ids).toContain('talent-visible');
  });
});
