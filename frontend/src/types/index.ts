/**
 * Domain types shared across auth, API client, and portals.
 * Strictly mirrors JobsInn RBAC claims and REST API v1 contracts.
 */

export type UserRole =
  | 'talent'
  | 'recruiter'
  | 'company_admin'
  | 'platform_admin';

export const USER_ROLES: readonly UserRole[] = [
  'talent',
  'recruiter',
  'company_admin',
  'platform_admin',
] as const;

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export type ExperienceLevel = 'student' | 'experienced';
export type AvailabilityStatus = 'active' | 'open' | 'paused';
export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type PitchStatus = 'pending' | 'accepted' | 'declined';
export type PitchResponseAction = 'accepted' | 'declined';

export interface TalentProfile {
  uid: string;
  // Private identity layer (revealed only after pitch acceptance)
  fullName: string;
  email: string;
  phone?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  resumeFileName?: string;
  resumeUpdatedAt?: string;
  hasResume?: boolean;

  // Anonymized discovery layer (visible in discovery search)
  headline: string;
  experienceLevel: ExperienceLevel;
  talentType?: ExperienceLevel;
  skills: string[];
  yearsOfExperience?: number;
  university?: string;
  college?: string;
  graduationYear?: number;
  cgpa?: number;
  projectLinks?: string[];
  opportunityType?: 'internship' | 'full_time' | 'both';
  noticePeriod?: 'immediate' | '15d' | '30d' | '60d' | '90d';
  buyoutNegotiable?: boolean;
  preferredLocations: string[];
  remotePreference: 'remote' | 'hybrid' | 'onsite';
  availability: AvailabilityStatus;
  expectedCompMin?: number;
  expectedCompMax?: number;
  currency: string;
  bio?: string;

  // Privacy control: company domains excluded from discovering this talent
  blockedDomains: string[];
  updatedAt?: string;
}

export interface UpdateTalentProfilePayload {
  fullName: string;
  phone?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  headline: string;
  experienceLevel: ExperienceLevel;
  talentType?: ExperienceLevel;
  skills: string[];
  yearsOfExperience?: number;
  university?: string;
  college?: string;
  graduationYear?: number;
  cgpa?: number;
  projectLinks?: string[];
  opportunityType?: 'internship' | 'full_time' | 'both';
  noticePeriod?: 'immediate' | '15d' | '30d' | '60d' | '90d';
  buyoutNegotiable?: boolean;
  preferredLocations: string[];
  remotePreference: 'remote' | 'hybrid' | 'onsite';
  availability: AvailabilityStatus;
  expectedCompMin?: number;
  expectedCompMax?: number;
  currency: string;
  bio?: string;
  blockedDomains: string[];
}

export interface ResumeUploadSignatureResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  publicId: string;
  uploadUrl: string;
  resourceType?: 'raw' | 'auto' | 'image';
}

export interface AnonymizedTalentCard {
  id: string;
  alias: string;
  headline: string;
  experienceLevel: ExperienceLevel;
  talentType?: ExperienceLevel;
  skills: string[];
  yearsOfExperience?: number;
  university?: string;
  college?: string;
  graduationYear?: number;
  cgpa?: number;
  projectLinks?: string[];
  opportunityType?: 'internship' | 'full_time' | 'both';
  noticePeriod?: 'immediate' | '15d' | '30d' | '60d' | '90d';
  buyoutNegotiable?: boolean;
  preferredLocations: string[];
  remotePreference: 'remote' | 'hybrid' | 'onsite';
  availability: AvailabilityStatus;
  expectedCompMin?: number;
  expectedCompMax?: number;
  currency: string;
  bio?: string;
  hasResume: boolean;
}

export interface DiscoveryTalentFilters {
  query?: string;
  skills?: string;
  experienceLevel?: ExperienceLevel | '';
  talentType?: ExperienceLevel | '';
  opportunityType?: 'internship' | 'full_time' | 'both' | '';
  noticePeriod?: 'immediate' | '15d' | '30d' | '60d' | '90d' | '';
  availability?: AvailabilityStatus | '';
  remotePreference?: 'remote' | 'hybrid' | 'onsite' | '';
  minComp?: number;
  maxComp?: number;
}

export interface CompensationRange {
  min: number;
  max: number;
  currency: string;
  period: 'annual' | 'monthly';
}

export type PipelineStage = 'shortlisted' | 'interviewing' | 'offer' | 'rejected' | 'hired';

export interface InternalPitchNote {
  id: string;
  note: string;
  rating?: number;
  authorUid: string;
  companyId: string;
  createdAt: string;
}

export interface Pitch {
  id: string;
  talentId: string;
  talentAlias: string;
  talentName?: string; // populated only when status === 'accepted'
  talentEmail?: string; // populated only when status === 'accepted'
  recruiterId: string;
  recruiterName: string;
  companyId: string;
  companyName: string;
  companyDomain?: string;
  companyVerified?: boolean;
  roleTitle: string;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  compensation: CompensationRange;
  pitchMessage: string;
  status: PitchStatus;
  pipelineStage?: PipelineStage;
  stageUpdatedAt?: string;
  stageUpdatedBy?: string;
  hrRating?: number;
  internalNotes?: InternalPitchNote[];
  responseNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePitchPayload {
  talentId: string;
  roleTitle: string;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  compensation: CompensationRange;
  pitchMessage: string;
}

export interface RespondPitchPayload {
  decision: PitchResponseAction;
  note?: string;
}

export interface UpdatePitchStagePayload {
  pipelineStage: PipelineStage;
}

export interface CreatePitchNotePayload {
  rating?: number;
  note: string;
}

export interface ResumeUrlResponse {
  url: string;
  expiresAt: string;
  fileName?: string;
}

export interface Company {
  id: string;
  name: string;
  domain: string;
  industry?: string;
  size?: string;
  website?: string;
  location?: string;
  logoUrl?: string;
  verificationStatus: VerificationStatus;
  verificationNote?: string;
  dailyPitchLimit: number;
  recruiterCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateCompanyProfilePayload {
  name: string;
  domain: string;
  website?: string;
  size: '1-10' | '11-50' | '51-200' | '201-500' | '500+';
  location?: string;
}

export interface RecruiterMember {
  uid: string;
  email: string;
  fullName?: string;
  role: 'recruiter' | 'company_admin';
  status: 'active' | 'invited' | 'suspended';
  pitchesSentCount?: number;
  createdAt: string;
}

export interface VerifyCompanyPayload {
  status: Extract<VerificationStatus, 'verified' | 'rejected'>;
  note?: string;
}

export interface ChatMessage {
  id: string;
  pitchId: string;
  senderUid: string;
  senderRole: UserRole;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface SendMessagePayload {
  body: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: 'pitch_received' | 'pitch_accepted' | 'pitch_declined' | 'pipeline_stage_updated' | string;
  title: string;
  message: string;
  pitchId?: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: AppNotification[];
  unreadCount: number;
}

export interface OnboardPayload {
  role: 'talent' | 'company_admin';
  companyName?: string;
  domain?: string;
  industry?: string;
  size?: string;
  website?: string;
}

export interface OnboardResponse {
  message: string;
  user: {
    uid: string;
    role: 'talent' | 'company_admin';
    email?: string;
  };
}
