import crypto from 'node:crypto';
import { admin, firestore } from '../../config/firebase';

const OTP_COLLECTION = 'email_otps';
const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_VERIFY_ATTEMPTS = 5;

function getOtpSecret(): string {
  const secret = process.env.OTP_HMAC_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('OTP_HMAC_SECRET is not configured');
  }
  // Dev-only fallback to allow local testing without leaking real secrets.
  return 'dev-insecure-otp-secret-change-me';
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(uid: string, code: string): string {
  const secret = getOtpSecret();
  return crypto.createHmac('sha256', secret).update(`${uid}:${code}`).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'hex');
  const bBuf = Buffer.from(b, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export type OtpDoc = {
  uid: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  used: boolean;
  createdAt: string;
  lastSentAt: string;
  sendCount: number;
  sendWindowStartedAt: string;
};

export async function createOrRefreshOtp(uid: string): Promise<
  | { ok: true; code: string; expiresAt: string }
  | { ok: false; status: number; error: string; retryAfterSeconds?: number }
> {
  const ref = firestore.collection(OTP_COLLECTION).doc(uid);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const snap = await ref.get();
  const existing = (snap.exists ? (snap.data() as Partial<OtpDoc>) : null) ?? null;

  const lastSentAtMs = existing?.lastSentAt ? Date.parse(existing.lastSentAt) : 0;
  if (lastSentAtMs && now - lastSentAtMs < RESEND_COOLDOWN_MS) {
    const retryAfterSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - lastSentAtMs)) / 1000);
    return { ok: false, status: 429, error: 'OTP resend cooldown active. Please wait before requesting another code.', retryAfterSeconds };
  }

  let sendCount = typeof existing?.sendCount === 'number' ? existing.sendCount : 0;
  let sendWindowStartedAtMs = existing?.sendWindowStartedAt ? Date.parse(existing.sendWindowStartedAt) : now;
  if (!sendWindowStartedAtMs || now - sendWindowStartedAtMs >= 60 * 60 * 1000) {
    sendWindowStartedAtMs = now;
    sendCount = 0;
  }
  if (sendCount >= MAX_SENDS_PER_HOUR) {
    const retryAfterSeconds = Math.ceil((60 * 60 * 1000 - (now - sendWindowStartedAtMs)) / 1000);
    return { ok: false, status: 429, error: 'OTP send limit reached. Please try again later.', retryAfterSeconds };
  }

  const code = generateOtpCode();
  const expiresAt = new Date(now + OTP_TTL_MS).toISOString();
  const doc: OtpDoc = {
    uid,
    codeHash: hashOtp(uid, code),
    expiresAt,
    attempts: 0,
    used: false,
    createdAt: nowIso,
    lastSentAt: nowIso,
    sendCount: sendCount + 1,
    sendWindowStartedAt: new Date(sendWindowStartedAtMs).toISOString(),
  };

  await ref.set(doc, { merge: false });
  return { ok: true, code, expiresAt };
}

export async function verifyOtpCode(uid: string, code: string): Promise<
  | { ok: true }
  | { ok: false; status: number; error: string; code: string }
> {
  const ref = firestore.collection(OTP_COLLECTION).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) {
    return { ok: false, status: 400, error: 'No active verification code found. Request a new code.', code: 'OTP_NOT_FOUND' };
  }

  const data = (snap.data() || {}) as Partial<OtpDoc>;
  if (data.used === true) {
    return { ok: false, status: 400, error: 'This verification code has already been used.', code: 'OTP_USED' };
  }

  const expiresAtMs = data.expiresAt ? Date.parse(data.expiresAt) : 0;
  if (!expiresAtMs || Date.now() > expiresAtMs) {
    await ref.set({ used: true, expiredAt: new Date().toISOString() }, { merge: true });
    return { ok: false, status: 400, error: 'Verification code has expired. Request a new code.', code: 'OTP_EXPIRED' };
  }

  const attempts = typeof data.attempts === 'number' ? data.attempts : 0;
  if (attempts >= MAX_VERIFY_ATTEMPTS) {
    await ref.set({ used: true, lockedAt: new Date().toISOString() }, { merge: true });
    return { ok: false, status: 429, error: 'Too many invalid attempts. Request a new code.', code: 'OTP_LOCKED' };
  }

  const expectedHash = typeof data.codeHash === 'string' ? data.codeHash : '';
  const actualHash = hashOtp(uid, code);
  const matches = expectedHash.length === 64 && safeEqualHex(expectedHash, actualHash);

  if (!matches) {
    const nextAttempts = attempts + 1;
    const updates: Record<string, unknown> = { attempts: nextAttempts, lastAttemptAt: new Date().toISOString() };
    if (nextAttempts >= MAX_VERIFY_ATTEMPTS) {
      updates.used = true;
      updates.lockedAt = new Date().toISOString();
    }
    await ref.set(updates, { merge: true });
    return {
      ok: false,
      status: 400,
      error: nextAttempts >= MAX_VERIFY_ATTEMPTS
        ? 'Too many invalid attempts. Request a new code.'
        : 'Invalid verification code.',
      code: nextAttempts >= MAX_VERIFY_ATTEMPTS ? 'OTP_LOCKED' : 'OTP_INVALID',
    };
  }

  await ref.set({ used: true, verifiedAt: new Date().toISOString(), attempts }, { merge: true });
  await admin.auth().updateUser(uid, { emailVerified: true });
  return { ok: true };
}
