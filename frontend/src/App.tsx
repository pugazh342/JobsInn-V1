import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, ProtectedRoute } from '@/auth';
import { AppShell } from '@/components/AppShell';
import { ConsentProvider } from '@/components/ConsentManager';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';

const TalentPortalPage = lazy(() =>
  import('@/pages/TalentPortalPage').then((m) => ({ default: m.TalentPortalPage })),
);
const RecruiterPortalPage = lazy(() =>
  import('@/pages/RecruiterPortalPage').then((m) => ({ default: m.RecruiterPortalPage })),
);
const CompanyAdminPage = lazy(() =>
  import('@/pages/CompanyAdminPage').then((m) => ({ default: m.CompanyAdminPage })),
);
const PlatformAdminPage = lazy(() =>
  import('@/pages/PlatformAdminPage').then((m) => ({ default: m.PlatformAdminPage })),
);
const OnboardingPage = lazy(() =>
  import('@/pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
);
const PrivacyPage = lazy(() =>
  import('@/pages/BasicPages').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('@/pages/BasicPages').then((m) => ({ default: m.TermsPage })),
);
const SecurityPage = lazy(() =>
  import('@/pages/BasicPages').then((m) => ({ default: m.SecurityPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/BasicPages').then((m) => ({ default: m.NotFoundPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center px-4 py-16">
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 shadow-sm">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
        Loading...
      </div>
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ConsentProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteLoader />}>
            <Routes>
              {/* Public Pre-Auth Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/security" element={<SecurityPage />} />

              {/* Protected Role Portals */}
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute requireRoleClaim={false}>
                    <AppShell>
                      <OnboardingPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/talent"
                element={
                  <ProtectedRoute allowedRoles={['talent']}>
                    <AppShell>
                      <TalentPortalPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/recruiter"
                element={
                  <ProtectedRoute allowedRoles={['recruiter', 'company_admin']}>
                    <AppShell>
                      <RecruiterPortalPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/company"
                element={
                  <ProtectedRoute allowedRoles={['company_admin']}>
                    <AppShell>
                      <CompanyAdminPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['platform_admin']}>
                    <AppShell>
                      <PlatformAdminPage />
                    </AppShell>
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        </ConsentProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
