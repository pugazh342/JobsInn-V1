import type { CompensationRange, PitchStatus, VerificationStatus } from '@/types';

export function formatCompensation(comp: CompensationRange): string {
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: comp.currency || 'USD',
    maximumFractionDigits: 0,
  });
  const suffix = comp.period === 'monthly' ? '/mo' : '/yr';
  return `${formatter.format(comp.min)} – ${formatter.format(comp.max)}${suffix}`;
}

export function formatOptionalCompRange(
  min?: number,
  max?: number,
  currency = 'USD',
): string {
  if (min === undefined && max === undefined) return 'Open / negotiable';
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });
  if (min !== undefined && max !== undefined) {
    return `${formatter.format(min)} – ${formatter.format(max)}`;
  }
  if (min !== undefined) return `${formatter.format(min)}+`;
  return `Up to ${formatter.format(max!)}`;
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeRole(role: string | null): string {
  switch (role) {
    case 'talent':
      return 'Talent';
    case 'recruiter':
      return 'Recruiter';
    case 'company_admin':
      return 'Company Admin';
    case 'platform_admin':
      return 'Platform Admin';
    default:
      return 'Onboarding';
  }
}

export const PITCH_STATUS_LABELS: Record<PitchStatus, string> = {
  pending: 'Pending Review',
  accepted: 'Accepted · Identity Revealed',
  declined: 'Declined',
};

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  pending: 'Pending Verification',
  verified: 'Verified',
  rejected: 'Rejected',
};
