import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Mail, ShieldCheck, X } from 'lucide-react';
import { jobsInnApi } from '@/api';
import { useAuth } from '@/auth';
import { auth } from '@/auth/firebase';

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove?: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '').trim();
const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Turnstile')), { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Turnstile'));
    document.head.appendChild(script);
  });
}

export function EmailVerificationBanner() {
  const { user, refreshClaims } = useAuth();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [verifiedLocal, setVerifiedLocal] = useState(false);
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  const isVerified = user?.emailVerified === true || verifiedLocal;
  const shouldShow = Boolean(user) && !isVerified;

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => setCooldown((s) => (s > 1 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (!open || !TURNSTILE_SITE_KEY || !widgetRef.current) return;
    let cancelled = false;
    void (async () => {
      try {
        await loadTurnstileScript();
        if (cancelled || !widgetRef.current || !window.turnstile) return;
        if (widgetIdRef.current && window.turnstile.remove) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
        widgetRef.current.innerHTML = '';
        widgetIdRef.current = window.turnstile.render(widgetRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'light',
          callback: (token: string) => setTurnstileToken(token),
          'expired-callback': () => setTurnstileToken(null),
          'error-callback': () => setTurnstileToken(null),
        });
      } catch {
        // Widget is optional in dev; backend enforces in production.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!shouldShow) return null;

  const handleSend = async () => {
    setError(null);
    setMessage(null);
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError('Please complete the bot check before requesting a code.');
      return;
    }
    setSending(true);
    try {
      const res = await jobsInnApi.sendOtp({ turnstileToken: turnstileToken || undefined });
      setMessage(res.message || 'Verification code sent.');
      setCooldown(60);
      if (window.turnstile && widgetIdRef.current) {
        window.turnstile.reset(widgetIdRef.current);
        setTurnstileToken(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to send verification code.');
      const retry = err?.details?.retryAfterSeconds ?? err?.retryAfterSeconds;
      if (typeof retry === 'number' && retry > 0) setCooldown(retry);
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async () => {
    setError(null);
    setMessage(null);
    const trimmed = code.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    setVerifying(true);
    try {
      await jobsInnApi.verifyOtp({ code: trimmed });
      // Force refresh so emailVerified updates immediately without logout.
      if (auth?.currentUser) {
        await auth.currentUser.reload();
        await auth.currentUser.getIdToken(true);
      }
      await refreshClaims();
      setVerifiedLocal(true);
      setMessage('Email verified successfully. Your account is activated.');
      setCode('');
      setOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-950">Verify your email to activate your account</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900/90">
              We’ll send a 6-digit code to <span className="font-medium break-all">{user?.email}</span>. Verified email is required for profile publishing, resume upload, and sending pitches.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
        >
          {open ? 'Hide' : 'Verify email'}
        </button>
      </div>

      {open && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-white p-4">
          <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">6-digit verification code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tracking-[0.2em] focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {TURNSTILE_SITE_KEY && (
                <div>
                  <p className="mb-2 text-[11px] font-medium text-slate-500">Bot protection</p>
                  <div ref={widgetRef} className="min-h-[65px] overflow-x-auto" />
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
              )}
              {message && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{message}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={sending || cooldown > 0}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Send code'}
              </button>
              <button
                type="button"
                onClick={() => void handleVerify()}
                disabled={verifying || code.trim().length !== 6}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify & activate
              </button>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-500">
            Didn’t get it? Check spam. You can request a new code after the cooldown.
          </p>
        </div>
      )}
    </div>
  );
}
