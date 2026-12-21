import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const store = new Map<string, any>();

const firestoreMock = {
  collection: (name: string) => ({
    doc: (id: string) => ({
      async get() {
        const key = `${name}/${id}`;
        const v = store.get(key);
        return { exists: !!v, id, data: () => v };
      },
      async set(payload: any, opts?: { merge?: boolean }) {
        const key = `${name}/${id}`;
        const prev = store.get(key) || {};
        store.set(key, opts?.merge ? { ...prev, ...payload } : payload);
      },
      async delete() { store.delete(`${name}/${id}`); },
    }),
    where: () => ({
      limit: () => ({ async get() { return { empty: true, docs: [], size: 0 }; } }),
      async get() { return { empty: true, docs: [], size: 0 }; },
    }),
  }),
};

const verifyIdToken = vi.fn(async (_token: string, _checkRevoked?: boolean) => ({ uid: 'u1', email: 'u1@x.com', auth_time: Math.floor(Date.now()/1000) }));
const updateUser = vi.fn(async () => {});
const deleteUser = vi.fn(async () => {});

vi.mock('../../src/config/firebase', () => ({
  firestore: firestoreMock,
  admin: { auth: () => ({ verifyIdToken, updateUser, deleteUser }) },
  auth: { verifyIdToken },
}));

vi.mock('../../src/middleware/verifyToken', () => ({
  verifyToken: (req: any, res: any, next: any) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
    req.user = { uid: 'u1', role: 'talent', emailVerified: false, email: 'u1@x.com' };
    next();
  },
}));
vi.mock('../../src/middleware/rateLimiter', () => ({
  ipRateLimiter: (_r: any, _s: any, n: any) => n(),
  combinedRateLimiter: (_r: any, _s: any, n: any) => n(),
  authRateLimiter: (_r: any, _s: any, n: any) => n(),
  otpRateLimiter: (_r: any, _s: any, n: any) => n(),
  otpUidRateLimiter: (_r: any, _s: any, n: any) => n(),
}));
vi.mock('../../src/config/cloudinary', () => ({ default: { uploader: { destroy: vi.fn() } } }));

describe('OTP and privacy security', () => {
  beforeEach(() => {
    store.clear();
    process.env.OTP_HMAC_SECRET = 'test-secret';
    process.env.NODE_ENV = 'test';
  });

  it('stores OTP hash only (never plaintext) and enforces single-use + lockout', async () => {
    const { createOrRefreshOtp, verifyOtpCode } = await import('../../src/modules/auth/otp.service');

    const created = await createOrRefreshOtp('u1');
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const record = store.get('email_otps/u1');
    expect(record).toBeTruthy();
    expect(record.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(record.codeHash).not.toBe(created.code);
    expect(JSON.stringify(record)).not.toContain(created.code);

    // wrong attempts -> lockout on 5th failed attempt
    for (let i = 0; i < 4; i++) {
      const r = await verifyOtpCode('u1', '000000');
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe('OTP_INVALID');
    }
    const locked = await verifyOtpCode('u1', '000000');
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.code).toBe('OTP_LOCKED');

    // new OTP, then single-use
    store.clear();
    const created2 = await createOrRefreshOtp('u1');
    expect(created2.ok).toBe(true);
    if (!created2.ok) return;
    const ok = await verifyOtpCode('u1', created2.code);
    expect(ok.ok).toBe(true);
    const reused = await verifyOtpCode('u1', created2.code);
    expect(reused.ok).toBe(false);
  });

  it('enforces expiry', async () => {
    const { createOrRefreshOtp, verifyOtpCode } = await import('../../src/modules/auth/otp.service');
    const created = await createOrRefreshOtp('u1');
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const rec = store.get('email_otps/u1');
    rec.expiresAt = new Date(Date.now() - 1000).toISOString();
    store.set('email_otps/u1', rec);
    const res = await verifyOtpCode('u1', created.code);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('OTP_EXPIRED');
  });

  it('DELETE /api/v1/privacy/account rejects missing confirm', async () => {
    const app = (await import('../../src/server')).default;
    const res = await request(app)
      .delete('/api/v1/privacy/account')
      .set('Authorization', 'Bearer t')
      .send({});
    expect(res.status).toBe(400);
  });

  it('DELETE /api/v1/privacy/account rejects stale auth_time (REAUTH_REQUIRED)', async () => {
    verifyIdToken.mockResolvedValueOnce({ uid: 'u1', email: 'u1@x.com', auth_time: Math.floor(Date.now()/1000) - 601 });
    const app = (await import('../../src/server')).default;
    const res = await request(app)
      .delete('/api/v1/privacy/account')
      .set('Authorization', 'Bearer t')
      .send({ confirm: 'DELETE' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('REAUTH_REQUIRED');
  });
});
