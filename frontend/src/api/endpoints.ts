/**
 * Typed REST endpoint wrappers for JobsInn `/api/v1/*`.
 * All mutations go through these endpoints — zero direct Firestore writes anywhere.
 */

import { apiClient, API_BASE_URL } from './client';
import { auth } from '@/auth/firebase';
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

  sendOtp(payload: { turnstileToken?: string }): Promise<{ message: string; expiresAt?: string; retryAfterSeconds?: number }> {
    return apiClient.post('/api/v1/auth/send-otp', payload);
  },

  verifyOtp(payload: { code: string }): Promise<{ message: string; emailVerified: boolean }> {
    return apiClient.post('/api/v1/auth/verify-otp', payload);
  },

  // Talent Portal
  getTalentProfile(): Promise<TalentProfile> {
    return apiClient.get<TalentProfile>('/api/v1/talent/profile');
  },

  updateTalentProfile(payload: UpdateTalentProfilePayload): Promise<TalentProfile> {
    return apiClient.put<TalentProfile>('/api/v1/talent/profile', payload);
  },

  uploadResume(file: File): Promise<{ message: string; fileName: string; resumeUpdatedAt?: string }> {
    const form = new FormData();
    form.append('file', file);
    return apiClient.post<{ message: string; fileName: string; resumeUpdatedAt?: string }>(
      '/api/v1/resumes/upload',
      form,
    );
  },

  async getResumeDownloadBlob(pitchId: string): Promise<Blob> {
    const currentUser = auth?.currentUser;
    if (!currentUser) throw new Error('Authentication required. Please sign in again.');
    const token = await currentUser.getIdToken();
    const res = await fetch(`${API_BASE_URL}/api/v1/pitches/${encodeURIComponent(pitchId)}/resume-download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      let message = `Request failed with status ${res.status}`;
      try {
        const data = await res.json();
        if (data?.error) message = data.error;
      } catch {
        // ignore
      }
      throw new Error(message);
    }
    return await res.blob();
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

  registerPushSubscription(token: string): Promise<{ ok: boolean }> {
    return apiClient.post<{ ok: boolean }>('/api/v1/notifications/push-subscription', { token, platform: 'web' });
  },

  removePushSubscription(token: string): Promise<{ ok: boolean; deleted: boolean }> {
    return apiClient.delete<{ ok: boolean; deleted: boolean }>('/api/v1/notifications/push-subscription', { token });
  },

  // Privacy / consent / account erasure
  saveConsent(payload: { version: 'v1'; functional: boolean; analytics: boolean; marketing: boolean; source?: 'banner' | 'settings' | 'api' }): Promise<{ message: string; updatedAt: string }> {
    return apiClient.post('/api/v1/privacy/consent', payload);
  },

  deleteMyAccount(): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>('/api/v1/privacy/account', { confirm: 'DELETE' });
  },
};
