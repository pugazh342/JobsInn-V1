import { ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Menu, ShieldCheck, X } from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '@/auth';
import { CookieSettingsButton } from '@/components/ConsentManager';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { user, role } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const portalRoute = getDefaultRouteForRole(role);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#071739] selection:bg-[#0066FF] selection:text-white">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-[#050A18] p-1 ring-1 ring-slate-900/10">
              <img
                src="/brand/jobsin-logo.jpeg"
                alt="JobsIn Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-[#071739]">
                JobsIn
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Reverse-Pitch Hiring
              </span>
            </div>
          </Link>

          {/* Desktop Links */}
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="/#how-it-works" className="hover:text-[#071739] transition-colors">
              Architecture
            </a>
            <a href="/#why-jobsin" className="hover:text-[#071739] transition-colors">
              Why JobsIn
            </a>
            <a href="/#organization" className="hover:text-[#071739] transition-colors">
              Vardhakah
            </a>
            <Link to="/security" className="hover:text-[#071739] transition-colors">
              Security
            </Link>
          </nav>

          {/* Desktop Auth Actions */}
          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <Link
                to={portalRoute}
                className="inline-flex items-center gap-2 rounded-lg bg-[#071739] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0066FF] transition-colors"
              >
                Open Portal <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-semibold text-[#071739] hover:bg-slate-100 transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#0052CC] transition-colors"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-[#071739] md:hidden"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a href="/#how-it-works" onClick={() => setMobileOpen(false)} className="py-1.5">
                Architecture
              </a>
              <a href="/#why-jobsin" onClick={() => setMobileOpen(false)} className="py-1.5">
                Why JobsIn
              </a>
              <a href="/#organization" onClick={() => setMobileOpen(false)} className="py-1.5">
                Vardhakah Technologies
              </a>
              <Link to="/security" onClick={() => setMobileOpen(false)} className="py-1.5">
                Security
              </Link>
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
                {user ? (
                  <Link
                    to={portalRoute}
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#071739] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Open Portal <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-[#071739]"
                    >
                      Sign in
                    </Link>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg bg-[#0066FF] px-4 py-2.5 text-center text-sm font-semibold text-white"
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/brand/vardhakah-emblem.jpeg"
                  alt="Vardhakah Technologies Emblem"
                  className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                />
                <div>
                  <p className="text-sm font-bold text-[#071739]">
                    Vardhakah Technologies Private Limited
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    MSME Registered Enterprise · India
                  </p>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-slate-600 max-w-md">
                Advancing Technology. Enabling Progress. JobsIn is engineered by Vardhakah
                Technologies to replace noisy job boards with privacy-first, compensation-transparent
                reverse-pitch hiring.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
                Platform
              </p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><Link to="/login" className="hover:text-[#0066FF]">Talent Portal</Link></li>
                <li><Link to="/login" className="hover:text-[#0066FF]">Recruiter Studio</Link></li>
                <li><Link to="/login" className="hover:text-[#0066FF]">Company Admin</Link></li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-400">
                Trust & Legal
              </p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li><Link to="/security" className="hover:text-[#0066FF]">Security Architecture</Link></li>
                <li><Link to="/privacy" className="hover:text-[#0066FF]">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-[#0066FF]">Terms of Service</Link></li>
                <li><CookieSettingsButton className="text-left text-slate-600 hover:text-[#0066FF]" /></li>
              </ul>
              <div className="pt-2 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0066FF]" />
                Dual-Layer PII Isolation Active
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>© {new Date().getFullYear()} Vardhakah Technologies Private Limited. All rights reserved.</p>
            <p className="font-mono">JobsIn v1.0 · Privacy-First Reverse Hiring</p>
          </div>
        </div>
      </footer>
    </div>
  );
}