import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, ProtectedRoute } from '@/auth';
import { AppShell } from '@/components/AppShell';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage, PrivacyPage, SecurityPage, TermsPage } from '@/pages/BasicPages';
import { LoginPage } from '@/pages/LoginPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { TalentPortalPage } from '@/pages/TalentPortalPage';
import { RecruiterPortalPage } from '@/pages/RecruiterPortalPage';
import { CompanyAdminPage } from '@/pages/CompanyAdminPage';
import { PlatformAdminPage } from '@/pages/PlatformAdminPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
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
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;