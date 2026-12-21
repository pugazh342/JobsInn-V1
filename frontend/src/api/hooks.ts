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

export function useResumeUploadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      if (file.type !== 'application/pdf') {
        throw new Error('Only PDF resumes are accepted.');
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('Resume file must be 5 MB or smaller.');
      }

      // 1. Obtain short-lived signed upload credentials from the JobsInn backend
      const sig = await jobsInnApi.getResumeUploadSignature({
        fileName: file.name,
        contentType: 'application/pdf',
        sizeBytes: file.size,
      });

      // 2. Upload PDF directly to the signed storage endpoint (e.g. Cloudinary)
      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', sig.apiKey);
      formData.append('timestamp', String(sig.timestamp));
      formData.append('signature', sig.signature);
      formData.append('folder', sig.folder);
      formData.append('public_id', sig.publicId);

      const uploadUrl =
        sig.uploadUrl ||
        `https://api.cloudinary.com/v1_1/${sig.cloudName}/${sig.resourceType ?? 'raw'}/upload`;

      const uploadResponse = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
      });

      if (!uploadResponse.ok) {
        const text = await uploadResponse.text().catch(() => '');
        throw new Error(text || `Resume upload failed (${uploadResponse.status}).`);
      }

      return {
        fileName: file.name,
        uploadedAt: new Date().toISOString(),
        publicId: sig.publicId,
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
    mutationFn: (pitchId: string) => jobsInnApi.getPitchResumeUrl(pitchId),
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
