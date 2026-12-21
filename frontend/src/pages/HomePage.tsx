import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Ban,
  Building2,
  Check,
  Eye,
  EyeOff,
  FileLock2,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';

export function HomePage() {
  const [previewUnlocked, setPreviewUnlocked] = useState(false);

  return (
    <PublicLayout>
      {/* HERO: Editorial Split Grid */}
      <section className="relative border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-24 lg:px-8">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-mono text-xs text-[#071739]">
              <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
              A Product of Vardhakah Technologies Pvt. Ltd. (MSME Registered)
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-[#071739] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              Companies pitch you.{' '}
              <span className="text-[#0066FF]">Your identity stays locked</span> until you say yes.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              JobsIn flips broken job boards upside down. Talent publishes an anonymized skill card
              with blocked employer domains. Verified recruiters send structured pitches with
              mandatory pay bands—and your private profile and PDF resume unlock only after you
              accept.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#071739] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0066FF] transition-colors"
              >
                Enter as Talent <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#071739] hover:border-[#071739] transition-colors"
              >
                Hire Verified Talent
              </Link>
            </div>

            {/* Key Metrics Strip */}
            <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 font-mono">
              <div>
                <p className="text-lg font-bold text-[#071739]">2-Layer</p>
                <p className="text-xs text-slate-500">Public / Private PII Split</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[#071739]">100%</p>
                <p className="text-xs text-slate-500">Verified Employers Only</p>
              </div>
              <div>
                <p className="text-lg font-bold text-[#071739]">Mandatory</p>
                <p className="text-xs text-slate-500">Upfront Salary Bands</p>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Dual-Layer Privacy Preview */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-[#071739] p-5 text-white shadow-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#F59E0B]">
                    Live Architecture Preview
                  </p>
                  <p className="text-sm font-semibold">Dual-Layer Talent Card</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewUnlocked((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 font-mono text-xs font-medium hover:bg-white/20 transition-colors"
                >
                  {previewUnlocked ? (
                    <>
                      <Unlock className="h-3.5 w-3.5 text-emerald-400" /> Pitch Accepted
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5 text-[#F59E0B]" /> Discovery Mode
                    </>
                  )}
                </button>
              </div>

              {/* Public Layer */}
              <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded bg-[#0066FF]/20 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                    talent_public
                  </span>
                  <span className="font-mono text-xs text-slate-300">Remote · Experienced</span>
                </div>
                <div>
                  <p className="text-lg font-bold tracking-tight">
                    {previewUnlocked ? 'Arjun Menon' : 'Talent #7F2A'}
                  </p>
                  <p className="text-xs text-slate-300">
                    Security & Distributed Systems Engineer · 4 yrs
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['Go', 'TypeScript', 'PostgreSQL', 'AppSec'].map((skill) => (
                    <span
                      key={skill}
                      className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-slate-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-xs">
                  <span className="text-slate-400">Expected Band</span>
                  <span className="font-semibold text-emerald-300">$95,000 – $125,000 USD</span>
                </div>
              </div>

              {/* Private Layer */}
              <div className="mt-3 rounded-xl border border-dashed border-white/20 bg-black/25 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[11px] text-slate-400">talent_private</span>
                  {previewUnlocked ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                      <Eye className="h-3 w-3" /> Unlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#F59E0B]">
                      <EyeOff className="h-3 w-3" /> Masked
                    </span>
                  )}
                </div>
                {previewUnlocked ? (
                  <div className="space-y-1 font-mono text-xs text-slate-200">
                    <p>Email: arjun.menon@example.dev</p>
                    <p>GitHub: github.com/arjun-sec</p>
                    <p className="text-sky-300">Resume: Signed PDF URL (expires in 15m)</p>
                  </div>
                ) : (
                  <p className="font-mono text-xs text-slate-400">
                    Name, email, phone, GitHub/LinkedIn, and signed PDF resume remain server-locked
                    until the candidate accepts your pitch.
                  </p>
                )}
              </div>

              <p className="mt-3 text-center font-mono text-[11px] text-slate-400">
                Click the button above to toggle Discovery vs. Accepted state
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ORGANIZATION BANNER: Vardhakah Technologies */}
      <section id="organization" className="border-b border-slate-200 bg-[#F8FAFC] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-5 flex justify-center">
              <img
                src="/brand/vardhakah-banner.jpeg"
                alt="Vardhakah Technologies Private Limited"
                className="max-h-36 w-auto object-contain"
              />
            </div>
            <div className="lg:col-span-7 space-y-3 border-t border-slate-100 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#0066FF]">
                <Building2 className="h-4 w-4" /> Built & Operated By
              </div>
              <h2 className="text-2xl font-bold text-[#071739]">
                Vardhakah Technologies Private Limited
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                An <strong>MSME Registered</strong> Indian technology enterprise committed to{' '}
                <em>"Advancing Technology. Enabling Progress."</em> JobsIn is engineered with
                strict role-based access control, zero-trust data separation, and transparent hiring
                mechanics for modern engineering and product teams.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CORE FEATURES: Architectural Bento */}
      <section id="how-it-works" className="border-b border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0066FF]">
              Platform Architecture
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#071739]">
              Engineered for signal, privacy, and zero spam.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: 'Dual-Layer Identity',
                desc: 'Discovery runs strictly on anonymized talent_public records. PII lives in isolated talent_private documents.',
              },
              {
                icon: Ban,
                title: 'Employer Domain Blocking',
                desc: 'Block your current employer domain so their recruiters never see your card or send you a pitch.',
              },
              {
                icon: Sparkles,
                title: 'Mandatory Pay Bands',
                desc: 'Recruiters cannot send vague outreach. Every structured pitch requires role scope and compensation range.',
              },
              {
                icon: FileLock2,
                title: 'Expiring Signed Resumes',
                desc: 'PDF resumes are uploaded privately and shared only via short-lived signed URLs after pitch acceptance.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 hover:border-[#0066FF]/50 transition-colors"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#071739] text-white">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#071739]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY CHOOSE JOBSIN: Comparison Matrix */}
      <section id="why-jobsin" className="bg-[#F8FAFC] py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0066FF]">
              Why Choose JobsIn
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#071739]">
              Traditional Job Boards vs. JobsIn
            </h2>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-3 border-b border-slate-200 bg-[#071739] px-4 py-3.5 text-xs font-mono uppercase tracking-wider text-white sm:px-6">
              <div>Dimension</div>
              <div className="text-slate-300">Traditional Boards</div>
              <div className="text-[#F59E0B]">JobsIn</div>
            </div>
            {[
              ['Application Flow', 'Candidates spam 100+ resumes', 'Verified companies pitch you'],
              ['Candidate Privacy', 'Public resume databases', 'Anonymized until you accept'],
              ['Compensation', 'Hidden until final round', 'Mandatory upfront pay band'],
              ['Current Employer Risk', 'Anyone can search your profile', 'Server-enforced domain blocking'],
              ['Recruiter Quality', 'Unverified agencies & spam', 'Platform-admin verified companies'],
            ].map(([dim, trad, jobsin]) => (
              <div
                key={dim}
                className="grid grid-cols-3 items-center gap-2 border-b border-slate-100 px-4 py-4 text-xs sm:px-6 sm:text-sm last:border-b-0"
              >
                <div className="font-semibold text-[#071739]">{dim}</div>
                <div className="flex items-start gap-1.5 text-slate-500">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  <span>{trad}</span>
                </div>
                <div className="flex items-start gap-1.5 font-medium text-[#071739]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{jobsin}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Final CTA Band */}
          <div className="mt-12 rounded-2xl bg-[#071739] p-8 text-center text-white sm:p-12">
            <h3 className="text-2xl font-bold sm:text-3xl">
              Ready to hire or get hired without the noise?
            </h3>
            <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
              Create your anonymized Talent profile or register your Company Admin account for
              verification in under two minutes.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0066FF] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0052CC] transition-colors"
              >
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/security"
                className="inline-flex items-center justify-center rounded-lg border border-white/20 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Read Security Architecture
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}