import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';

function LegalShell({
  badge,
  title,
  updated,
  children,
}: {
  badge: string;
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0066FF]">
                {badge}
              </p>
              <h1 className="mt-1 text-3xl font-bold text-[#071739]">{title}</h1>
              <p className="mt-1 font-mono text-xs text-slate-500">
                Vardhakah Technologies Private Limited (MSME Registered) · Updated {updated}
              </p>
            </div>
            <img
              src="/brand/vardhakah-emblem.jpeg"
              alt="Vardhakah Technologies"
              className="h-14 w-14 rounded-full border border-slate-200 object-cover"
            />
          </div>
          <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-700">{children}</div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell badge="Privacy Policy" title="How JobsIn Protects Your Identity" updated="Dec 2026">
      <p>
        JobsIn, operated by <strong>Vardhakah Technologies Private Limited</strong>, separates
        candidate data into two distinct storage layers: <code>talent_public</code> (anonymized
        skills, experience, and salary expectations) and <code>talent_private</code> (name, email,
        phone, social links, and resume reference).
      </p>
      <h2 className="text-base font-bold text-[#071739]">1. Consent-Gated Identity Unlock</h2>
      <p>
        Verified recruiters only see anonymized discovery cards. Your private identity and expiring
        PDF resume link are unlocked exclusively after you explicitly accept a recruiter's pitch.
      </p>
      <h2 className="text-base font-bold text-[#071739]">2. Employer Domain Blocking</h2>
      <p>
        Domains added to your Blocked Employer Domains list are enforced server-side to prevent
        recruiters from those organizations from viewing your profile or sending pitches.
      </p>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell badge="Terms of Service" title="Platform Terms & Acceptable Use" updated="Dec 2026">
      <p>
        By accessing JobsIn, operated by <strong>Vardhakah Technologies Private Limited</strong>,
        you agree to provide accurate information and respect the platform's privacy and anti-spam
        controls.
      </p>
      <h2 className="text-base font-bold text-[#071739]">1. Employer Verification</h2>
      <p>
        Companies must pass Platform Admin verification before sending structured pitches. Daily
        pitch limits and mandatory compensation bands apply to all verified accounts.
      </p>
      <h2 className="text-base font-bold text-[#071739]">2. Prohibited Conduct</h2>
      <p>
        Scraping anonymized profiles, attempting to bypass domain blocks, or misrepresenting
        compensation bands will result in immediate account suspension.
      </p>
    </LegalShell>
  );
}

export function SecurityPage() {
  return (
    <LegalShell badge="Security Architecture" title="Zero-Trust Hiring Controls" updated="Dec 2026">
      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0066FF]" />
        <p className="text-xs text-[#071739]">
          JobsIn enforces strict server-side authorization, schema validation, and rate limiting
          across all API endpoints.
        </p>
      </div>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Firebase Custom Claims RBAC:</strong> Every API route validates signed JWTs and enforces role boundaries (<code>talent</code>, <code>recruiter</code>, <code>company_admin</code>, <code>platform_admin</code>).</li>
        <li><strong>Strict Input Validation:</strong> All request payloads are validated via Zod schemas before database writes.</li>
        <li><strong>Expiring Signed Resumes:</strong> PDF resumes are stored privately on Cloudinary and accessed only via short-lived authenticated signatures.</li>
        <li><strong>Security Headers & Rate Limiting:</strong> Production APIs enforce HSTS, CSP, strict CORS, and per-client rate limiting.</li>
      </ul>
    </LegalShell>
  );
}

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
        <p className="font-mono text-sm font-bold text-[#0066FF]">404 · NOT FOUND</p>
        <h1 className="mt-2 text-3xl font-bold text-[#071739]">This page doesn't exist.</h1>
        <p className="mt-3 text-sm text-slate-600">
          The link may be broken or you may have entered an invalid route.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#071739] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0066FF] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to JobsIn Home
        </Link>
      </div>
    </PublicLayout>
  );
}