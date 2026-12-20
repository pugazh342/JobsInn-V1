/**
 * Platform Admin Portal:
 * Verification queue calling `PATCH /api/v1/admin/companies/:id/verify`.
 */

import { useState } from 'react';
import { CheckCircle2, Globe, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import clsx from 'clsx';
import { useAdminCompaniesQuery, useVerifyCompanyMutation } from '@/api';
import { VerificationStatusBadge } from '@/components/StatusBadge';
import { formatDateTime } from '@/lib/format';
import type { VerificationStatus } from '@/types';

type FilterStatus = 'all' | VerificationStatus;

export function PlatformAdminPage() {
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('pending');
  const [notesByCompany, setNotesByCompany] = useState<Record<string, string>>({});

  const companiesQuery = useAdminCompaniesQuery(
    statusFilter === 'all' ? undefined : statusFilter,
  );
  const verifyMutation = useVerifyCompanyMutation();

  const companies = companiesQuery.data ?? [];

  const handleDecision = async (companyId: string, status: 'verified' | 'rejected') => {
    await verifyMutation.mutateAsync({
      companyId,
      payload: {
        status,
        note: notesByCompany[companyId]?.trim() || undefined,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Platform Admin · Verification Queue
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review employer domains and approve or reject company access to anonymized talent.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {(['pending', 'verified', 'rejected', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={clsx(
                'rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition',
                statusFilter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {verifyMutation.isError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {verifyMutation.error instanceof Error
            ? verifyMutation.error.message
            : 'Failed to update company verification status.'}
        </div>
      )}

      {companiesQuery.isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading verification queue…
        </div>
      ) : companiesQuery.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {companiesQuery.error instanceof Error
            ? companiesQuery.error.message
            : 'Unable to load companies.'}
        </div>
      ) : companies.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">Queue is clear</h3>
          <p className="mt-1 text-xs text-slate-500">
            No companies match the &ldquo;{statusFilter}&rdquo; filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {companies.map((company) => (
            <article
              key={company.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-bold text-slate-900">{company.name}</h2>
                    <VerificationStatusBadge status={company.verificationStatus} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5 text-slate-400" />
                      {company.domain || 'No domain'}
                    </span>
                    {company.industry && <span>{company.industry}</span>}
                    <span>Submitted {formatDateTime(company.createdAt)}</span>
                  </div>
                </div>

                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={notesByCompany[company.id] ?? ''}
                    onChange={(e) =>
                      setNotesByCompany((prev) => ({
                        ...prev,
                        [company.id]: e.target.value,
                      }))
                    }
                    placeholder="Optional review note…"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={verifyMutation.isPending}
                      onClick={() => handleDecision(company.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={verifyMutation.isPending}
                      onClick={() => handleDecision(company.id, 'verified')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verify
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
