export interface TurnstileVerifyOptions {
  token?: string;
  remoteIp?: string;
  expectedHostname?: string;
  expectedAction?: string;
}

export interface TurnstileVerifyResult {
  success: boolean;
  skipped: boolean;
  errorCodes?: string[];
}

function isEnforced(): boolean {
  if (process.env.NODE_ENV === 'production') return true;
  return process.env.TURNSTILE_ENFORCE === 'true';
}

export async function verifyTurnstileToken(
  options: TurnstileVerifyOptions
): Promise<TurnstileVerifyResult> {
  const enforced = isEnforced();
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const token = typeof options.token === 'string' ? options.token.trim() : '';

  if (!enforced) {
    // Dev/test convenience: skip only when not enforced.
    if (!secret || !token) {
      return { success: true, skipped: true };
    }
    // If configured in non-prod, still verify.
  }

  if (!secret) {
    return { success: false, skipped: false, errorCodes: ['missing-secret'] };
  }
  if (!token) {
    return { success: false, skipped: false, errorCodes: ['missing-token'] };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const body = new URLSearchParams();
    body.set('secret', secret);
    body.set('response', token);
    if (options.remoteIp) body.set('remoteip', options.remoteIp);

    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: controller.signal,
    });

    if (!response.ok) {
      return { success: false, skipped: false, errorCodes: [`http-${response.status}`] };
    }

    const data = (await response.json()) as {
      success?: boolean;
      hostname?: string;
      action?: string;
      'error-codes'?: string[];
    };

    if (data.success !== true) {
      return { success: false, skipped: false, errorCodes: data['error-codes'] || ['verification-failed'] };
    }

    if (options.expectedHostname && data.hostname && data.hostname !== options.expectedHostname) {
      return { success: false, skipped: false, errorCodes: ['hostname-mismatch'] };
    }
    if (options.expectedAction && data.action && data.action !== options.expectedAction) {
      return { success: false, skipped: false, errorCodes: ['action-mismatch'] };
    }

    return { success: true, skipped: false };
  } catch (error: any) {
    const code = error?.name === 'AbortError' ? 'timeout' : 'verify-error';
    return { success: false, skipped: false, errorCodes: [code] };
  } finally {
    clearTimeout(timeout);
  }
}
