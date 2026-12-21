/**
 * Recruiter Portal:
 * 1. Anonymized discovery search (`GET /api/v1/discovery/talent`)
 * 2. Structured Pitch Composer (`POST /api/v1/pitches`, mandatory salary/stipend range)
 * 3. Pipeline tracker (`GET /api/v1/pitches?view=pipeline`)
 * 4. Expiring resume viewer (`GET /api/v1/pitches/:id/resume-url`)
 * 5. Consent-gated chat (unlocked only when pitch.status === "accepted")
 */

import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquare,
  Search,
  Send,
  Star,
  Users,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import {
  useCreatePitchMutation,
  useCreatePitchNoteMutation,
  useDiscoveryTalentQuery,
  usePitchResumeUrlMutation,
  useRecruiterPitchesQuery,
  useUpdatePitchStageMutation,
} from '@/api';
import { ConsentChatPanel } from '@/components/ConsentChatPanel';
import { AccountDangerZone } from '@/components/AccountDangerZone';
import { PitchStatusBadge } from '@/components/StatusBadge';
import {
  formatCompensation,
  formatDateTime,
  formatOptionalCompRange,
} from '@/lib/format';
import type {
  AnonymizedTalentCard,
  AvailabilityStatus,
  DiscoveryTalentFilters,
  ExperienceLevel,
  PipelineStage,
  Pitch,
  ResumeUrlResponse,
} from '@/types';

type Tab = 'discovery' | 'pipeline' | 'shortlist';

