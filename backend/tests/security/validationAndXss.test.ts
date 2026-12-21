import { describe, expect, it } from 'vitest';
import { updateCompanyProfileSchema } from '../../src/modules/companies/companies.schema';
import { consentSchema, deleteAccountSchema } from '../../src/modules/privacy/privacy.schema';
import { pushSubscriptionSchema } from '../../src/modules/notifications/notifications.schema';
import { userProfileSchema } from '../../src/modules/auth/auth.schema';
import { isSafeHttpUrl } from '../../src/utils/safeUrl';

describe('validation and XSS/NoSQL-injection guards', () => {
  it('rejects javascript: and data: URLs (safe URL guard)', () => {
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('vbscript:msgbox(1)')).toBe(false);
    expect(isSafeHttpUrl('https://jobsinn.net')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:5173')).toBe(true);
  });

  it('rejects unsafe website URL in company profile schema', () => {
    const result = updateCompanyProfileSchema.safeParse({
      name: 'Acme',
      domain: 'acme.com',
      website: 'javascript:alert(1)',
      size: '1-10',
      location: 'Bengaluru',
    });
    expect(result.success).toBe(false);
  });

  it('rejects unexpected extra JSON keys (.strict)', () => {
    const result = consentSchema.safeParse({
      version: 'v1',
      functional: true,
      analytics: false,
      marketing: false,
      isAdmin: true,
    });
    expect(result.success).toBe(false);
  });

  it('rejects __proto__ / prototype pollution keys', () => {
    const payload = JSON.parse('{"version":"v1","functional":false,"analytics":false,"marketing":false,"__proto__":{"polluted":true}}');
    const result = consentSchema.safeParse(payload);
    // .strict() rejects unknown keys including __proto__ in parsed objects
    expect(result.success).toBe(false);
  });

  it('rejects nested operator objects like { "$ne": "" }', () => {
    const result = pushSubscriptionSchema.safeParse({
      token: { '$ne': '' },
      platform: 'web',
    });
    expect(result.success).toBe(false);
  });

  it('rejects unsafe project/link URLs in user profile schema', () => {
    const result = userProfileSchema.safeParse({
      fullName: 'Test User',
      linkedinUrl: 'javascript:alert(1)',
      projectLinks: ['https://ok.example.com', 'data:text/html,evil'],
    });
    expect(result.success).toBe(false);
  });

  it('accepts valid strict payloads', () => {
    expect(deleteAccountSchema.safeParse({ confirm: 'DELETE' }).success).toBe(true);
    expect(pushSubscriptionSchema.safeParse({ token: 'a'.repeat(30), platform: 'web' }).success).toBe(true);
  });
});
