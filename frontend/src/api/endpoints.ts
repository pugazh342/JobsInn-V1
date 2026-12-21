/**
 * Typed REST endpoint wrappers for JobsInn `/api/v1/*`.
 * All mutations go through these endpoints — zero direct Firestore writes anywhere.
 */

import { apiClient } from './client';
import type {
  AnonymizedTalentCard,
  ChatMessage,
  Company,
  CreatePitchPayload,
  CreatePitchNotePayload,
  DiscoveryTalentFilters,
  NotificationsResponse,
  OnboardPayload,
  OnboardResponse,
  Pitch,
  RecruiterMember,
  RespondPitchPayload,
  ResumeUploadSignatureResponse,
  ResumeUrlResponse,
  SendMessagePayload,
  TalentProfile,
  UpdateCompanyProfilePayload,
  UpdatePitchStagePayload,
  UpdateTalentProfilePayload,
  VerifyCompanyPayload,
} from '@/types';

export const jobsInnApi = {
  // Auth / Onboarding
  onboard(payload: OnboardPayload): Promise<OnboardResponse> {
    return apiClient.post<OnboardResponse>('/api/v1/auth/onboard', payload);
  },

  // Talent Portal
  getTalentProfile(): Promise<TalentProfile> {
    return apiClient.get<TalentProfile>('/api/v1/talent/profile');
  },

  updateTalentProfile(payload: UpdateTalentProfilePayload): Promise<TalentProfile> {
    return apiClient.put<TalentProfile>('/api/v1/talent/profile', payload);
  },

  getResumeUploadSignature(fileMeta: {
    fileName: string;
    contentType: 'application/pdf';
    sizeBytes: number;
  }): Promise<ResumeUploadSignatureResponse> {
    return apiClient.post<ResumeUploadSignatureResponse>(
      '/api/v1/resumes/upload-signature',
      fileMeta,
    );
  },

  getTalentPitches(): Promise<Pitch[]> {
    return apiClient.get<Pitch[]>('/api/v1/pitches', { query: { view: 'inbox' } });
  },

  respondToPitch(pitchId: string, payload: RespondPitchPayload): Promise<Pitch> {
    return apiClient.patch<Pitch>(
      `/api/v1/pitches/${encodeURIComponent(pitchId)}/respond`,
      payload,
    );
  },

  // Recruiter Portal
  discoverTalent(filters: DiscoveryTalentFilters): Promise<AnonymizedTalentCard[]> {
    return apiClient.get<AnonymizedTalentCard[]>('/api/v1/discovery/talent', {
      query: {
        query: filters.query,
        skills: filters.skills,
        experienceLevel: filters.experienceLevel,
        talentType: filters.talentType,
        opportunityType: filters.opportunityType,
        noticePeriod: filters.noticePeriod,
        availability: filters.availability,
        remotePreference: filters.remotePreference,
        minComp: filters.minComp,
        maxComp: filters.maxComp,
      },
    });
  },

  createPitch(payload: CreatePitchPayload): Promise<Pitch> {
    return apiClient.post<Pitch>('/api/v1/pitches', payload);
  },

  getRecruiterPitches(): Promise<Pitch[]> {
    return apiClient.get<Pitch[]>('/api/v1/pitches', { query: { view: 'pipeline' } });
  },

  getPitchResumeUrl(pitchId: string): Promise<ResumeUrlResponse> {
    return apiClient.get<ResumeUrlResponse>(
      `/api/v1/pitches/${encodeURIComponent(pitchId)}/resume-url`,
    );
  },

  updatePitchStage(pitchId: string, payload: UpdatePitchStagePayload): Promise<Pitch> {
    return apiClient.patch<Pitch>(
      `/api/v1/pitches/${encodeURIComponent(pitchId)}/stage`,
      payload,
    );
  },

  createPitchNote(pitchId: string, payload: CreatePitchNotePayload): Promise<Pitch> {
    return apiClient.post<Pitch>(
      `/api/v1/pitches/${encodeURIComponent(pitchId)}/notes`,
      payload,
    );
  },

  // Company Admin Portal
  getMyCompany(): Promise<Company> {
    return apiClient.get<Company>('/api/v1/companies/me');
  },

  updateMyCompany(payload: UpdateCompanyProfilePayload): Promise<Company> {
    return apiClient.patch<Company>('/api/v1/companies/me', payload);
  },

  getCompanyRecruiters(): Promise<RecruiterMember[]> {
    return apiClient.get<RecruiterMember[]>('/api/v1/companies/me/recruiters');
  },

  inviteRecruiter(payload: { email: string; fullName?: string }): Promise<RecruiterMember> {
    return apiClient.post<RecruiterMember>('/api/v1/companies/me/recruiters', payload);
  },

  // Platform Admin Portal
  listCompaniesForAdmin(status?: string): Promise<Company[]> {
    return apiClient.get<Company[]>('/api/v1/admin/companies', {
      query: status ? { status } : undefined,
    });
  },

  verifyCompany(companyId: string, payload: VerifyCompanyPayload): Promise<Company> {
    return apiClient.patch<Company>(
      `/api/v1/admin/companies/${encodeURIComponent(companyId)}/verify`,
      payload,
    );
  },

  // Consent-Gated Conversations (write path MUST go through REST API)
  sendMessage(pitchId: string, payload: SendMessagePayload): Promise<ChatMessage> {
    return apiClient.post<ChatMessage>(
      `/api/v1/conversations/${encodeURIComponent(pitchId)}/messages`,
      payload,
    );
  },

  // Notifications
  getNotifications(): Promise<NotificationsResponse> {
    return apiClient.get<NotificationsResponse>('/api/v1/notifications');
  },

  markNotificationRead(notificationId: string): Promise<{ id: string; read: boolean }> {
    return apiClient.patch<{ id: string; read: boolean }>(
      `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
      {},
    );
  },

  markAllNotificationsRead(): Promise<{ updated: number }> {
    return apiClient.patch<{ updated: number }>('/api/v1/notifications/read-all', {});
  },
};
