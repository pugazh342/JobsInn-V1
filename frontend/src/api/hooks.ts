/**
 * TanStack Query hooks for all JobsInn `/api/v1/*` reads and mutations.
 * Keeps cache invalidation consistent across portals.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { jobsInnApi } from './endpoints';
import type {
  CreatePitchNotePayload,
  CreatePitchPayload,
  DiscoveryTalentFilters,
  OnboardPayload,
  RespondPitchPayload,
  SendMessagePayload,
  UpdateCompanyProfilePayload,
  UpdatePitchStagePayload,
  UpdateTalentProfilePayload,
  VerifyCompanyPayload,
} from '@/types';

export const queryKeys = {
  talentProfile: ['talent', 'profile'] as const,
  talentPitches: ['pitches', 'inbox'] as const,
  recruiterPitches: ['pitches', 'pipeline'] as const,
  discovery: (filters: DiscoveryTalentFilters) => ['discovery', 'talent', filters] as const,
  resumeUrl: (pitchId: string) => ['pitches', pitchId, 'resume-url'] as const,
  myCompany: ['companies', 'me'] as const,
  companyRecruiters: ['companies', 'me', 'recruiters'] as const,
  adminCompanies: (status?: string) => ['admin', 'companies', status ?? 'all'] as const,
  notifications: ['notifications'] as const,
};

// Onboarding
export function useOnboardMutation() {
  return useMutation({
    mutationFn: (payload: OnboardPayload) => jobsInnApi.onboard(payload),
  });
}

// Talent hooks
export function useTalentProfileQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.talentProfile,
    queryFn: () => jobsInnApi.getTalentProfile(),
    enabled,
  });
}

export function useUpdateTalentProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateTalentProfilePayload) => jobsInnApi.updateTalentProfile(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.talentProfile, updated);
    },
  });
}

function hasPdfExtension(name: string): boolean {
  return name.toLowerCase().endsWith('.pdf');
}

function hasSuspiciousDoubleExtension(name: string): boolean {
  const lower = name.toLowerCase();
  const parts = lower.split('.').filter(Boolean);
  if (parts.length <= 2) return false;
  // e.g. resume.pdf.exe
  return parts[parts.length - 1] !== 'pdf' || parts.slice(0, -1).includes('pdf');
}

export function useResumeUploadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const name = file.name || '';
      if (!hasPdfExtension(name) || hasSuspiciousDoubleExtension(name)) {
        throw new Error('Only a clean .pdf resume is allowed (no double extensions).');
      }
      if (file.type && file.type !== 'application/pdf') {
        // Some browsers may omit type; backend still validates magic bytes.
        throw new Error('Only PDF resumes are accepted.');
      }
      if (file.size <= 0) {
        throw new Error('The selected file is empty.');
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Resume file must be 5 MB or smaller.');
      }

      // Server-proxied upload (backend validates magic bytes + active content).
      const result = await jobsInnApi.uploadResume(file);
      return {
        fileName: result.fileName || 'resume.pdf',
        uploadedAt: result.resumeUpdatedAt || new Date().toISOString(),
      };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.talentProfile });
    },
  });
}

export function useTalentPitchesQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.talentPitches,
    queryFn: () => jobsInnApi.getTalentPitches(),
    enabled,
  });
}

export function useRespondToPitchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pitchId, payload }: { pitchId: string; payload: RespondPitchPayload }) =>
      jobsInnApi.respondToPitch(pitchId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.talentPitches });
    },
  });
}

// Recruiter hooks
export function useDiscoveryTalentQuery(filters: DiscoveryTalentFilters, enabled = true) {
  return useQuery({
    queryKey: queryKeys.discovery(filters),
    queryFn: () => jobsInnApi.discoverTalent(filters),
    enabled,
  });
}

export function useRecruiterPitchesQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.recruiterPitches,
    queryFn: () => jobsInnApi.getRecruiterPitches(),
    enabled,
  });
}

export function useCreatePitchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePitchPayload) => jobsInnApi.createPitch(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.recruiterPitches });
    },
  });
}

export function usePitchResumeUrlMutation() {
  return useMutation({
    mutationFn: async (pitchId: string) => {
      const blob = await jobsInnApi.getResumeDownloadBlob(pitchId);
      const url = URL.createObjectURL(blob);
      return {
        url,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        fileName: 'resume.pdf',
      };
    },
  });
}

export function useUpdatePitchStageMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pitchId, payload }: { pitchId: string; payload: UpdatePitchStagePayload }) =>
      jobsInnApi.updatePitchStage(pitchId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.recruiterPitches });
    },
  });
}

export function useCreatePitchNoteMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pitchId, payload }: { pitchId: string; payload: CreatePitchNotePayload }) =>
      jobsInnApi.createPitchNote(pitchId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.recruiterPitches });
    },
  });
}

// Company Admin hooks
export function useMyCompanyQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.myCompany,
    queryFn: () => jobsInnApi.getMyCompany(),
    enabled,
  });
}

export function useCompanyRecruitersQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.companyRecruiters,
    queryFn: () => jobsInnApi.getCompanyRecruiters(),
    enabled,
  });
}

export function useInviteRecruiterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { email: string; fullName?: string }) =>
      jobsInnApi.inviteRecruiter(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.companyRecruiters });
    },
  });
}

export function useUpdateCompanyProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCompanyProfilePayload) => jobsInnApi.updateMyCompany(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myCompany });
    },
  });
}

// Platform Admin hooks
export function useAdminCompaniesQuery(status?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.adminCompanies(status),
    queryFn: () => jobsInnApi.listCompaniesForAdmin(status),
    enabled,
  });
}

export function useVerifyCompanyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ companyId, payload }: { companyId: string; payload: VerifyCompanyPayload }) =>
      jobsInnApi.verifyCompany(companyId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'companies'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myCompany });
    },
  });
}

// Chat write path (REST only - never direct Firestore writes)
export function useSendMessageMutation(pitchId: string) {
  return useMutation({
    mutationFn: (payload: SendMessagePayload) => jobsInnApi.sendMessage(pitchId, payload),
  });
}

// Notifications
export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => jobsInnApi.getNotifications(),
    enabled,
    refetchInterval: 30_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) => jobsInnApi.markNotificationRead(notificationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => jobsInnApi.markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
    },
  });
}
