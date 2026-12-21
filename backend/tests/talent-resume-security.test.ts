/**
 * tests/talent-resume-security.test.ts
 * Covers mounted talent profile route + real Cloudinary signing calls (mocked).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/server';

const firebaseMocks = (globalThis as any).__firebaseMocks as any;
const cloudinaryMocks = (globalThis as any).__cloudinaryMocks as any;

const {
  mockVerifyIdToken,
  mockDocGet,
  mockDocSet,
  mockCollectionAdd,
} = firebaseMocks;

function authAs(user: { uid: string; role: string; companyId?: string; email?: string; emailVerified?: boolean }) {
  mockVerifyIdToken.mockResolvedValue({
    uid: user.uid,
    email: user.email ?? `${user.uid}@example.com`,
    email_verified: user.emailVerified ?? true,
    customClaims: { role: user.role, companyId: user.companyId },
  });
}

describe('Talent profile + Cloudinary vault', () => {
  beforeEach(() => {
    mockVerifyIdToken.mockReset();
    mockDocGet.mockReset();
    mockDocSet.mockReset();
    mockCollectionAdd.mockReset();
    mockDocSet.mockResolvedValue(undefined);
    mockCollectionAdd.mockResolvedValue({ id: 'audit-1' });
    cloudinaryMocks.mockApiSignRequest.mockReset();
    cloudinaryMocks.mockPrivateDownloadUrl.mockReset();
    cloudinaryMocks.mockApiSignRequest.mockReturnValue('mock-signature');
    cloudinaryMocks.mockPrivateDownloadUrl.mockReturnValue('https://res.cloudinary.com/demo/raw/authenticated/s--sig--/jobsinn/resumes/talent-1.pdf?__cld_token__=exp');
  });

  it('PUT /api/v1/talent/profile returns 401 without auth', async () => {
    const res = await request(app).put('/api/v1/talent/profile').send({});
    expect(res.status).toBe(401);
  });

  it('PUT /api/v1/talent/profile returns 403 for wrong role', async () => {
    authAs({ uid: 'rec-1', role: 'recruiter', companyId: 'c1' });
    const res = await request(app)
      .put('/api/v1/talent/profile')
      .set('Authorization', 'Bearer valid-token')
      .send({
        fullName: 'Talent One',
        email: 'talent@example.com',
        headline: 'Engineer',
        skills: ['ts'],
      });
    expect(res.status).toBe(403);
  });

  it('PUT /api/v1/talent/profile returns 400 for invalid payload', async () => {
    authAs({ uid: 'talent-1', role: 'talent' });
    const res = await request(app)
      .put('/api/v1/talent/profile')
      .set('Authorization', 'Bearer valid-token')
      .send({ fullName: 'x' }); // too short, missing required fields
    expect(res.status).toBe(400);
  });

  it('PUT /api/v1/talent/profile (mounted) splits into talent_public and talent_private', async () => {
    authAs({ uid: 'talent-1', role: 'talent', email: 'talent@example.com' });

    const res = await request(app)
      .put('/api/v1/talent/profile')
      .set('Authorization', 'Bearer valid-token')
      .send({
        fullName: 'Talent One',
        email: 'talent@example.com',
        phone: '123',
        linkedinUrl: 'https://linkedin.com/in/talent',
        githubUrl: 'https://github.com/talent',
        headline: 'Backend Engineer',
        skills: ['Node.js', 'TypeScript'],
        experienceLevel: 'experienced',
        availability: 'open',
        expectedCompMin: 100,
        expectedCompMax: 200,
        currency: 'USD',
        blockedDomains: ['blocked.com'],
      });

    expect(res.status).toBe(200);
    expect(res.body.talentPrivateUpdated).toBe(true);
    // two writes: talent_public + talent_private
    expect(mockDocSet).toHaveBeenCalledTimes(2);
    const payloads = mockDocSet.mock.calls.map((c: any[]) => c[0]);
    const publicPayload = payloads.find((p: any) => p && p.headline === 'Backend Engineer');
    const privatePayload = payloads.find((p: any) => p && p.fullName === 'Talent One');
    expect(publicPayload).toBeTruthy();
    expect(privatePayload).toBeTruthy();
    // PII must not be in public payload
    expect(publicPayload.fullName).toBeUndefined();
    expect(publicPayload.email).toBeUndefined();
    // private must contain PII
    expect(privatePayload.email).toBe('talent@example.com');
    // blocklist stored for discovery enforcement
    expect(publicPayload.experiencedMeta.blockedDomains).toContain('blocked.com');
  });

  it('POST /api/v1/resumes/upload-signature is disabled (410) - no direct signature issuance', async () => {
    authAs({ uid: 'talent-2', role: 'talent', emailVerified: true });

    const res = await request(app)
      .post('/api/v1/resumes/upload-signature')
      .set('Authorization', 'Bearer valid-token')
      .send({ fileName: 'resume.pdf', contentType: 'application/pdf', sizeBytes: 12345 });

    expect(res.status).toBe(410);
    expect(res.body.code).toBe('UPLOAD_SIGNATURE_DISABLED');
    expect(cloudinaryMocks.mockApiSignRequest).not.toHaveBeenCalled();
  });

  it('POST /api/v1/resumes/upload rejects missing file (server-proxied secure upload)', async () => {
    authAs({ uid: 'talent-2', role: 'talent', emailVerified: true });

    const res = await request(app)
      .post('/api/v1/resumes/upload')
      .set('Authorization', 'Bearer valid-token');

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PDF_MISSING');
  });

  it('GET /api/v1/pitches/:id/resume-url uses private_download_url with 5-min TTL (mocked)', async () => {
    authAs({ uid: 'recruiter-1', role: 'recruiter', companyId: 'company-1' });

    // pitch lookup
    mockDocGet
      .mockResolvedValueOnce({
        exists: true,
        id: 'pitch-1',
        data: () => ({
          status: 'accepted',
          talentId: 'talent-1',
          recruiterId: 'recruiter-1',
          companyId: 'company-1',
        }),
      })
      // talent_private lookup
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({ resumePublicId: 'jobsinn/resumes/talent-1' }),
      });

    const before = Math.floor(Date.now() / 1000);
    const res = await request(app)
      .get('/api/v1/pitches/pitch-1/resume-url')
      .set('Authorization', 'Bearer valid-token');
    const after = Math.floor(Date.now() / 1000);

    expect(res.status).toBe(200);
    expect(cloudinaryMocks.mockPrivateDownloadUrl).toHaveBeenCalledTimes(1);
    const [publicId, format, options] = cloudinaryMocks.mockPrivateDownloadUrl.mock.calls[0];
    expect(publicId).toBe('jobsinn/resumes/talent-1');
    expect(format).toBe('pdf');
    expect(options).toMatchObject({ attachment: true });
    expect(typeof options.expires_at).toBe('number');
    expect(options.expires_at).toBeGreaterThanOrEqual(before + 300);
    expect(options.expires_at).toBeLessThanOrEqual(after + 300);
    expect(res.body.url).toContain('res.cloudinary.com');
    expect(mockCollectionAdd).toHaveBeenCalledTimes(1);
    const audit = mockCollectionAdd.mock.calls[0][0];
    expect(audit.action).toBe('RESUME_SIGNED_URL_ISSUED');
  });
});
