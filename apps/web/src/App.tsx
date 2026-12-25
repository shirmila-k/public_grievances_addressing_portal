import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { GuestOnlyRoute, ProtectedRoute } from '@/components/auth';
import { DashboardLayout, MainLayout } from '@/components/layout';
import { AuthProvider, NotificationProvider } from '@/contexts';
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
import { ComplaintDetailsPage } from '@/pages/complaints/ComplaintDetailsPage';
import { ReportIssuePage } from '@/pages/complaints/ReportIssuePage';
import { TrackComplaintPage } from '@/pages/complaints/TrackComplaintPage';
import { ROUTES } from '@/utils';

export function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <BrowserRouter>
        <Routes>
          {/* Public shell routes */}
          <Route element={<MainLayout />}>
            <Route path={ROUTES.home} element={<HomePage />} />
            <Route path={ROUTES.privacy} element={<PrivacyPage />} />
            <Route
              path={ROUTES.publicTrack}
              element={<TrackComplaintPage publicView />}
            />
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
              <Route
                path={`${ROUTES.complaints}/:publicReference`}
                element={<ComplaintDetailsPage />}
              />
              <Route path={ROUTES.notifications} element={<NotificationsPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;