export function RecruiterPortalPage() {
  const [activeTab, setActiveTab] = useState<Tab>('discovery');

  // Discovery search filters
  const [searchText, setSearchText] = useState('');
  const [skillsFilter, setSkillsFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState<ExperienceLevel | ''>('');
  const [noticePeriodFilter, setNoticePeriodFilter] = useState<'immediate' | '15d' | '30d' | '60d' | '90d' | ''>('');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityStatus | ''>('');
  const [remoteFilter, setRemoteFilter] = useState<'remote' | 'hybrid' | 'onsite' | ''>('');
  const [appliedFilters, setAppliedFilters] = useState<DiscoveryTalentFilters>({});

  // Pitch composer state
  const [selectedTalent, setSelectedTalent] = useState<AnonymizedTalentCard | null>(null);
  const [roleTitle, setRoleTitle] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [compMin, setCompMin] = useState('');
  const [compMax, setCompMax] = useState('');
  const [compCurrency, setCompCurrency] = useState('USD');
  const [compPeriod, setCompPeriod] = useState<'annual' | 'monthly'>('annual');
  const [pitchMessage, setPitchMessage] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [pitchSuccess, setPitchSuccess] = useState<string | null>(null);

  // Pipeline chat & expiring resume modal state
  const [selectedChatPitch, setSelectedChatPitch] = useState<Pitch | null>(null);
  const [activeResume, setActiveResume] = useState<{
    pitch: Pitch;
    data: ResumeUrlResponse;
  } | null>(null);

  // Shortlist / HR scorecard state
  const [stageFilter, setStageFilter] = useState<'all' | 'accepted' | PipelineStage>('all');
  const [scorecardPitchId, setScorecardPitchId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [ratingDraft, setRatingDraft] = useState<number>(0);
  const [stageError, setStageError] = useState<string | null>(null);

  const discoveryQuery = useDiscoveryTalentQuery(appliedFilters, activeTab === 'discovery');
  const pipelineQuery = useRecruiterPitchesQuery();
  const createPitchMutation = useCreatePitchMutation();
  const resumeUrlMutation = usePitchResumeUrlMutation();
  const updateStageMutation = useUpdatePitchStageMutation();
  const createNoteMutation = useCreatePitchNoteMutation();

  const handleApplyFilters = (e: FormEvent) => {
    e.preventDefault();
    setAppliedFilters({
      query: searchText.trim() || undefined,
      skills: skillsFilter.trim() || undefined,
      experienceLevel: levelFilter,
      talentType: levelFilter,
      noticePeriod: noticePeriodFilter,
      availability: availabilityFilter,
      remotePreference: remoteFilter,
    });
  };

  const openPitchComposer = (card: AnonymizedTalentCard) => {
    setSelectedTalent(card);
    setCompPeriod(card.experienceLevel === 'student' ? 'monthly' : 'annual');
    setCompCurrency(card.currency || 'USD');
    setCompMin(card.expectedCompMin !== undefined ? String(card.expectedCompMin) : '');
    setCompMax(card.expectedCompMax !== undefined ? String(card.expectedCompMax) : '');
    setComposerError(null);
    setPitchSuccess(null);
  };

  const handleSendPitch = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTalent) return;
    setComposerError(null);

    const minNum = Number(compMin);
    const maxNum = Number(compMax);

    if (!compMin || !compMax || Number.isNaN(minNum) || Number.isNaN(maxNum)) {
      setComposerError('A valid salary/stipend minimum and maximum range is mandatory.');
      return;
    }
    if (minNum <= 0 || maxNum <= 0) {
      setComposerError('Compensation values must be greater than zero.');
      return;
    }
    if (maxNum < minNum) {
      setComposerError('Maximum compensation must be greater than or equal to minimum.');
      return;
    }

    await createPitchMutation.mutateAsync({
      talentId: selectedTalent.id,
      roleTitle: roleTitle.trim(),
      location: location.trim(),
      workMode,
      compensation: {
        min: minNum,
        max: maxNum,
        currency: compCurrency,
        period: compPeriod,
      },
      pitchMessage: pitchMessage.trim(),
    });

    setPitchSuccess(`Structured pitch sent to ${selectedTalent.alias}.`);
    setSelectedTalent(null);
    setRoleTitle('');
    setLocation('');
    setPitchMessage('');
    setCompMin('');
    setCompMax('');
    setActiveTab('pipeline');
  };

  const handleViewResume = async (pitch: Pitch) => {
    const data = await resumeUrlMutation.mutateAsync(pitch.id);
    setActiveResume((prev) => {
      if (prev?.data.url?.startsWith('blob:')) URL.revokeObjectURL(prev.data.url);
      return { pitch, data };
    });
  };

  const handleStageChange = async (pitchId: string, pipelineStage: PipelineStage) => {
    setStageError(null);
    try {
      await updateStageMutation.mutateAsync({ pitchId, payload: { pipelineStage } });
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Failed to update stage.');
    }
  };

  const openScorecard = (pitch: Pitch) => {
    setScorecardPitchId((current) => (current === pitch.id ? null : pitch.id));
    setNoteDraft('');
    setRatingDraft(pitch.hrRating ?? 0);
    setStageError(null);
  };

  const handleSaveNote = async (pitch: Pitch) => {
    const note = noteDraft.trim();
    if (!note) return;
    setStageError(null);
    try {
      await createNoteMutation.mutateAsync({
        pitchId: pitch.id,
        payload: {
          note,
          ...(ratingDraft >= 1 ? { rating: ratingDraft } : {}),
        },
      });
      setNoteDraft('');
      setRatingDraft(ratingDraft);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Failed to save note.');
    }
  };

  const candidates = discoveryQuery.data ?? [];
  const pipeline = pipelineQuery.data ?? [];
  const stats = {
    total: pipeline.length,
    pending: pipeline.filter((p) => p.status === 'pending').length,
    accepted: pipeline.filter((p) => p.status === 'accepted').length,
    declined: pipeline.filter((p) => p.status === 'declined').length,
  };
  const acceptedPitches = pipeline.filter((p) => p.status === 'accepted');
  const shortlistBuckets: Array<{ key: 'all' | 'accepted' | PipelineStage; label: string }> = [
    { key: 'all', label: 'All Accepted' },
    { key: 'accepted', label: 'Accepted' },
    { key: 'shortlisted', label: 'Shortlisted' },
    { key: 'interviewing', label: 'Interviewing' },
    { key: 'offer', label: 'Offer' },
    { key: 'hired', label: 'Hired' },
    { key: 'rejected', label: 'Rejected' },
  ];
  const filteredAcceptedPitches = acceptedPitches.filter((p) => {
    if (stageFilter === 'all') return true;
    if (stageFilter === 'accepted') return !p.pipelineStage;
    return p.pipelineStage === stageFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recruiter Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search anonymized talent, send structured pitches with mandatory pay bands, and track
            responses.
          </p>
        </div>

        <div className="inline-flex w-full flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('discovery')}
            className={clsx(
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition',
              activeTab === 'discovery'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            <Search className="h-4 w-4" />
            Discovery
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pipeline')}
            className={clsx(
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition',
              activeTab === 'pipeline'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            <Users className="h-4 w-4" />
            Pipeline ({pipeline.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shortlist')}
            className={clsx(
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition',
              activeTab === 'shortlist'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            <CheckCircle2 className="h-4 w-4" />
            Shortlist
          </button>
        </div>
      </div>

      {pitchSuccess && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{pitchSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setPitchSuccess(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === 'discovery' ? (
        <div className="space-y-6">
          <form
            onSubmit={handleApplyFilters}
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8"
          >
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-600">Keyword</label>
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search headline or summary…"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Skills</label>
              <input
                type="text"
                value={skillsFilter}
                onChange={(e) => setSkillsFilter(e.target.value)}
                placeholder="React, Go"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Talent Track</label>
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as ExperienceLevel | '')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All</option>
                <option value="student">Student</option>
                <option value="experienced">Experienced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Notice Period</label>
              <select
                value={noticePeriodFilter}
                onChange={(e) =>
                  setNoticePeriodFilter(e.target.value as 'immediate' | '15d' | '30d' | '60d' | '90d' | '')
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Any</option>
                <option value="immediate">Immediate</option>
                <option value="15d">15 days</option>
                <option value="30d">30 days</option>
                <option value="60d">60 days</option>
                <option value="90d">90 days</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Work mode</label>
              <select
                value={remoteFilter}
                onChange={(e) =>
                  setRemoteFilter(e.target.value as 'remote' | 'hybrid' | 'onsite' | '')
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Any mode</option>
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-site</option>
              </select>
            </div>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
              <select
                value={availabilityFilter}
                onChange={(e) =>
                  setAvailabilityFilter(e.target.value as AvailabilityStatus | '')
                }
                aria-label="Availability filter"
                className="hidden"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Search className="h-4 w-4" />
                Search
              </button>
            </div>
          </form>

          {discoveryQuery.isLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Searching anonymized talent…
            </div>
          ) : discoveryQuery.isError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
              {discoveryQuery.error instanceof Error
                ? discoveryQuery.error.message
                : 'Discovery search failed.'}
            </div>
          ) : candidates.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
              <Search className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                No matching anonymized profiles
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Adjust your filters or wait for new candidates matching your domain permissions.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {candidates.map((card) => (
                <article
                  key={card.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                        {card.experienceLevel}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">{card.alias}</h3>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-600">
                      {card.remotePreference}
                    </span>
                  </div>

                  <p className="mt-2 text-sm font-medium text-slate-800">{card.headline}</p>
                  {card.bio && (
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-500">
                      {card.bio}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {card.skills.slice(0, 6).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>

                  {(card.opportunityType || card.noticePeriod) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {card.opportunityType && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                          {card.opportunityType === 'full_time' ? 'Full-time' : card.opportunityType === 'internship' ? 'Internship' : 'Internship / Full-time'}
                        </span>
                      )}
                      {card.noticePeriod && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          Notice: {card.noticePeriod}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-auto space-y-3 border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>Expected</span>
                      <span className="font-semibold text-slate-900">
                        {formatOptionalCompRange(
                          card.expectedCompMin,
                          card.expectedCompMax,
                          card.currency,
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPitchComposer(card)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Compose structured pitch
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'pipeline' ? (
        <div className="space-y-6">
          {/* Pipeline summary strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Total sent', value: stats.total, tone: 'text-slate-900' },
              { label: 'Pending', value: stats.pending, tone: 'text-amber-700' },
              { label: 'Accepted', value: stats.accepted, tone: 'text-emerald-700' },
              { label: 'Declined', value: stats.declined, tone: 'text-slate-500' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm"
              >
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                <p className={clsx('mt-1 text-2xl font-bold', item.tone)}>{item.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div
              className={clsx('space-y-4', selectedChatPitch ? 'lg:col-span-7' : 'lg:col-span-12')}
            >
              {pipelineQuery.isLoading ? (
                <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading pipeline…
                </div>
              ) : pipelineQuery.isError ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
                  {pipelineQuery.error instanceof Error
                    ? pipelineQuery.error.message
                    : 'Failed to load pipeline.'}
                </div>
              ) : pipeline.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
                  <Users className="mx-auto h-8 w-8 text-slate-400" />
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">
                    No pitches in pipeline
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Use Discovery to find anonymized candidates and send your first pitch.
                  </p>
                </div>
              ) : (
                pipeline.map((pitch) => (
                  <article
                    key={pitch.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {pitch.roleTitle}
                        </h3>
                        <p className="mt-0.5 text-sm text-slate-600">
                          {pitch.status === 'accepted' && pitch.talentName
                            ? `${pitch.talentName} (${pitch.talentEmail ?? 'revealed'})`
                            : pitch.talentAlias}
                        </p>
                      </div>
                      <PitchStatusBadge status={pitch.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-800">
                        {formatCompensation(pitch.compensation)}
                      </span>
                      <span>
                        {pitch.location} · {pitch.workMode}
                      </span>
                      <span>Sent {formatDateTime(pitch.createdAt)}</span>
                    </div>

                    {pitch.status === 'accepted' && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                        <button
                          type="button"
                          onClick={() => handleViewResume(pitch)}
                          disabled={resumeUrlMutation.isPending}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View expiring resume
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedChatPitch(pitch)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Open chat
                        </button>
                      </div>
                    )}
                  </article>
                ))
              )}

              {resumeUrlMutation.isError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  {resumeUrlMutation.error instanceof Error
                    ? resumeUrlMutation.error.message
                    : 'Unable to fetch expiring resume link.'}
                </div>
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
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Shortlist & Pipeline</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Manage accepted candidates only. Move them through stages, review signed resumes, and keep private HR notes.
                </p>
              </div>
              <div className="text-xs text-slate-500">
                Accepted candidates: <span className="font-semibold text-slate-900">{acceptedPitches.length}</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {shortlistBuckets.map((bucket) => {
                const count =
                  bucket.key === 'all'
                    ? acceptedPitches.length
                    : bucket.key === 'accepted'
                      ? acceptedPitches.filter((p) => !p.pipelineStage).length
                      : acceptedPitches.filter((p) => p.pipelineStage === bucket.key).length;
                return (
                  <button
                    key={bucket.key}
                    type="button"
                    onClick={() => setStageFilter(bucket.key)}
                    className={clsx(
                      'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                      stageFilter === bucket.key
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-700',
                    )}
                  >
                    {bucket.label}
                    <span className={clsx('rounded-full px-1.5 py-0.5 text-[10px]', stageFilter === bucket.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600')}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {stageError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {stageError}
            </div>
          )}

          {pipelineQuery.isLoading ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading accepted candidates.
            </div>
          ) : filteredAcceptedPitches.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">No candidates in this stage</h3>
              <p className="mt-1 text-xs text-slate-500">Accepted pitches will appear here for shortlisting and ATS tracking.</p>
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {filteredAcceptedPitches.map((pitch) => {
                const isScorecardOpen = scorecardPitchId === pitch.id;
                const notes = pitch.internalNotes ?? [];
                return (
                  <article key={pitch.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-base font-bold text-slate-900">
                            {pitch.talentName || pitch.talentAlias}
                          </h3>
                          <PitchStatusBadge status={pitch.status} />
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {pitch.pipelineStage ?? 'accepted'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-800 break-words">{pitch.roleTitle}</p>
                        <p className="mt-1 text-xs text-slate-500 break-words">
                          {pitch.talentEmail ? `${pitch.talentEmail} · ` : ''}{pitch.location} · {pitch.workMode} · {formatCompensation(pitch.compensation)}
                        </p>
                      </div>
                      <div className="w-full sm:w-52">
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pipeline stage</label>
                        <div className="relative mt-1">
                          <select
                            value={pitch.pipelineStage ?? ''}
                            onChange={(e) => {
                              const value = e.target.value as PipelineStage | '';
                              if (value) void handleStageChange(pitch.id, value);
                            }}
                            disabled={updateStageMutation.isPending}
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-sm focus:border-indigo-500 focus:outline-none"
                          >
                            <option value="" disabled>Move to...</option>
                            <option value="shortlisted">Shortlisted</option>
                            <option value="interviewing">Interviewing</option>
                            <option value="offer">Offer</option>
                            <option value="hired">Hired</option>
                            <option value="rejected">Rejected</option>
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-slate-400" />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleViewResume(pitch)}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {resumeUrlMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                        View Signed Resume (PDF)
                      </button>
                      <button
                        type="button"
                        onClick={() => openScorecard(pitch)}
                        className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Star className="h-3.5 w-3.5" />
                        {isScorecardOpen ? 'Hide Scorecard' : 'Scorecard & Notes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChatPitch(pitch);
                          setActiveTab('pipeline');
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Open Chat
                      </button>
                    </div>

                    {isScorecardOpen && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="text-xs font-semibold text-slate-900">Internal HR Scorecard (private)</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">Visible only to your company. Never shared with talent.</p>
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setRatingDraft(star)}
                                className="rounded p-0.5"
                                aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                              >
                                <Star className={clsx('h-5 w-5', ratingDraft >= star ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
                              </button>
                            ))}
                            <span className="ml-2 text-xs text-slate-500">{ratingDraft > 0 ? `${ratingDraft}/5` : 'No rating'}</span>
                          </div>
                        </div>

                        <textarea
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          rows={3}
                          placeholder="Add a private note (e.g. interview feedback, strengths, concerns)..."
                          className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSaveNote(pitch)}
                            disabled={createNoteMutation.isPending || !noteDraft.trim()}
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-300"
                          >
                            {createNoteMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            Save private note
                          </button>
                          {typeof pitch.hrRating === 'number' && (
                            <span className="text-xs text-slate-500">Latest saved rating: <span className="font-semibold text-slate-700">{pitch.hrRating}/5</span></span>
                          )}
                        </div>

                        {notes.length > 0 && (
                          <div className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Previous notes</p>
                            {notes.slice().reverse().map((n) => (
                              <div key={n.id || `${n.createdAt}-${n.note.slice(0, 10)}`} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[11px] text-slate-500">
                                    {n.createdAt ? formatDateTime(n.createdAt) : 'Saved'}
                                    {typeof n.rating === 'number' ? ` · Rating ${n.rating}/5` : ''}
                                  </p>
                                </div>
                                <p className="mt-1 text-xs text-slate-700 break-words">{n.note}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Structured Pitch Composer Modal */}
      {selectedTalent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pitch-composer-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 id="pitch-composer-title" className="text-lg font-bold text-slate-900">
                  Structured Pitch to {selectedTalent.alias}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Salary or stipend range is mandatory before sending.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTalent(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendPitch} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Role title</label>
                <input
                  type="text"
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Senior Frontend Engineer"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Location</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Remote (US/EU)"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Work mode</label>
                  <select
                    value={workMode}
                    onChange={(e) =>
                      setWorkMode(e.target.value as 'remote' | 'hybrid' | 'onsite')
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="onsite">On-site</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
                <p className="text-xs font-semibold text-indigo-900">
                  Mandatory salary / stipend range
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <input
                    type="number"
                    required
                    min={1}
                    value={compMin}
                    onChange={(e) => setCompMin(e.target.value)}
                    placeholder="Min"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={compMax}
                    onChange={(e) => setCompMax(e.target.value)}
                    placeholder="Max"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <select
                    value={compCurrency}
                    onChange={(e) => setCompCurrency(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                  <select
                    value={compPeriod}
                    onChange={(e) => setCompPeriod(e.target.value as 'annual' | 'monthly')}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="annual">/ year</option>
                    <option value="monthly">/ month</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pitch message
                </label>
                <textarea
                  required
                  rows={4}
                  value={pitchMessage}
                  onChange={(e) => setPitchMessage(e.target.value)}
                  placeholder="Share why this team, problem space, and compensation fit their background."
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {(composerError || createPitchMutation.isError) && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {composerError ??
                      (createPitchMutation.error instanceof Error
                        ? createPitchMutation.error.message
                        : 'Failed to send pitch.')}
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTalent(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createPitchMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-300"
                >
                  {createPitchMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Send pitch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="pt-2">
        <AccountDangerZone />
      </div>

      {/* Expiring Resume Viewer Modal */}
      {activeResume && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {activeResume.data.fileName ?? 'Candidate Resume'}
                </h2>
                <p className="text-xs text-amber-700">
                  Temporary signed link expires {formatDateTime(activeResume.data.expiresAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activeResume.data.url.startsWith('blob:') || activeResume.data.url.startsWith('https://') ? activeResume.data.url : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open in tab
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setActiveResume((prev) => {
                      if (prev?.data.url?.startsWith('blob:')) URL.revokeObjectURL(prev.data.url);
                      return null;
                    });
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe
              title="Expiring Resume Preview"
              src={activeResume.data.url}
              className="flex-1 bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
