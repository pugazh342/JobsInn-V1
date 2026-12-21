import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { docs, firestoreMock } = vi.hoisted(() => {
  type DocShape = { id: string; data: Record<string, any> };
  const docs = new Map<string, DocShape>();

  function makeDocSnap(id: string) {
    const d = docs.get(id);
    const shortId = id.split('/').pop()!;
    return { exists: !!d, id: shortId, data: () => (d ? { ...d.data } : undefined), ref: { id: shortId } };
  }
  function makeDocRef(fullId: string) {
    const shortId = fullId.split('/').pop()!;
    return {
      id: shortId,
      async get() { return makeDocSnap(fullId); },
      async set(payload: any, opts?: { merge?: boolean }) {
        const existing = docs.get(fullId)?.data || {};
        docs.set(fullId, { id: fullId, data: opts?.merge ? { ...existing, ...payload } : payload });
      },
      async delete() { docs.delete(fullId); },
    };
  }

  const firestoreMock = {
    collection: (name: string) => {
      const api: any = {
        doc: (id: string) => makeDocRef(`${name}/${id}`),
        where: (_field: string, _op: string, value: any) => ({
          where: () => api.where(_field, _op, value),
          limit: (_n: number) => ({
            async get() {
              const matches = Array.from(docs.values())
                .filter((d) => d.id.startsWith(`${name}/`))
                .filter((d) => d.data.talentId === value || d.data.userId === value || d.data.recruiterId === value || d.data.companyId === value)
                .map((d) => {
                  const id = d.id.split('/').pop()!;
                  return { exists: true, id, data: () => d.data, ref: makeDocRef(d.id) };
                });
              return { empty: matches.length === 0, docs: matches, size: matches.length };
            },
          }),
          async get() { return (api.where(_field, _op, value).limit(100) as any).get(); },
        }),
      };
      return api;
    },
  };

  return { docs, firestoreMock };
});

vi.mock('../../src/config/firebase', () => ({
  firestore: firestoreMock,
  admin: { auth: () => ({ verifyIdToken: vi.fn() }) },
}));

vi.mock('../../src/middleware/verifyToken', () => ({
  verifyToken: (req: any, res: any, next: any) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
    const token = String(auth).slice('Bearer '.length);
    const map: Record<string, any> = {
      'talent-unverified': { uid: 'talent-u1', email: 't@x.com', role: 'talent', emailVerified: false },
      'talent-verified': { uid: 'talent-u1', email: 't@x.com', role: 'talent', emailVerified: true },
      'recruiter-a': { uid: 'rec-a', email: 'a@a.com', role: 'recruiter', companyId: 'comp-a', emailVerified: true },
      'recruiter-a-unverified': { uid: 'rec-a', email: 'a@a.com', role: 'recruiter', companyId: 'comp-a', emailVerified: false },
      'recruiter-b': { uid: 'rec-b', email: 'b@b.com', role: 'recruiter', companyId: 'comp-b', emailVerified: true },
    };
    const user = map[token];
    if (!user) return res.status(401).json({ error: 'Invalid token' });
    req.user = user;
    next();
  },
}));

vi.mock('../../src/middleware/requireFreshAuth', () => ({ requireFreshAuth: (_req: any, _res: any, next: any) => next() }));
vi.mock('../../src/middleware/rateLimiter', () => ({
  ipRateLimiter: (_req: any, _res: any, next: any) => next(),
  combinedRateLimiter: (_req: any, _res: any, next: any) => next(),
  authRateLimiter: (_req: any, _res: any, next: any) => next(),
  otpRateLimiter: (_req: any, _res: any, next: any) => next(),
  otpUidRateLimiter: (_req: any, _res: any, next: any) => next(),
}));
vi.mock('../../src/config/cloudinary', () => ({
  default: { uploader: { upload_stream: vi.fn(), destroy: vi.fn() }, utils: { private_download_url: vi.fn(() => 'https://signed.example/resume.pdf') } },
}));
vi.mock('../../src/modules/notifications/notifications.service', async () => {
  const actual = await vi.importActual<any>('../../src/modules/notifications/notifications.service');
  return { ...actual, createNotificationSafe: vi.fn(async () => {}), sendWebPushSafe: vi.fn(async () => {}) };
});

import app from '../../src/server';

