import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Building2,
  CheckCheck,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '@/auth';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from '@/api';
import { EmailVerificationBanner } from '@/components/EmailVerificationBanner';
import { CookieSettingsButton } from '@/components/ConsentManager';
import { formatDateTime, formatRelativeRole } from '@/lib/format';
import type { UserRole } from '@/types';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Briefcase;
  roles: readonly UserRole[];
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/talent', label: 'Talent Portal', icon: UserCheck, roles: ['talent'] },
  {
    to: '/recruiter',
    label: 'Recruiter Studio',
    icon: Briefcase,
    roles: ['recruiter', 'company_admin'],
  },
  { to: '/company', label: 'Company Admin', icon: Building2, roles: ['company_admin'] },
  { to: '/admin', label: 'Platform Admin', icon: ShieldCheck, roles: ['platform_admin'] },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement | null>(null);

  const notificationsQuery = useNotifications(Boolean(user));
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const visibleLinks = NAV_ITEMS.filter((item) => role && item.roles.includes(role));
  const notifications = notificationsQuery.data?.notifications ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  useEffect(() => {
    if (!notificationsOpen) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!notificationsRef.current) return;
      if (!notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [notificationsOpen]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const handleNotificationClick = async (id: string, read: boolean) => {
    if (!read) {
      try {
        await markReadMutation.mutateAsync(id);
      } catch {
        // ignore; list will refresh on next poll
      }
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-4 sm:gap-8">
            <Link to="/" className="flex min-w-0 items-center gap-2.5 text-slate-900">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0 leading-tight">
                <span className="block text-base font-bold tracking-tight">JobsInn</span>
                <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                  Reverse-Pitch Hiring
                </span>
              </div>
            </Link>

            {visibleLinks.length > 0 && (
              <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
                {visibleLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        clsx(
                          'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                        )
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {user && (
              <>
                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen((v) => !v)}
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
                    aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                    aria-expanded={notificationsOpen}
                    aria-haspopup="menu"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 py-0.5 text-[10px] font-bold leading-none text-white">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  {notificationsOpen && (
                    <div className="absolute right-0 top-11 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white shadow-xl">
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">Notifications</p>
                          <p className="text-[11px] text-slate-500">{unreadCount} unread</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => markAllReadMutation.mutate()}
                          disabled={markAllReadMutation.isPending || unreadCount === 0}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:text-slate-400"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      </div>

                      <div className="max-h-96 overflow-y-auto p-2">
                        {notificationsQuery.isLoading ? (
                          <p className="px-2 py-6 text-center text-xs text-slate-500">Loading notifications...</p>
                        ) : notifications.length === 0 ? (
                          <p className="px-2 py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                        ) : (
                          <ul className="space-y-1">
                            {notifications.map((n) => (
                              <li key={n.id}>
                                <button
                                  type="button"
                                  onClick={() => void handleNotificationClick(n.id, n.read)}
                                  className={clsx(
                                    'w-full rounded-xl px-3 py-2 text-left transition hover:bg-slate-50',
                                    !n.read ? 'bg-indigo-50/60' : 'bg-white',
                                  )}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className={clsx('text-xs font-semibold', !n.read ? 'text-slate-900' : 'text-slate-700')}>
                                      {n.title}
                                    </p>
                                    {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
                                  </div>
                                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{n.message}</p>
                                  <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="hidden text-right sm:block">
                  <p className="text-xs font-semibold text-slate-900">{user.email}</p>
                  <p className="text-[11px] font-medium text-indigo-600">
                    {formatRelativeRole(role)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Mobile navigation parity */}
        {visibleLinks.length > 0 && (
          <nav
            className="flex max-w-full items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden"
            aria-label="Mobile navigation"
          >
            {visibleLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    clsx(
                      'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium',
                      isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600',
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <EmailVerificationBanner />
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} JobsIn by Vardhakah Technologies</p>
          <div className="flex items-center gap-4">
            <CookieSettingsButton className="text-slate-600 hover:text-indigo-700" />
            <Link to="/privacy" className="hover:text-indigo-700">Privacy</Link>
            <Link to="/terms" className="hover:text-indigo-700">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
