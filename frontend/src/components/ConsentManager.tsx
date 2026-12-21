import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Cookie, Settings2, Shield, X } from 'lucide-react';
import { jobsInnApi } from '@/api';
import { useAuth } from '@/auth';

type ConsentChoice = {
  version: 'v1';
  updatedAt: string;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
};

type ConsentContextValue = {
  consent: ConsentChoice | null;
  openPreferences: () => void;
  acceptAll: () => void;
  rejectNonEssential: () => void;
};

const STORAGE_KEY = 'jobsinn_consent_v1';

const defaultConsent = (): ConsentChoice => ({
  version: 'v1',
  updatedAt: new Date().toISOString(),
  functional: false,
  analytics: false,
  marketing: false,
});

function readConsent(): ConsentChoice | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentChoice>;
    if (parsed.version !== 'v1') return null;
    return {
      version: 'v1',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      functional: parsed.functional === true,
      analytics: parsed.analytics === true,
      marketing: parsed.marketing === true,
    };
  } catch {
    return null;
  }
}

function writeConsent(value: ConsentChoice) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

const ConsentContext = createContext<ConsentContextValue | undefined>(undefined);

export function useConsent() {
  const ctx = useContext(ConsentContext);
  if (!ctx) throw new Error('useConsent must be used within ConsentProvider');
  return ctx;
}

export function ConsentProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [consent, setConsent] = useState<ConsentChoice | null>(() => readConsent());
  const [bannerOpen, setBannerOpen] = useState(() => readConsent() === null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<ConsentChoice>(() => readConsent() ?? defaultConsent());
  const [saving, setSaving] = useState(false);

  const persist = useCallback(async (next: ConsentChoice, source: 'banner' | 'settings' | 'api') => {
    setSaving(true);
    writeConsent(next);
    setConsent(next);
    setDraft(next);
    setBannerOpen(false);
    setModalOpen(false);
    try {
      if (user) {
        await jobsInnApi.saveConsent({
          version: 'v1',
          functional: next.functional,
          analytics: next.analytics,
          marketing: next.marketing,
          source,
        });
      }
    } catch {
      // Local consent is saved; backend sync can be retried on next change.
    } finally {
      setSaving(false);
    }
  }, [user]);

  const acceptAll = useCallback(() => {
    void persist({ version: 'v1', updatedAt: new Date().toISOString(), functional: true, analytics: true, marketing: true }, 'banner');
  }, [persist]);

  const rejectNonEssential = useCallback(() => {
    void persist({ version: 'v1', updatedAt: new Date().toISOString(), functional: false, analytics: false, marketing: false }, 'banner');
  }, [persist]);

  const openPreferences = useCallback(() => {
    setDraft(readConsent() ?? defaultConsent());
    setModalOpen(true);
    setBannerOpen(false);
  }, []);

  const saveCustom = useCallback(() => {
    void persist({ ...draft, version: 'v1', updatedAt: new Date().toISOString() }, 'settings');
  }, [draft, persist]);

  // Analytics placeholder: do not load any external analytics unless analytics === true.
  useEffect(() => {
    if (consent?.analytics === true) {
      // Reserved for future analytics loader (e.g. GA/Pl plausible) after consent.
      // Intentionally no external script loaded in this build.
      (window as any).__jobsinnAnalyticsConsent = true;
    } else {
      (window as any).__jobsinnAnalyticsConsent = false;
    }
  }, [consent?.analytics]);

  const value = useMemo<ConsentContextValue>(() => ({ consent, openPreferences, acceptAll, rejectNonEssential }), [consent, openPreferences, acceptAll, rejectNonEssential]);

  return (
    <ConsentContext.Provider value={value}>
      {children}

      {bannerOpen && !modalOpen && (
        <div className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4">
          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                <Cookie className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">Cookie & consent preferences</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  We use strictly necessary cookies for sign-in, security, and consent. Functional, analytics, and marketing options stay off until you choose. You can change or withdraw consent anytime.
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <button type="button" onClick={rejectNonEssential} disabled={saving} className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60">
                Reject Non-Essential
              </button>
              <button type="button" onClick={openPreferences} disabled={saving} className="inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60">
                Customize Preferences
              </button>
              <button type="button" onClick={acceptAll} disabled={saving} className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                Accept All
              </button>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/40 p-3 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Cookie preferences">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Cookie Preferences</h2>
                <p className="mt-1 text-xs text-slate-600">Choose what you allow. Strictly necessary cookies stay on for security and core functionality.</p>
              </div>
              <button type="button" onClick={() => { setModalOpen(false); if (!consent) setBannerOpen(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <CategoryRow title="Strictly Necessary" description="Authentication session, security (including Turnstile), and your consent record. Required for JobsIn to work." locked />
              <ToggleRow
                title="Functional"
                description="Remembers helpful UI preferences (like filters/notification preferences). Off by default."
                checked={draft.functional}
                onChange={(v) => setDraft((d) => ({ ...d, functional: v }))}
              />
              <ToggleRow
                title="Analytics"
                description="Helps us understand usage. No analytics scripts load until you opt in."
                checked={draft.analytics}
                onChange={(v) => setDraft((d) => ({ ...d, analytics: v }))}
              />
              <ToggleRow
                title="Marketing"
                description="Reserved for marketing/remarketing. Zero marketing trackers are loaded by default."
                checked={draft.marketing}
                onChange={(v) => setDraft((d) => ({ ...d, marketing: v }))}
              />
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={rejectNonEssential} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Reject Non-Essential</button>
              <button type="button" onClick={saveCustom} disabled={saving} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">Save Preferences</button>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">You can withdraw consent anytime using “Cookie Settings”.</p>
          </div>
        </div>
      )}
    </ConsentContext.Provider>
  );
}

function CategoryRow({ title, description, locked }: { title: string; description: string; locked?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">{locked ? 'Always On' : ''}</span>
      </div>
    </div>
  );
}

function ToggleRow({ title, description, checked, onChange }: { title: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onChange(!checked)}
          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${checked ? 'bg-indigo-600' : 'bg-slate-300'}`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>
      <p className="mt-2 text-[11px] font-medium text-slate-500">{checked ? 'Enabled' : 'Off (default)'}</p>
    </div>
  );
}

export function CookieSettingsButton({ className = '' }: { className?: string }) {
  const { openPreferences } = useConsent();
  return (
    <button type="button" onClick={openPreferences} className={className}>
      <span className="inline-flex items-center gap-1.5"><Settings2 className="h-3.5 w-3.5" /> Cookie Settings</span>
    </button>
  );
}