describe('RBAC / IDOR / verification gates', () => {
  beforeEach(() => {
    docs.clear();
    docs.set('pitches/p1', { id: 'pitches/p1', data: { status: 'accepted', talentId: 'talent-u1', recruiterId: 'rec-a', companyId: 'comp-a', roleTitle: 'Eng', pitchMessage: 'hi', compensation: { min: 1, max: 2, currency: 'INR', period: 'yearly' }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), internalNotes: [{ note: 'secret', rating: 5, authorId: 'rec-a', createdAt: new Date().toISOString() }], hrRating: 5 } });
    docs.set('pitches/p2', { id: 'pitches/p2', data: { status: 'pending', talentId: 'talent-u1', recruiterId: 'rec-a', companyId: 'comp-a', roleTitle: 'Eng', pitchMessage: 'hi', compensation: { min: 1, max: 2, currency: 'INR', period: 'yearly' }, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
  });

  it('rejects unauthenticated access (401)', async () => {
    const res = await request(app).get('/api/v1/notifications');
    expect(res.status).toBe(401);
  });

  it('blocks cross-company stage update (403)', async () => {
    const res = await request(app)
      .patch('/api/v1/pitches/p1/stage')
      .set('Authorization', 'Bearer recruiter-b')
      .send({ pipelineStage: 'shortlisted' });
    expect(res.status).toBe(403);
  });

  it('blocks cross-company note creation (403)', async () => {
    const res = await request(app)
      .post('/api/v1/pitches/p1/notes')
      .set('Authorization', 'Bearer recruiter-b')
      .send({ note: 'internal', rating: 4 });
    expect(res.status).toBe(403);
  });

  it('blocks shortlisting unaccepted pitches (403)', async () => {
    const res = await request(app)
      .patch('/api/v1/pitches/p2/stage')
      .set('Authorization', 'Bearer recruiter-a')
      .send({ pipelineStage: 'shortlisted' });
    expect(res.status).toBe(403);
  });

  it('Talent GET /pitches strips internalNotes and hrRating', async () => {
    const res = await request(app)
      .get('/api/v1/pitches?view=inbox')
      .set('Authorization', 'Bearer talent-verified');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const p = res.body.find((x: any) => x.id === 'p1');
    expect(p).toBeTruthy();
    expect(p.internalNotes).toBeUndefined();
    expect(p.hrRating).toBeUndefined();
  });

  it("blocks marking another user's notification (403)", async () => {
    docs.set('notifications/n1', { id: 'notifications/n1', data: { userId: 'talent-other', type: 'pitch_received', title: 't', message: 'm', read: false, createdAt: new Date().toISOString() } });
    const res = await request(app)
      .patch('/api/v1/notifications/n1/read')
      .set('Authorization', 'Bearer talent-verified');
    expect(res.status).toBe(403);
  });

  it('blocks unverified email from creating pitches (403 EMAIL_NOT_VERIFIED)', async () => {
    const res = await request(app)
      .post('/api/v1/pitches')
      .set('Authorization', 'Bearer recruiter-a-unverified')
      .send({
        talentId: 'talent-u1',
        roleTitle: 'Engineer',
        location: 'Remote',
        compensation: { min: 10, max: 20, currency: 'INR', period: 'yearly' },
        pitchMessage: 'hello',
      });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('blocks unverified email from uploading resumes (403 EMAIL_NOT_VERIFIED)', async () => {
    const res = await request(app)
      .post('/api/v1/resumes/upload')
      .set('Authorization', 'Bearer talent-unverified');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('blocks unverified email from stage/notes/company-profile mutations (403 EMAIL_NOT_VERIFIED)', async () => {
    const stage = await request(app)
      .patch('/api/v1/pitches/p1/stage')
      .set('Authorization', 'Bearer recruiter-a-unverified')
      .send({ pipelineStage: 'shortlisted' });
    expect(stage.status).toBe(403);
    expect(stage.body.code).toBe('EMAIL_NOT_VERIFIED');

    const note = await request(app)
      .post('/api/v1/pitches/p1/notes')
      .set('Authorization', 'Bearer recruiter-a-unverified')
      .send({ note: 'ok' });
    expect(note.status).toBe(403);
    expect(note.body.code).toBe('EMAIL_NOT_VERIFIED');
  });
});
