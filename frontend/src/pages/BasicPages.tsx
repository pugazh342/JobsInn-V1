import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';

type LegalSection = {
  id: string;
  label: string;
};

function LegalShell({
  badge,
  title,
  updated,
  sections,
  children,
}: {
  badge: string;
  title: string;
  updated: string;
  sections?: LegalSection[];
  children: React.ReactNode;
}) {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 lg:p-10">
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0066FF] sm:text-xs">
                {badge}
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight text-[#071739] sm:text-3xl">
                {title}
              </h1>
              <p className="mt-2 font-mono text-[11px] leading-relaxed text-slate-500 sm:text-xs">
                Vardhakah Technologies Private Limited (MSME Registered, India) · Updated {updated}
              </p>
            </div>
            <img
              src="/brand/vardhakah-emblem.jpeg"
              alt="Vardhakah Technologies"
              className="h-12 w-12 shrink-0 self-start rounded-full border border-slate-200 object-cover sm:h-14 sm:w-14"
            />
          </div>

          {sections && sections.length > 0 && (
            <nav
              aria-label="Page sections"
              className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-3 sm:p-4"
            >
              <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                On this page
              </p>
              <ul className="flex flex-wrap gap-x-3 gap-y-2">
                {sections.map((section, index) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-xs font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-[#0066FF] hover:decoration-[#0066FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] sm:text-[13px]"
                    >
                      <span className="font-mono text-[10px] text-slate-400">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {section.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="mt-6 space-y-8 text-[13px] leading-relaxed text-slate-700 sm:text-[15px]">
            {children}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-base font-bold text-[#071739] sm:text-lg">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

const privacySections: LegalSection[] = [
  { id: 'data-controller', label: 'Data Controller & Grievance' },
  { id: 'data-classification', label: 'Dual-Layer Data Classification' },
  { id: 'consent-disclosure', label: 'Consent-Gated Disclosure' },
  { id: 'cookie-categories', label: 'Cookie Categories & Consent' },
  { id: 'domain-blocking', label: 'Employer Domain Blocking' },
  { id: 'sub-processors', label: 'Third-Party Sub-Processors' },
  { id: 'user-rights', label: 'User Rights & Erasure' },
];

export function PrivacyPage() {
  return (
    <LegalShell
      badge="Privacy Policy"
      title="How JobsIn Protects Your Identity"
      updated="Dec 2026"
      sections={privacySections}
    >
      <p>
        JobsIn, operated by <strong>Vardhakah Technologies Private Limited</strong> (MSME
        Registered, India), is a reverse-pitch hiring platform built on a privacy-first
        architecture. This policy explains how we collect, classify, process, and protect personal
        data in alignment with India&apos;s <strong>Digital Personal Data Protection Act, 2023
        (DPDP Act)</strong> and the applicable <strong>Information Technology (IT) Rules</strong>.
        By using JobsIn, you acknowledge the practices described below.
      </p>

      <Section id="data-controller" title="1. Data Controller & Grievance Officer">
        <p>
          <strong>Data Controller:</strong> Vardhakah Technologies Private Limited (MSME Registered,
          India).
        </p>
        <p>
          For privacy requests, complaints, or data-protection concerns, contact our Grievance
          Officer:
        </p>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p>
            <span className="font-semibold text-[#071739]">Grievance Officer:</span>{' '}
            <a
              href="mailto:grievance@jobsinn.net"
              className="font-medium text-[#0066FF] underline decoration-blue-200 underline-offset-2 hover:decoration-[#0066FF]"
            >
              grievance@jobsinn.net
            </a>
          </p>
          <p className="mt-2">
            <span className="font-semibold text-[#071739]">Security contact:</span>{' '}
            <a
              href="mailto:security@jobsinn.net"
              className="font-medium text-[#0066FF] underline decoration-blue-200 underline-offset-2 hover:decoration-[#0066FF]"
            >
              security@jobsinn.net
            </a>
          </p>
          <p className="mt-2 text-slate-600">
            <span className="font-semibold text-[#071739]">Acknowledgment SLA:</span> We will
            acknowledge grievance requests within <strong>48 hours</strong> of receipt and work to
            resolve them within the timelines prescribed under applicable law.
          </p>
        </div>
      </Section>

      <Section id="data-classification" title="2. Dual-Layer Data Classification">
        <p>
          JobsIn separates candidate data into two distinct storage layers to minimize exposure and
          enforce consent-driven access:
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              talent_public (Anonymized Discovery Layer)
            </p>
            <p className="mt-2 text-sm text-slate-700">
              Visible to verified recruiters for discovery before any identity unlock:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              <li>Anonymized skills and role tags</li>
              <li>Experience summary (years / level)</li>
              <li>Compensation band / salary expectations</li>
              <li>Availability and notice-period indicators</li>
            </ul>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              talent_private (Consent-Gated Identity Layer)
            </p>
            <p className="mt-2 text-sm text-slate-700">
              Protected until the candidate explicitly accepts a pitch:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              <li>Full name</li>
              <li>Email address</li>
              <li>Phone number</li>
              <li>Social / professional profile links</li>
              <li>Cloudinary resume ID (private PDF reference)</li>
            </ul>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Recruiters never receive direct database access to <code>talent_private</code> records;
          access is mediated by server-side authorization checks.
        </p>
      </Section>

      <Section id="consent-disclosure" title="3. Consent-Gated Disclosure">
        <p>
          JobsIn operates on an explicit-consent model for identity disclosure:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Anonymized by default:</strong> Verified recruiters browse anonymized
            discovery cards from <code>talent_public</code> only.
          </li>
          <li>
            <strong>Unlock on explicit acceptance:</strong> Your <code>talent_private</code> data
            (name, email, phone, social links, Cloudinary resume ID) is unlocked{' '}
            <strong>only after you explicitly accept a recruiter&apos;s pitch</strong>.
          </li>
          <li>
            <strong>Expiring signed resumes:</strong> When unlocked, PDF resumes are served as
            expiring signed URLs with a <strong>15-minute (15m) TTL</strong>. Links are generated
            on demand and cannot be reused after expiry.
          </li>
          <li>
            <strong>No silent disclosure:</strong> We do not sell, broker, or pre-share candidate
            identity with employers, advertisers, or data brokers.
          </li>
        </ul>
      </Section>

      <Section id="cookie-categories" title="4. Cookie Categories & Consent Controls (DPDP)">
        <p>
          JobsIn uses a consent preference center aligned with DPDP notice/consent expectations. Non-essential scripts remain blocked until you opt in, and you can withdraw consent anytime.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-[#071739]">Strictly Necessary (Always On)</p>
            <p className="mt-1 text-sm text-slate-700">Auth session, security (including Turnstile), and your consent record.</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-semibold text-[#071739]">Functional (Opt-in)</p>
            <p className="mt-1 text-sm text-slate-700">Saved UI filters and notification preferences. Default OFF.</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-semibold text-[#071739]">Analytics (Opt-in)</p>
            <p className="mt-1 text-sm text-slate-700">Usage analytics placeholder only. No analytics scripts load until you consent. Default OFF.</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-sm font-semibold text-[#071739]">Marketing (Opt-in)</p>
            <p className="mt-1 text-sm text-slate-700">Reserved. Zero marketing trackers loaded. Default OFF.</p>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Use the <strong>Cookie Settings</strong> button (footer/app menu) to update or withdraw consent at any time. When signed in, your choice is also synced to JobsIn for auditability.
        </p>
      </Section>

      <Section id="domain-blocking" title="5. Employer Domain Blocking">
        <p>
          Candidates can add corporate email domains to a Blocked Employer Domains list. These
          controls are designed to protect anonymity, including from current employers:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Server-side enforcement:</strong> Blocked domains are enforced on the server,
            not just in the UI. Recruiter accounts associated with a blocked domain are prevented
            from viewing the candidate&apos;s profile or sending pitches.
          </li>
          <li>
            <strong>Applied at discovery and pitch time:</strong> Domain checks run during
            discovery queries and before pitch creation to prevent bypass through direct API calls.
          </li>
          <li>
            <strong>Candidate-controlled:</strong> You may add or remove blocked domains from your
            settings; updates take effect through the authenticated API.
          </li>
        </ul>
      </Section>

      <Section id="sub-processors" title="6. Third-Party Sub-Processors">
        <p>
          We use limited third-party sub-processors to operate JobsIn. Each processes data only as
          needed to provide the platform:
        </p>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Sub-Processor</th>
                <th className="px-4 py-3 font-semibold">Purpose</th>
                <th className="px-4 py-3 font-semibold">Data Handled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              <tr>
                <td className="px-4 py-3 font-medium text-[#071739]">Firebase Auth &amp; Firestore</td>
                <td className="px-4 py-3">Authentication, account identity, and application data storage</td>
                <td className="px-4 py-3">Account credentials/tokens, profile records, platform metadata</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#071739]">Cloudinary</td>
                <td className="px-4 py-3">Private PDF resume storage and signed delivery</td>
                <td className="px-4 py-3">Resume PDFs (private), Cloudinary resume IDs, signed access URLs</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#071739]">Vercel</td>
                <td className="px-4 py-3">Frontend hosting and delivery</td>
                <td className="px-4 py-3">Standard web request/edge delivery data for the JobsIn web app</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#071739]">InstaBox (current)</td>
                <td className="px-4 py-3">Backend hosting and API runtime (interim)</td>
                <td className="px-4 py-3">API request processing and server-side application operations</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-slate-600">
          We do not authorize sub-processors to use your personal data for their own independent
          advertising or profiling.
        </p>
        <p className="text-sm text-slate-600">
          <strong>Infrastructure note:</strong> InstaBox is the current interim backend host and will be replaced by AWS (EC2 and related AWS services) upon migration; this policy will be updated before that cutover.
        </p>
      </Section>

      <Section id="user-rights" title="7. User Rights & Erasure Controls">
        <p>
          Subject to applicable law, including the DPDP Act 2023 and DPDP Rules 2025, you may exercise the following
          rights:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Access:</strong> Request a summary of the personal data we hold about you.
          </li>
          <li>
            <strong>Correction:</strong> Request correction of inaccurate or incomplete personal
            data.
          </li>
          <li>
            <strong>Consent withdrawal:</strong> Withdraw consent anytime using <strong>Cookie Settings</strong> (for cookie/consent preferences) or by contacting us; withdrawal applies to future processing.
          </li>
          <li>
            <strong>Erasure / account deletion:</strong> Use the in-app <strong>Delete My Account</strong> control (Account Danger Zone) or contact us to request deletion. We delete associated account data, including <strong>Cloudinary-stored private resume PDFs</strong> (when present), and remove the Firebase Auth account, subject to limited legal/security retention where required.
          </li>
        </ul>
        <p className="text-sm text-slate-600">
          We may verify your identity before fulfilling a request. Certain data may be retained
          where required for legal compliance, dispute resolution, or security/audit purposes.
        </p>
      </Section>
    </LegalShell>
  );
}

const termsSections: LegalSection[] = [
  { id: 'eligibility', label: 'User Tiers & Eligibility' },
  { id: 'verification', label: 'Employer Verification & Pay Bands' },
  { id: 'prohibited', label: 'Prohibited Conduct' },
  { id: 'liability-law', label: 'Liability & Governing Law' },
];

export function TermsPage() {
  return (
    <LegalShell
      badge="Terms of Service"
      title="Platform Terms & Acceptable Use"
      updated="Dec 2026"
      sections={termsSections}
    >
      <p>
        These Terms of Service govern your access to and use of JobsIn, operated by{' '}
        <strong>Vardhakah Technologies Private Limited</strong> (MSME Registered, India). By
        creating an account or using the platform, you agree to these terms and to provide
        accurate information while respecting JobsIn&apos;s privacy, consent, and anti-abuse
        controls.
      </p>

      <Section id="eligibility" title="1. User Tiers & Eligibility">
        <p>JobsIn supports the following user tiers. You must use the tier that matches your role:</p>
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="font-semibold text-[#071739]">Students</p>
            <p className="mt-1 text-sm">
              Students must provide <strong>accurate academic and project information</strong>,
              including institution, education status, skills, and project details represented on
              their profile.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="font-semibold text-[#071739]">Employees / Professionals</p>
            <p className="mt-1 text-sm">
              Employees and professionals must provide <strong>accurate experience and notice
              period</strong> information, including role history, skills, availability, and
              compensation expectations.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <p className="font-semibold text-[#071739]">Company HRs / Admins</p>
            <p className="mt-1 text-sm">
              Company HRs and admins must be <strong>authorized corporate representatives</strong>{' '}
              of the organization they register. They are responsible for the accuracy of company
              details, role information, and communications sent through JobsIn.
            </p>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          You must be legally capable of entering into these terms and must not impersonate another
          person or organization.
        </p>
      </Section>

      <Section id="verification" title="2. Employer Verification & Mandatory Pay Bands">
        <p>
          To protect candidates from spam and misleading outreach, employer access is controlled:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Platform Admin approval required:</strong> Companies must pass Platform Admin
            verification before they can send structured pitches to candidates.
          </li>
          <li>
            <strong>Daily pitch limits:</strong> Verified employer accounts are subject to daily
            pitch limits to prevent spam and abusive outreach.
          </li>
          <li>
            <strong>Mandatory upfront salary/stipend bands:</strong> Every pitch must include a
            clear compensation band (salary or stipend) upfront. <strong>No bait-and-switch</strong>{' '}
            tactics are permitted; material misrepresentation of compensation may result in
            suspension or removal.
          </li>
          <li>
            <strong>Accurate role details:</strong> Employers must provide truthful role, location,
            and hiring information in every pitch.
          </li>
        </ul>
      </Section>

      <Section id="prohibited" title="3. Prohibited Conduct">
        <p>You agree not to misuse JobsIn. Prohibited conduct includes, without limitation:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Scraping or harvesting:</strong> Scraping, crawling, exporting, or bulk-
            collecting anonymized <code>talent_public</code> profiles or platform data by manual
            or automated means.
          </li>
          <li>
            <strong>Bypassing controls:</strong> Attempting to bypass employer domain blocks,
            consent gates, authentication, rate limits, or other security/privacy controls.
          </li>
          <li>
            <strong>Misusing unlocked data:</strong> Sharing unlocked candidate resumes or private
            identity details outside the hiring company or using them for purposes unrelated to the
            accepted pitch/hiring process.
          </li>
          <li>
            <strong>Misrepresentation:</strong> Providing false identity, company authorization,
            compensation bands, role details, or candidate credentials.
          </li>
          <li>
            <strong>Abuse and interference:</strong> Spamming, harassment, reverse engineering,
            introducing malware, or disrupting platform operations.
          </li>
        </ul>
        <p className="text-sm text-slate-600">
          Violations may result in immediate account suspension, removal of access, reporting to
          relevant authorities, and other legal action where appropriate.
        </p>
      </Section>

      <Section id="liability-law" title="4. Limitation of Liability & Governing Law">
        <p>
          <strong>Platform role:</strong> JobsIn is a reverse-pitch introduction platform that
          connects candidates and employers. JobsIn is <strong>not a party to any employment
          contract, offer, negotiation, or hiring decision</strong> between users.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>No hiring guarantee:</strong> We do not guarantee interviews, offers,
            employment outcomes, candidate suitability, or employer legitimacy beyond our
            verification and platform controls.
          </li>
          <li>
            <strong>User responsibility:</strong> Users are responsible for their own due diligence,
            decisions, and compliance with applicable employment, tax, and labor laws.
          </li>
          <li>
            <strong>Limitation of liability:</strong> To the maximum extent permitted by applicable
            law, Vardhakah Technologies Private Limited and its affiliates, officers, employees, and
            partners shall not be liable for indirect, incidental, special, consequential, or
            punitive damages, or for loss of profits, data, goodwill, or employment opportunities
            arising from or related to use of the platform.
          </li>
          <li>
            <strong>Governing law:</strong> These terms are governed by the{' '}
            <strong>laws of India</strong>. Courts and tribunals in India shall have jurisdiction,
            subject to applicable law.
          </li>
        </ul>
        <p className="text-sm text-slate-600">
          If any provision of these terms is found unenforceable, the remaining provisions will
          continue in effect. Continued use of JobsIn after updates to these terms constitutes
          acceptance of the revised terms.
        </p>
      </Section>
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
