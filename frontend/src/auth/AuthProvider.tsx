/**
 * AuthProvider — manages Firebase Auth state, ID token refresh, and role claims.
 * Roles (`talent`, `recruiter`, `company_admin`, `platform_admin`) are read
 * exclusively from `getIdTokenResult().claims` (never from localStorage or client state).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from './firebase';
import { isUserRole, type UserRole } from '@/types';

const TOKEN_REFRESH_INTERVAL_MS = 45 * 60 * 1000; // Refresh proactively every 45 min

export interface AuthContextValue {
  user: User | null;
  role: UserRole | null;
  companyId: string | null;
  claims: Record<string, unknown> | null;
  loading: boolean;
  isConfigured: boolean;
  error: string | null;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  refreshClaims: () => Promise<UserRole | null>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function extractRoleFromClaims(claims: Record<string, unknown>): UserRole | null {
  return isUserRole(claims.role) ? claims.role : null;
}

function extractCompanyIdFromClaims(claims: Record<string, unknown>): string | null {
  return typeof claims.companyId === 'string' && claims.companyId.length > 0
    ? claims.companyId
    : null;
}

export function getDefaultRouteForRole(role: UserRole | null): string {
  switch (role) {
    case 'talent':
      return '/talent';
    case 'recruiter':
      return '/recruiter';
    case 'company_admin':
      return '/company';
    case 'platform_admin':
      return '/admin';
    default:
      return '/onboarding';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [claims, setClaims] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const userRef = useRef<User | null>(null);

  const syncUserClaims = useCallback(async (firebaseUser: User | null, forceRefresh = false) => {
    userRef.current = firebaseUser;

    if (!firebaseUser) {
      setUser(null);
      setRole(null);
      setCompanyId(null);
      setClaims(null);
      return null;
    }

    const tokenResult = await firebaseUser.getIdTokenResult(forceRefresh);
    const resolvedClaims = tokenResult.claims as Record<string, unknown>;
    const resolvedRole = extractRoleFromClaims(resolvedClaims);
    const resolvedCompanyId = extractCompanyIdFromClaims(resolvedClaims);

    setUser(firebaseUser);
    setClaims(resolvedClaims);
    setRole(resolvedRole);
    setCompanyId(resolvedCompanyId);

    return resolvedRole;
  }, []);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      try {
        await syncUserClaims(firebaseUser, false);
        setError(null);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to verify authentication session.';
        setError(message);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, [syncUserClaims]);

  // Periodically refresh Firebase ID token while signed in so role/claim revocations propagate
  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (userRef.current) {
        void syncUserClaims(userRef.current, true).catch(() => {
          // Next API request or auth event will surface expired session errors.
        });
      }
    }, TOKEN_REFRESH_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [user, syncUserClaims]);

  const getIdToken = useCallback(async (forceRefresh = false): Promise<string | null> => {
    const activeUser = auth?.currentUser ?? userRef.current;
    if (!activeUser) return null;
    return activeUser.getIdToken(forceRefresh);
  }, []);

  const refreshClaims = useCallback(async (): Promise<UserRole | null> => {
    const activeUser = auth?.currentUser ?? userRef.current;
    if (!activeUser) return null;
    return syncUserClaims(activeUser, true);
  }, [syncUserClaims]);

  const requireAuth = () => {
    if (!auth) {
      throw new Error(
        'Firebase Auth is not configured. Add VITE_FIREBASE_* variables to frontend/.env.',
      );
    }
    return auth;
  };

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const credential = await signInWithEmailAndPassword(requireAuth(), email, password);
      await syncUserClaims(credential.user, true);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in.';
      setError(message);
      throw err;
    }
  }, [syncUserClaims]);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const credential = await createUserWithEmailAndPassword(requireAuth(), email, password);
      await syncUserClaims(credential.user, false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create account.';
      setError(message);
      throw err;
    }
  }, [syncUserClaims]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(requireAuth(), provider);
      await syncUserClaims(credential.user, true);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(message);
      throw err;
    }
  }, [syncUserClaims]);

  const signOut = useCallback(async () => {
    setError(null);
    if (!auth) return;
    await firebaseSignOut(auth);
    await syncUserClaims(null, false);
  }, [syncUserClaims]);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role,
      companyId,
      claims,
      loading,
      isConfigured: isFirebaseConfigured,
      error,
      getIdToken,
      refreshClaims,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      clearError,
    }),
    [
      user,
      role,
      companyId,
      claims,
      loading,
      error,
      getIdToken,
      refreshClaims,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      clearError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
