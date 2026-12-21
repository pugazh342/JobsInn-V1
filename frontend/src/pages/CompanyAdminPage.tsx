/**
 * Company Admin Portal:
 * - Company verification status banner
 * - Recruiter team view (`GET /api/v1/companies/me/recruiters`)
 * - Invite recruiter via REST (`POST /api/v1/companies/me/recruiters`)
 */

import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  Save,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import clsx from 'clsx';
import {
  useCompanyRecruitersQuery,
  useInviteRecruiterMutation,
  useMyCompanyQuery,
  useUpdateCompanyProfileMutation,
} from '@/api';
import { VerificationStatusBadge } from '@/components/StatusBadge';
import { AccountDangerZone } from '@/components/AccountDangerZone';
import { formatDateTime } from '@/lib/format';

export function CompanyAdminPage() {
  const companyQuery = useMyCompanyQuery();
  const recruitersQuery = useCompanyRecruitersQuery();
  const inviteMutation = useInviteRecruiterMutation();
  const updateCompanyMutation = useUpdateCompanyProfileMutation();

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');

  const [companyName, setCompanyName] = useState('');
  const [companyDomain, setCompanyDomain] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [companySize, setCompanySize] = useState<'1-10' | '11-50' | '51-200' | '201-500' | '500+'>('1-10');
  const [companyLocation, setCompanyLocation] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState(false);

  const company = companyQuery.data;
  const recruiters = recruitersQuery.data ?? [];

  useEffect(() => {
    if (!company) return;
    setCompanyName(company.name ?? '');
    setCompanyDomain(company.domain ?? '');
    setCompanyWebsite(company.website ?? '');
    setCompanyLocation(company.location ?? '');
    const allowedSizes = ['1-10', '11-50', '51-200', '201-500', '500+'] as const;
    if (company.size && (allowedSizes as readonly string[]).includes(company.size)) {
      setCompanySize(company.size as (typeof allowedSizes)[number]);
    }
  }, [company]);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    await inviteMutation.mutateAsync({
      email: inviteEmail.trim(),
      fullName: inviteName.trim() || undefined,
    });
    setInviteEmail('');
    setInviteName('');
  };

  const handleSaveCompanyProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileSaveSuccess(false);
    await updateCompanyMutation.mutateAsync({
      name: companyName.trim(),
      domain: companyDomain.trim().toLowerCase(),
      website: companyWebsite.trim() || undefined,
      size: companySize,
      location: companyLocation.trim() || undefined,
    });
    setProfileSaveSuccess(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Company Admin</h1>
        <p className="mt-1 text-sm text-slate-600">
          Monitor verification status and manage your recruiting team.
        </p>
      </div>

      {/* Company Verification Status Banner */}
      {companyQuery.isLoading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading company profile…
        </div>
      ) : companyQuery.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
          {companyQuery.error instanceof Error
            ? companyQuery.error.message
            : 'Unable to load company details.'}
        </div>
      ) : company ? (
        <section
          className={clsx(
            'rounded-2xl border p-6',
            company.verificationStatus === 'verified'
              ? 'border-emerald-200 bg-emerald-50/70'
              : company.verificationStatus === 'rejected'
                ? 'border-rose-200 bg-rose-50/70'
                : 'border-amber-200 bg-amber-50/70',
          )}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              {company.verificationStatus === 'verified' ? (
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              ) : company.verificationStatus === 'rejected' ? (
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
              ) : (
                <Clock className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0">
                <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">
                  <h2 className="min-w-0 break-words text-lg font-bold text-slate-900">
                    {company.name || 'Company'}
                  </h2>
                  <span className="shrink-0">
                    <VerificationStatusBadge status={company.verificationStatus} />
                  </span>
                </div>
                <p className="mt-1 break-all text-xs text-slate-500">
                  <span className="font-medium text-slate-600">Company ID:</span>{' '}
                  <span className="font-mono">{company.id}</span>
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  {company.verificationStatus === 'verified'
                    ? 'Your company is verified. Recruiters can search anonymized talent and send pitches.'
                    : company.verificationStatus === 'rejected'
                      ? 'Verification was declined. Review the admin note below and contact platform support.'
                      : 'Your company is awaiting platform admin verification before recruiters can send pitches.'}
                </p>
                {company.verificationNote && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-3 py-1 text-xs text-slate-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Note: {company.verificationNote}
                  </p>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
              <div className="min-w-0">
                <span className="block font-medium text-slate-500">Domain</span>
                <span className="break-all font-semibold text-slate-900">{company.domain || '-'}</span>
              </div>
              <div>
                <span className="block font-medium text-slate-500">Daily pitch limit</span>
                <span className="font-semibold text-slate-900">{company.dailyPitchLimit}</span>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Company Profile Editor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Building2 className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Company Profile</h2>
            <p className="text-xs text-slate-500">
              Keep your company details accurate. These are used for verification and recruiter trust.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveCompanyProfile} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Company name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={companyName}
                onChange={(e) => {
                  setCompanyName(e.target.value);
                  setProfileSaveSuccess(false);
                }}
                placeholder="Acme Technologies Pvt Ltd"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Company domain</label>
              <input
                type="text"
                required
                value={companyDomain}
                onChange={(e) => {
                  setCompanyDomain(e.target.value.toLowerCase());
                  setProfileSaveSuccess(false);
                }}
                placeholder="acme.com"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">Lowercase domain only (e.g. acme.com).</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Website (optional)</label>
              <input
                type="url"
                value={companyWebsite}
                onChange={(e) => {
                  setCompanyWebsite(e.target.value);
                  setProfileSaveSuccess(false);
                }}
                placeholder="https://www.acme.com"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Company size</label>
              <select
                value={companySize}
                onChange={(e) => {
                  setCompanySize(e.target.value as '1-10' | '11-50' | '51-200' | '201-500' | '500+');
                  setProfileSaveSuccess(false);
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="1-10">1-10</option>
                <option value="11-50">11-50</option>
                <option value="51-200">51-200</option>
                <option value="201-500">201-500</option>
                <option value="500+">500+</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Location (optional)</label>
              <input
                type="text"
                value={companyLocation}
                onChange={(e) => {
                  setCompanyLocation(e.target.value);
                  setProfileSaveSuccess(false);
                }}
                placeholder="Bengaluru, India"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {updateCompanyMutation.isError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {updateCompanyMutation.error instanceof Error
                ? updateCompanyMutation.error.message
                : 'Failed to update company profile.'}
            </div>
          )}

          {profileSaveSuccess && !updateCompanyMutation.isPending && !updateCompanyMutation.isError && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Company profile updated.
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={updateCompanyMutation.isPending || !company}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:bg-slate-300"
            >
              {updateCompanyMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save company profile
            </button>
            {!company && (
              <span className="text-xs text-slate-500">Load company details before editing.</span>
            )}
          </div>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recruiter Team Table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <Users className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Recruiter Team</h2>
          </div>

          {recruitersQuery.isLoading ? (
            <div className="flex items-center justify-center py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading team…
            </div>
          ) : recruitersQuery.isError ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
              {recruitersQuery.error instanceof Error
                ? recruitersQuery.error.message
                : 'Unable to load recruiter team.'}
            </div>
          ) : recruiters.length === 0 ? (
            <div className="py-12 text-center">
              <Building2 className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">No recruiters added yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Invite recruiters from your company domain using the form.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="pb-3 pr-4">Member</th>
                    <th className="pb-3 pr-4">Role</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recruiters.map((member) => (
                    <tr key={member.uid}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">
                          {member.fullName || member.email}
                        </p>
                        <p className="text-xs text-slate-500">{member.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs font-medium capitalize text-slate-700">
                        {member.role.replace('_', ' ')}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
                          {member.status}
                        </span>
                      </td>
                      <td className="py-3 text-xs text-slate-500">
                        {formatDateTime(member.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Invite Recruiter Form */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <UserPlus className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Invite Recruiter</h2>
          </div>

          <form onSubmit={handleInvite} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full name</label>
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Jordan Taylor"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Work email</label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="recruiter@company.com"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {inviteMutation.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {inviteMutation.error instanceof Error
                  ? inviteMutation.error.message
                  : 'Invite failed.'}
              </div>
            )}

            {inviteMutation.isSuccess && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                Recruiter invite submitted.
              </div>
            )}

            <button
              type="submit"
              disabled={inviteMutation.isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-300"
            >
              {inviteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Send invite
            </button>
          </form>
        </aside>
      </div>

      <AccountDangerZone />
    </div>
  );
}
