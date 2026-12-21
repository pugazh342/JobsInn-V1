import { useState } from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { jobsInnApi } from '@/api';
import { useAuth } from '@/auth';

export function AccountDangerZone() {
  const { role, signOut } = useAuth();
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const isCompanyAdmin = role === 'company_admin';

  const handleDelete = async () => {
    setError(null);
    if (confirmText !== 'DELETE') {
      setError('Type DELETE in all caps to confirm.');
      return;
    }
    setBusy(true);
    try {
      await jobsInnApi.deleteMyAccount();
      setDone(true);
      try {
        await signOut();
      } catch {
        // local sign-out best effort
      }
      navigate('/login', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Account deletion failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-slate-900">Danger Zone: Delete My Account</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Permanently deletes your JobsIn account and associated data (profile, private resume PDF, notifications, OTP/consent-linked account records). This action cannot be undone.
          </p>
          {isCompanyAdmin && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <strong>Company admin warning:</strong> If you are the sole company admin, deleting your account may leave your company without an admin. Transfer/admin setup should be handled before deletion.
            </p>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Type DELETE to confirm</label>
              <input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={busy || confirmText !== 'DELETE'}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {done ? 'Deleted' : 'Delete My Account'}
            </button>
          </div>

          {error && <p className="mt-3 text-xs text-rose-700">{error}</p>}
        </div>
      </div>
    </section>
  );
}
