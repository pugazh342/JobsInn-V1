import clsx from 'clsx';
import type { PitchStatus, VerificationStatus } from '@/types';

const pitchStyles: Record<PitchStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  accepted: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  declined: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const verificationStyles: Record<VerificationStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  verified: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export function PitchStatusBadge({ status }: { status: PitchStatus }) {
  const label =
    status === 'pending'
      ? 'Pending'
      : status === 'accepted'
        ? 'Accepted'
        : 'Declined';
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        pitchStyles[status],
      )}
    >
      {label}
    </span>
  );
}

export function VerificationStatusBadge({ status }: { status: VerificationStatus }) {
  const label =
    status === 'pending'
      ? 'Pending'
      : status === 'verified'
        ? 'Verified'
        : 'Rejected';
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        verificationStyles[status],
      )}
    >
      {label}
    </span>
  );
}
