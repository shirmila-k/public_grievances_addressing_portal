import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DashboardLayout, MainLayout } from '@/components/layout';
import { HomePage } from '@/pages/HomePage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { NotificationsPage } from '@/pages/dashboard/NotificationsPage';
import { MyComplaintsPage } from '@/pages/complaints/MyComplaintsPage';
import { ReportIssuePage } from '@/pages/complaints/ReportIssuePage';
import { TrackComplaintPage } from '@/pages/complaints/TrackComplaintPage';
import { ROUTES } from '@/utils';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public shell routes */}
        <Route element={<MainLayout />}>
          <Route path={ROUTES.home} element={<HomePage />} />
          <Route path={ROUTES.privacy} element={<PrivacyPage />} />
          <Route path={ROUTES.login} element={<LoginPage />} />
          <Route path={ROUTES.register} element={<RegisterPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Citizen workspace shell routes */}
        <Route element={<DashboardLayout />}>
          <Route path={ROUTES.dashboard} element={<DashboardPage />} />
          <Route path={ROUTES.complaints} element={<MyComplaintsPage />} />
          <Route path={ROUTES.reportIssue} element={<ReportIssuePage />} />
          <Route path={ROUTES.trackComplaint} element={<TrackComplaintPage />} />
          <Route path={ROUTES.notifications} element={<NotificationsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
