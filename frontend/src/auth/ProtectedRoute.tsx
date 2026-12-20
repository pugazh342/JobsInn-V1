/**
 * ProtectedRoute — enforces authentication and role-based access using
 * Firebase Auth custom claims (`getIdTokenResult().claims.role`).
 */

import { type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth, getDefaultRouteForRole } from './AuthProvider';
import type { UserRole } from '@/types';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: readonly UserRole[];
  requireRoleClaim?: boolean;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  requireRoleClaim = true,
}: ProtectedRouteProps) {
  const { user, role, loading, isConfigured } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <span>Verifying session & role claims…</span>
        </div>
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h2 className="text-base font-semibold">Firebase configuration required</h2>
              <p className="mt-1 text-sm text-amber-800">
                Add your public <code className="font-mono">VITE_FIREBASE_*</code> and{' '}
                <code className="font-mono">VITE_API_BASE_URL</code> values to{' '}
                <code className="font-mono">frontend/.env</code> (see{' '}
                <code className="font-mono">frontend/.env.example</code>) to enable sign-in and
                protected portals.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireRoleClaim && !role) {
    if (location.pathname !== '/onboarding') {
      return <Navigate to="/onboarding" replace />;
    }
    return <>{children}</>;
  }

  if (allowedRoles && allowedRoles.length > 0 && (!role || !allowedRoles.includes(role))) {
    const fallback = getDefaultRouteForRole(role);
    if (location.pathname !== fallback) {
      return <Navigate to={fallback} replace />;
    }
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <h2 className="text-base font-semibold">Access denied</h2>
          <p className="mt-1 text-sm text-rose-700">
            Your Firebase role claim does not have permission to access this portal.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
