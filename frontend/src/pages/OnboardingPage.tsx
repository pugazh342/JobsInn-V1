import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Building2, CheckCircle2, Loader2, UserCheck } from 'lucide-react';
import clsx from 'clsx';
import { getDefaultRouteForRole, useAuth } from '@/auth';
import { useOnboardMutation } from '@/api';

export function OnboardingPage() {
  const { user, role, refreshClaims } = useAuth();
  const navigate = useNavigate();
  const onboardMutation = useOnboardMutation();

  const [selectedRole, setSelectedRole] = useState<'talent' | 'company_admin'>('talent');
  const [companyName, setCompanyName] = useState('');
  const [domain, setDomain] = useState('');
  const [industry, setIndustry] = useState('');

  if (role) {
    return <Navigate to={getDefaultRouteForRole(role)} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onboardMutation.mutateAsync(
      selectedRole === 'talent'
        ? { role: 'talent' }
        : {
            role: 'company_admin',
            companyName: companyName.trim() || undefined,
            domain: domain.trim() || undefined,
            industry: industry.trim() || undefined,
          },
    );

    // Force-refresh Firebase ID token to pick up the server-assigned role custom claim
    const nextRole = await refreshClaims();
    navigate(getDefaultRouteForRole(nextRole), { replace: true });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Choose your JobsInn role</h1>
        <p className="mt-2 text-sm text-slate-600">
          Signed in as <span className="font-semibold text-slate-900">{user?.email}</span>. Your
          selection assigns a server-verified Firebase custom claim.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                {
                  value: 'talent' as const,
                  title: 'Talent',
                  description:
                    'Stay anonymous in discovery, block employer domains, and accept pitches with transparent pay.',
                  icon: UserCheck,
                },
                {
                  value: 'company_admin' as const,
                  title: 'Company Admin',
                  description:
                    'Register your company for verification, manage recruiters, and send structured pitches.',
                  icon: Building2,
                },
              ] as const
            ).map((option) => {
              const Icon = option.icon;
              const active = selectedRole === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSelectedRole(option.value)}
                  className={clsx(
                    'flex flex-col items-start rounded-2xl border p-5 text-left transition',
                    active
                      ? 'border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300',
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className={clsx(
                        'flex h-10 w-10 items-center justify-center rounded-xl',
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600',
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    {active && <CheckCircle2 className="h-5 w-5 text-indigo-600" />}
                  </div>
                  <h2 className="mt-4 text-base font-semibold text-slate-900">{option.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {option.description}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedRole === 'company_admin' && (
            <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Company name
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Labs Inc."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Company domain
                </label>
                <input
                  type="text"
                  required
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="acme.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Industry</label>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="Developer Tools"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>
          )}

          {onboardMutation.isError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {onboardMutation.error instanceof Error
                  ? onboardMutation.error.message
                  : 'Onboarding failed.'}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={onboardMutation.isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:bg-slate-300"
          >
            {onboardMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Complete onboarding
          </button>
        </form>
      </div>
    </div>
  );
}
