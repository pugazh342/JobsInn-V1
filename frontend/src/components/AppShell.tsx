import { type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '@/auth';
import { formatRelativeRole } from '@/lib/format';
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

  const visibleLinks = NAV_ITEMS.filter((item) => role && item.roles.includes(role));

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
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

          <div className="flex items-center gap-3">
            {user && (
              <>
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
                  Sign out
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

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
