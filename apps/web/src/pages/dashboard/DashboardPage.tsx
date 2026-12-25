import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/common';
import {
  ComplaintDetailsModal,
  EditProfileModal,
  NotificationsPreviewCard,
  ProfileCard,
  QuickActions,
  RecentComplaintsCard,
  StatsGrid,
  WelcomeBanner,
} from '@/components/dashboard';
import { useAuth, useDisclosure } from '@/hooks';
import { dashboardService, getApiErrorMessage } from '@/services';
import type { CitizenDashboardData, DashboardComplaintSummary } from '@/types';

export function DashboardPage() {
  const { user, refreshUser, updateProfile } = useAuth();
  const editProfileModal = useDisclosure(false);

  const [dashboard, setDashboard] = useState<CitizenDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedComplaint, setSelectedComplaint] =
    useState<DashboardComplaintSummary | null>(null);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [data] = await Promise.all([
        dashboardService.getDashboard(),
        refreshUser(),
      ]);
      setDashboard(data);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [refreshUser]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-7">
      {/* 1. Welcome section */}
      <WelcomeBanner
        citizenName={user.displayName}
        dataSource={dashboard?.meta.dataSource}
        dataNotice={dashboard?.meta.notice}
      />

      {profileFeedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-civic-200 bg-civic-50 px-4 py-3 text-sm text-civic-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
            <span>{profileFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setProfileFeedback(null)}
            className="cursor-pointer text-xs font-medium text-civic-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadDashboard()}
          >
            Retry
          </Button>
        </div>
      )}

      {/* 2. Statistics cards */}
      <StatsGrid stats={dashboard?.stats ?? null} isLoading={isLoading} />

      {/* 3. Quick actions */}
      <QuickActions />

      {/* 4. Recent complaints */}
      <RecentComplaintsCard
        complaints={dashboard?.recentComplaints ?? []}
        isLoading={isLoading}
        onViewDetails={setSelectedComplaint}
      />

      {/* 5 & 6. Notifications preview + Citizen profile */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <NotificationsPreviewCard
            notifications={dashboard?.notifications ?? []}
            isLoading={isLoading}
          />
        </div>
        <div className="lg:col-span-5">
          <ProfileCard user={user} onEditProfile={editProfileModal.open} />
        </div>
      </div>

      {/* Modals */}
      <ComplaintDetailsModal
        complaint={selectedComplaint}
        onClose={() => setSelectedComplaint(null)}
      />

      <EditProfileModal
        isOpen={editProfileModal.isOpen}
        onClose={editProfileModal.close}
        user={user}
        onSave={updateProfile}
        onSavedSuccess={() => setProfileFeedback('Your profile details have been updated.')}
      />
    </div>
  );
}
