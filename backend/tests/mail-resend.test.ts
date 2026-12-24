/**
 * tests/mail-resend.test.ts
 * Resend email provider contract tests:
 *  - POST https://api.resend.com/emails with Bearer auth + Resend payload shape
 *  - Idempotency-Key policy (stable for welcome, unique per OTP send)
 *  - Missing RESEND_API_KEY: dev skip vs production failure without OTP leakage
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  sendAccountActivatedEmail,
  sendOtpVerificationEmail,
} from '../src/modules/mail/mail.service';

type FetchCall = [input: string, init?: RequestInit];

const fetchMock = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>();

const ENV_KEYS = ['RESEND_API_KEY', 'NODE_ENV', 'MAIL_FROM_NAME', 'MAIL_FROM_EMAIL'] as const;
const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

function okResponse(): Response {
  return { ok: true, status: 200, text: async () => '{"id":"email_1"}' } as unknown as Response;
}

function lastCall(): FetchCall {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error('fetch was not called');
  return call as FetchCall;
}

describe('Resend email provider', () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
    process.env.RESEND_API_KEY = 're_test_key_123';
    process.env.NODE_ENV = 'test';
    process.env.MAIL_FROM_NAME = 'JobsIn by Vardhakah';
    process.env.MAIL_FROM_EMAIL = 'no-reply@jobsinn.example';
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(okResponse());
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key];
      else process.env[key] = savedEnv[key];
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('POSTs to https://api.resend.com/emails with Bearer auth and Resend payload shape', async () => {
    const result = await sendOtpVerificationEmail({
      toEmail: 'user@example.com',
      uid: 'u1',
      code: '654321',
      expiresMinutes: 10,
    });

    expect(result).toEqual({ skipped: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = lastCall();
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.method).toBe('POST');

    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers['Authorization']).toBe('Bearer re_test_key_123');
    expect(headers['Content-Type']).toBe('application/json');

    const payload = JSON.parse(String(init?.body));
    expect(payload.from).toBe('JobsIn by Vardhakah <no-reply@jobsinn.example>');
    expect(Array.isArray(payload.to)).toBe(true);
    expect(payload.to).toEqual(['user@example.com']);
    expect(typeof payload.subject).toBe('string');
    expect(payload.subject).toContain('verification code');
    expect(typeof payload.html).toBe('string');
    expect(payload.html).toContain('654321');
    expect(payload.html).toContain('10 minutes');
    expect(typeof payload.text).toBe('string');
    expect(payload.text).toContain('654321');
  });

  it('passes a stable Idempotency-Key for the welcome email and unique keys for OTP sends', async () => {
    // Welcome: stable key across sends for the same uid.
    await sendAccountActivatedEmail({ toEmail: 'a@example.com', uid: 'u1', role: 'talent' });
    await sendAccountActivatedEmail({ toEmail: 'a@example.com', uid: 'u1', role: 'talent' });
    const welcomeKeys = fetchMock.mock.calls.map(
      (c) => ((c[1]?.headers ?? {}) as Record<string, string>)['Idempotency-Key']
    );
    expect(welcomeKeys).toHaveLength(2);
    expect(welcomeKeys[0]).toBe('welcome/u1');
    expect(welcomeKeys[1]).toBe('welcome/u1');

    // OTP: unique per-send key so resends within 24h are never deduplicated.
    fetchMock.mockClear();
    await sendOtpVerificationEmail({ toEmail: 'a@example.com', uid: 'u1', code: '111111' });
    await sendOtpVerificationEmail({ toEmail: 'a@example.com', uid: 'u1', code: '222222' });
    const otpKeys = fetchMock.mock.calls.map(
      (c) => ((c[1]?.headers ?? {}) as Record<string, string>)['Idempotency-Key']
    );
    expect(otpKeys).toHaveLength(2);
    for (const key of otpKeys) {
      expect(key).toMatch(/^otp\/u1\//);
      expect(key!.length).toBeGreaterThanOrEqual(1);
      expect(key!.length).toBeLessThanOrEqual(256);
    }
    expect(otpKeys[0]).not.toBe(otpKeys[1]);
  });

  it('skips sending in dev when RESEND_API_KEY is missing, without logging the OTP', async () => {
    delete process.env.RESEND_API_KEY;
    process.env.NODE_ENV = 'development';
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    const result = await sendOtpVerificationEmail({
      toEmail: 'user@example.com',
      uid: 'u1',
      code: '987654',
    });

    expect(result).toEqual({ skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();

    const logged = JSON.stringify(infoSpy.mock.calls);
    expect(logged).toContain('RESEND_API_KEY missing');
    expect(logged).not.toContain('987654');
  });

  it('fails clearly in production when RESEND_API_KEY is missing, without leaking the OTP', async () => {
    delete process.env.RESEND_API_KEY;
    process.env.NODE_ENV = 'production';
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    await expect(
      sendOtpVerificationEmail({ toEmail: 'user@example.com', uid: 'u1', code: '555123' })
    ).rejects.toThrow('RESEND_API_KEY is not configured');

    expect(fetchMock).not.toHaveBeenCalled();

    // No console output and no thrown error may contain the OTP code.
    const allLogged = JSON.stringify([
      ...errorSpy.mock.calls,
      ...warnSpy.mock.calls,
      ...infoSpy.mock.calls,
    ]);
    expect(allLogged).not.toContain('555123');
  });

  it('sanitizes upstream errors: never echoes the API key or OTP code', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'unauthorized key=re_test_key_123 code=445566',
    } as unknown as Response);

    const err = await sendOtpVerificationEmail({
      toEmail: 'user@example.com',
      uid: 'u1',
      code: '445566',
    }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(Error);
    const message = (err as Error).message;
    expect(message).toContain('Resend send failed (401)');
    expect(message).not.toContain('re_test_key_123');
    expect(message).not.toContain('445566');
  });
});
