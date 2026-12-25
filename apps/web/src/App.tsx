import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { GuestOnlyRoute, ProtectedRoute } from '@/components/auth';
import { DashboardLayout, MainLayout } from '@/components/layout';
import { StaffLayout } from '@/components/staff/StaffLayout';
import { StaffProtectedRoute } from '@/components/staff/StaffProtectedRoute';
import { AuthProvider } from '@/contexts';
import { StaffAuthProvider } from '@/contexts/StaffAuthContext';
import { HomePage } from '@/pages/HomePage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { NotificationsPage } from '@/pages/dashboard/NotificationsPage';
import { MyComplaintsPage } from '@/pages/complaints/MyComplaintsPage';
import { ReportIssuePage } from '@/pages/complaints/ReportIssuePage';
import { TrackComplaintPage } from '@/pages/complaints/TrackComplaintPage';
import { CaseDetailPage } from '@/pages/staff/CaseDetailPage';
import { CaseQueuePage } from '@/pages/staff/CaseQueuePage';
import { StaffDashboardPage } from '@/pages/staff/StaffDashboardPage';
import { StaffLoginPage } from '@/pages/staff/StaffLoginPage';
import { StaffSectionPlaceholderPage } from '@/pages/staff/StaffSectionPlaceholderPage';
import { STAFF_ROUTES } from '@/types/staff';
import { ROUTES } from '@/utils';

function StaffRoot() {
  return (
    <StaffAuthProvider>
      <Outlet />
    </StaffAuthProvider>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public shell routes */}
          <Route element={<MainLayout />}>
            <Route path={ROUTES.home} element={<HomePage />} />
            <Route path={ROUTES.privacy} element={<PrivacyPage />} />
            <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />

            {/* Guest-only routes (redirect signed-in citizens to dashboard) */}
            <Route element={<GuestOnlyRoute />}>
              <Route path={ROUTES.login} element={<LoginPage />} />
              <Route path={ROUTES.register} element={<RegisterPage />} />
              <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Protected citizen workspace routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path={ROUTES.dashboard} element={<DashboardPage />} />
              <Route path={ROUTES.complaints} element={<MyComplaintsPage />} />
              <Route path={ROUTES.reportIssue} element={<ReportIssuePage />} />
              <Route path={ROUTES.trackComplaint} element={<TrackComplaintPage />} />
              <Route path={ROUTES.notifications} element={<NotificationsPage />} />
            </Route>
          </Route>

          {/* Separate staff operations & governance area (Developer B) */}
          <Route element={<StaffRoot />}>
            <Route path={STAFF_ROUTES.login} element={<StaffLoginPage />} />
            <Route element={<StaffProtectedRoute />}>
              <Route element={<StaffLayout />}>
                <Route
                  path="/staff"
                  element={<Navigate to={STAFF_ROUTES.dashboard} replace />}
                />
                <Route path={STAFF_ROUTES.dashboard} element={<StaffDashboardPage />} />

                <Route element={<StaffProtectedRoute allowedRoles={['REVIEWER', 'ADMIN']} />}>
                  <Route path={STAFF_ROUTES.cases} element={<CaseQueuePage />} />
                  <Route path="/staff/cases/:id" element={<CaseDetailPage />} />
                </Route>

                <Route element={<StaffProtectedRoute allowedRoles={['MODERATOR', 'ADMIN']} />}>
                  <Route
                    path={STAFF_ROUTES.moderation}
                    element={
                      <StaffSectionPlaceholderPage
                        title="Moderation Queue"
                        description="Review flagged reports and pending evidence submissions."
                      />
                    }
                  />
                </Route>

                <Route element={<StaffProtectedRoute requireGlobalAdmin />}>
                  <Route
                    path={STAFF_ROUTES.departments}
                    element={
                      <StaffSectionPlaceholderPage
                        title="Departments & Categories"
                        description="Manage active departments, civic categories, and staff role assignments."
                      />
                    }
                  />
                  <Route
                    path={STAFF_ROUTES.routingRules}
                    element={
                      <StaffSectionPlaceholderPage
                        title="Routing Rules"
                        description="Configure category-to-department routing suggestions."
                      />
                    }
                  />
                  <Route
                    path={STAFF_ROUTES.audit}
                    element={
                      <StaffSectionPlaceholderPage
                        title="Audit Logs"
                        description="Inspect append-only records for privileged and workflow actions."
                      />
                    }
                  />
                  <Route
                    path={STAFF_ROUTES.analytics}
                    element={
                      <StaffSectionPlaceholderPage
                        title="Operational Analytics"
                        description="View aggregate volume, aging, and resolution metrics without reporter PII."
                      />
                    }
                  />
                </Route>
              </Route>
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
