/**
 * Talent Portal:
 * 1. Dual-layer profile editor (`PUT /api/v1/talent/profile` with student/experienced toggle & blockedDomains)
 * 2. Authenticated PDF resume uploader (`POST /api/v1/resumes/upload-signature`)
 * 3. Pitch Inbox (`PATCH /api/v1/pitches/:id/respond`) + consent-gated realtime chat
 */

import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  FileText,
  GraduationCap,
  Inbox,
  Loader2,
  MessageSquare,
  Plus,
  Shield,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import {
  useRespondToPitchMutation,
  useResumeUploadMutation,
  useTalentPitchesQuery,
  useTalentProfileQuery,
  useUpdateTalentProfileMutation,
} from '@/api';
import { ConsentChatPanel } from '@/components/ConsentChatPanel';
import { AccountDangerZone } from '@/components/AccountDangerZone';
import { PitchStatusBadge } from '@/components/StatusBadge';
import { formatCompensation, formatDateTime } from '@/lib/format';
import type { AvailabilityStatus, ExperienceLevel, Pitch } from '@/types';

type Tab = 'profile' | 'inbox';

export function TalentPortalPage() {
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  const [selectedChatPitch, setSelectedChatPitch] = useState<Pitch | null>(null);

  const profileQuery = useTalentProfileQuery();
  const updateProfileMutation = useUpdateTalentProfileMutation();
  const resumeUploadMutation = useResumeUploadMutation();
  const pitchesQuery = useTalentPitchesQuery();
  const respondMutation = useRespondToPitchMutation();

  // Form state hydrated from backend profile
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [headline, setHeadline] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('experienced');
  const [university, setUniversity] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [yearsOfExperience, setYearsOfExperience] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [projectLinks, setProjectLinks] = useState<string[]>(['', '', '']);
  const [opportunityType, setOpportunityType] = useState<'internship' | 'full_time' | 'both'>('both');
  const [noticePeriod, setNoticePeriod] = useState<'immediate' | '15d' | '30d' | '60d' | '90d'>('30d');
  const [buyoutNegotiable, setBuyoutNegotiable] = useState(false);
  const [skillsText, setSkillsText] = useState('');
  const [locationsText, setLocationsText] = useState('');
  const [remotePreference, setRemotePreference] = useState<'remote' | 'hybrid' | 'onsite'>(
    'remote',
  );
  const [availability, setAvailability] = useState<AvailabilityStatus>('open');
  const [expectedCompMin, setExpectedCompMin] = useState('');
  const [expectedCompMax, setExpectedCompMax] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [bio, setBio] = useState('');
  const [blockedDomains, setBlockedDomains] = useState<string[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const p = profileQuery.data as any;
    if (!p) return;
    setFullName(p.fullName ?? '');
    setPhone(p.phone ?? '');
    setLinkedinUrl(p.linkedinUrl ?? '');
    setGithubUrl(p.githubUrl ?? '');
    setHeadline(p.headline ?? '');
    const level = (p.talentType ?? p.experienceLevel ?? 'experienced') as ExperienceLevel;
    setExperienceLevel(level === 'student' ? 'student' : 'experienced');
    setUniversity(p.university ?? p.college ?? '');
    setGraduationYear(p.graduationYear ? String(p.graduationYear) : '');
    setYearsOfExperience(p.yearsOfExperience !== undefined ? String(p.yearsOfExperience) : '');
    setCgpa(p.cgpa !== undefined && p.cgpa !== null ? String(p.cgpa) : '');
    const links = Array.isArray(p.projectLinks) ? p.projectLinks.filter((x: unknown) => typeof x === 'string') : [];
    setProjectLinks([links[0] ?? '', links[1] ?? '', links[2] ?? '']);
    if (p.opportunityType === 'internship' || p.opportunityType === 'full_time' || p.opportunityType === 'both') {
      setOpportunityType(p.opportunityType);
    }
    if (['immediate', '15d', '30d', '60d', '90d'].includes(p.noticePeriod)) {
      setNoticePeriod(p.noticePeriod);
    }
    setBuyoutNegotiable(Boolean(p.buyoutNegotiable));
    setSkillsText((p.skills ?? []).join(', '));
    setLocationsText((p.preferredLocations ?? []).join(', '));
    setRemotePreference(p.remotePreference ?? 'remote');
    setAvailability(p.availability ?? 'open');
    setExpectedCompMin(p.expectedCompMin !== undefined ? String(p.expectedCompMin) : '');
    setExpectedCompMax(p.expectedCompMax !== undefined ? String(p.expectedCompMax) : '');
    setCurrency(p.currency ?? 'USD');
    setBio(p.bio ?? '');
    setBlockedDomains(p.blockedDomains ?? []);
  }, [profileQuery.data]);

  const handleAddBlockedDomain = () => {
    const normalized = newDomain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!normalized || blockedDomains.includes(normalized)) return;
    setBlockedDomains((prev) => [...prev, normalized]);
    setNewDomain('');
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaveSuccess(false);
    const cleanedProjectLinks = projectLinks.map((l) => l.trim()).filter(Boolean).slice(0, 3);
    await updateProfileMutation.mutateAsync({
      fullName: fullName.trim(),
      phone: phone.trim() || undefined,
      linkedinUrl: linkedinUrl.trim() || undefined,
      githubUrl: githubUrl.trim() || undefined,
      headline: headline.trim(),
      experienceLevel,
      talentType: experienceLevel,
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      yearsOfExperience:
        experienceLevel === 'experienced' && yearsOfExperience
          ? Number(yearsOfExperience)
          : undefined,
      university: experienceLevel === 'student' ? university.trim() || undefined : undefined,
      college: experienceLevel === 'student' ? university.trim() || undefined : undefined,
      graduationYear:
        experienceLevel === 'student' && graduationYear ? Number(graduationYear) : undefined,
      cgpa: experienceLevel === 'student' && cgpa ? Number(cgpa) : undefined,
      projectLinks: experienceLevel === 'student' ? cleanedProjectLinks : [],
      opportunityType: experienceLevel === 'student' ? opportunityType : undefined,
      noticePeriod: experienceLevel === 'experienced' ? noticePeriod : undefined,
      buyoutNegotiable: experienceLevel === 'experienced' ? buyoutNegotiable : undefined,
      preferredLocations: locationsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      remotePreference,
      availability,
      expectedCompMin: expectedCompMin ? Number(expectedCompMin) : undefined,
      expectedCompMax: expectedCompMax ? Number(expectedCompMax) : undefined,
      currency,
      bio: bio.trim() || undefined,
      blockedDomains,
    } as any);
    setSaveSuccess(true);
  };

  const handleResumeChange = async (file: File | undefined) => {
    if (!file) return;
    await resumeUploadMutation.mutateAsync(file);
  };

  const pitches = pitchesQuery.data ?? [];
  const pendingCount = pitches.filter((p) => p.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Talent Portal</h1>
          <p className="mt-1 text-sm text-slate-600">
            Control your anonymized discovery layer, upload a private PDF resume, and respond to
            structured pitches.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={clsx(
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition',
              activeTab === 'profile'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            <UserCheck className="h-4 w-4" />
            Profile & Privacy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inbox')}
            className={clsx(
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition',
              activeTab === 'inbox'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            <Inbox className="h-4 w-4" />
            Pitch Inbox
            {pendingCount > 0 && (
              <span
                className={clsx(
                  'rounded-full px-2 py-0.5 text-[11px] font-bold',
                  activeTab === 'inbox'
                    ? 'bg-white/20 text-white'
                    : 'bg-amber-100 text-amber-800',
                )}
              >
                {pendingCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'profile' ? (
        <>
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleSaveProfile} className="space-y-6 lg:col-span-2">
            {profileQuery.isError && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Could not load existing profile from API yet. You can still fill out and save
                  your profile below.
                </span>
              </div>
            )}

            {/* Anonymized Discovery Layer */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <EyeOff className="h-5 w-5 text-indigo-600" />
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Anonymized Discovery Layer
                    </h2>
                    <p className="text-xs text-slate-500">
                      Visible to verified recruiters — never includes your name, email, or links.
                    </p>
                  </div>
                </div>

                {/* Student / Experienced Toggle */}
                <div
                  className="inline-flex rounded-xl bg-slate-100 p-1"
                  role="group"
                  aria-label="Experience level"
                >
                  <button
                    type="button"
                    onClick={() => setExperienceLevel('student')}
                    className={clsx(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                      experienceLevel === 'student'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600',
                    )}
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setExperienceLevel('experienced')}
                    className={clsx(
                      'rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                      experienceLevel === 'experienced'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600',
                    )}
                  >
                    Experienced
                  </button>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Headline</label>
                  <input
                    type="text"
                    required
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Full-stack TypeScript engineer building distributed systems"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {experienceLevel === 'student' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        College / University
                      </label>
                      <input
                        type="text"
                        value={university}
                        onChange={(e) => setUniversity(e.target.value)}
                        placeholder="State University"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Graduation year
                      </label>
                      <input
                        type="number"
                        min={1990}
                        max={2040}
                        value={graduationYear}
                        onChange={(e) => setGraduationYear(e.target.value)}
                        placeholder="2027"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">CGPA</label>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step="0.01"
                        value={cgpa}
                        onChange={(e) => setCgpa(e.target.value)}
                        placeholder="8.2"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Opportunity type
                      </label>
                      <select
                        value={opportunityType}
                        onChange={(e) =>
                          setOpportunityType(e.target.value as 'internship' | 'full_time' | 'both')
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      >
                        <option value="internship">Internship</option>
                        <option value="full_time">Full-time</option>
                        <option value="both">Both</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        Project links (up to 3)
                      </label>
                      <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
                        {projectLinks.map((link, index) => (
                          <input
                            key={index}
                            type="url"
                            value={link}
                            onChange={(e) => {
                              const next = [...projectLinks];
                              next[index] = e.target.value;
                              setProjectLinks(next);
                            }}
                            placeholder={`https://project-${index + 1}.com`}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Add GitHub, demo, or portfolio project URLs (optional).
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Years of experience
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={yearsOfExperience}
                        onChange={(e) => setYearsOfExperience(e.target.value)}
                        placeholder="4"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Notice period
                      </label>
                      <select
                        value={noticePeriod}
                        onChange={(e) =>
                          setNoticePeriod(e.target.value as 'immediate' | '15d' | '30d' | '60d' | '90d')
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      >
                        <option value="immediate">Immediate</option>
                        <option value="15d">15 days</option>
                        <option value="30d">30 days</option>
                        <option value="60d">60 days</option>
                        <option value="90d">90 days</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={buyoutNegotiable}
                          onChange={(e) => setBuyoutNegotiable(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        Buyout negotiable
                      </label>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Shown to recruiters as a hiring-availability signal (no PII).
                      </p>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Availability
                  </label>
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="active">Actively looking</option>
                    <option value="open">Open to great pitches</option>
                    <option value="paused">Paused (hidden)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="React, TypeScript, Node.js, PostgreSQL"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Preferred locations
                  </label>
                  <input
                    type="text"
                    value={locationsText}
                    onChange={(e) => setLocationsText(e.target.value)}
                    placeholder="Bengaluru, Remote, London"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Work mode</label>
                  <select
                    value={remotePreference}
                    onChange={(e) =>
                      setRemotePreference(e.target.value as 'remote' | 'hybrid' | 'onsite')
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {experienceLevel === 'student'
                      ? 'Expected stipend min'
                      : 'Expected salary min'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={expectedCompMin}
                    onChange={(e) => setExpectedCompMin(e.target.value)}
                    placeholder="80000"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">Max</label>
                    <input
                      type="number"
                      min={0}
                      value={expectedCompMax}
                      onChange={(e) => setExpectedCompMax(e.target.value)}
                      placeholder="120000"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Currency</label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="USD">USD</option>
                      <option value="INR">INR</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Anonymous summary
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Highlight shipped projects and outcomes without naming your current employer."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            </section>

            {/* Private Identity Layer */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
                <Shield className="h-5 w-5 text-emerald-600" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Private Identity Layer
                  </h2>
                  <p className="text-xs text-slate-500">
                    Unlocked ONLY after you explicitly accept a pitch from a recruiter.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Full name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ada Lovelace"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 010 2020"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/your-handle"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">GitHub URL</label>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/your-handle"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            </section>

            {/* Blocked Domains */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Blocked Employer Domains</h2>
              <p className="mt-1 text-xs text-slate-500">
                Recruiters from these domains cannot see your anonymized card or send pitches.
              </p>

              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddBlockedDomain();
                    }
                  }}
                  placeholder="current-employer.com"
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="button"
                  onClick={handleAddBlockedDomain}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  Block
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {blockedDomains.length === 0 ? (
                  <p className="text-xs text-slate-400">No domains blocked yet.</p>
                ) : (
                  blockedDomains.map((domain) => (
                    <span
                      key={domain}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                    >
                      {domain}
                      <button
                        type="button"
                        onClick={() =>
                          setBlockedDomains((prev) => prev.filter((item) => item !== domain))
                        }
                        aria-label={`Unblock ${domain}`}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </section>

            {updateProfileMutation.isError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {updateProfileMutation.error instanceof Error
                  ? updateProfileMutation.error.message
                  : 'Failed to update profile.'}
              </div>
            )}

            {saveSuccess && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Profile saved via JobsInn REST API.
              </div>
            )}

            <button
              type="submit"
              disabled={updateProfileMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:bg-slate-300"
            >
              {updateProfileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save dual-layer profile
            </button>
          </form>

          {/* Resume Uploader Sidebar */}
          <aside className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2.5">
                <FileText className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">Authenticated PDF Resume</h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Uploaded securely through the JobsIn backend (<code className="font-mono">/api/v1/resumes/upload</code>) after server-side PDF checks. Shared only
                as an expiring link after you accept a pitch.
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-amber-800">
                Export a clean PDF (no embedded scripts/forms). Canva/LaTeX exports are fine if saved as standard PDF.
              </p>

              <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
                <Upload className="h-6 w-6 text-indigo-600" />
                <span className="mt-2 text-sm font-semibold text-slate-900">
                  {resumeUploadMutation.isPending ? 'Uploading…' : 'Choose PDF (max 5 MB)'}
                </span>
                <span className="mt-1 text-xs text-slate-500">.pdf only • magic-byte &amp; active-content checked</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={resumeUploadMutation.isPending}
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    void handleResumeChange(file);
                    e.target.value = '';
                  }}
                />
              </label>

              {resumeUploadMutation.isError && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {resumeUploadMutation.error instanceof Error
                    ? resumeUploadMutation.error.message
                    : 'Upload failed. Please export a clean PDF and try again.'}
                </div>
              )}

              {resumeUploadMutation.isSuccess && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Uploaded {resumeUploadMutation.data.fileName}</span>
                </div>
              )}

              {profileQuery.data?.resumeFileName && (
                <p className="mt-4 text-xs text-slate-600">
                  Current file:{' '}
                  <span className="font-semibold text-slate-900">
                    {profileQuery.data.resumeFileName}
                  </span>
                </p>
              )}
            </div>
          </aside>
        </div>

        <AccountDangerZone />
        </>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className={clsx('space-y-4', selectedChatPitch ? 'lg:col-span-7' : 'lg:col-span-12')}>
            {pitchesQuery.isLoading ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading pitch inbox…
              </div>
            ) : pitchesQuery.isError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
                {pitchesQuery.error instanceof Error
                  ? pitchesQuery.error.message
                  : 'Unable to load pitches.'}
              </div>
            ) : pitches.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
                <Inbox className="mx-auto h-8 w-8 text-slate-400" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">No pitches yet</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Verified recruiters will send structured offers with transparent pay here.
                </p>
              </div>
            ) : (
              pitches.map((pitch) => (
                <article
                  key={pitch.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {pitch.roleTitle}
                      </h3>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {pitch.companyName} · {pitch.location} · {pitch.workMode}
                      </p>
                    </div>
                    <PitchStatusBadge status={pitch.status} />
                  </div>

                  <div className="mt-3 inline-flex rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    {formatCompensation(pitch.compensation)}
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                    {pitch.pitchMessage}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="text-xs text-slate-500">
                      From {pitch.recruiterName} · {formatDateTime(pitch.createdAt)}
                    </span>

                    <div className="flex items-center gap-2">
                      {pitch.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={respondMutation.isPending}
                            onClick={() =>
                              respondMutation.mutate({
                                pitchId: pitch.id,
                                payload: { decision: 'declined' },
                              })
                            }
                            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            disabled={respondMutation.isPending}
                            onClick={() =>
                              respondMutation.mutate({
                                pitchId: pitch.id,
                                payload: { decision: 'accepted' },
                              })
                            }
                            className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            Accept & reveal identity
                          </button>
                        </>
                      )}

                      {pitch.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => setSelectedChatPitch(pitch)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Open chat
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>

          {selectedChatPitch && (
            <div className="lg:col-span-5">
              <div className="sticky top-24">
                <ConsentChatPanel
                  pitch={selectedChatPitch}
                  onClose={() => setSelectedChatPitch(null)}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
