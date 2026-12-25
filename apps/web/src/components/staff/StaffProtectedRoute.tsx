import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useStaffAuth } from '@/contexts/StaffAuthContext';
import { STAFF_ROUTES, type StaffRole } from '@/types/staff';
import { StaffLoadingBlock, StaffPermissionDenied } from './StaffUiStates';

export function StaffProtectedRoute({
  allowedRoles,
  requireGlobalAdmin = false,
}: {
  allowedRoles?: StaffRole[];
  requireGlobalAdmin?: boolean;
}) {
  const { identity, isLoading, hasRole, isGlobalAdmin } = useStaffAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] p-6">
        <div className="mx-auto max-w-4xl">
          <StaffLoadingBlock label="Verifying staff session and department permissions…" />
        </div>
      </div>
    );
  }

  if (!identity) {
    return (
      <Navigate
        to={STAFF_ROUTES.login}
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  if (requireGlobalAdmin && !isGlobalAdmin) {
    return (
      <StaffPermissionDenied message="Platform administrator permission is required to access this page." />
    );
  }

  if (allowedRoles && !hasRole(...allowedRoles)) {
    return (
      <StaffPermissionDenied message="Your assigned staff role does not permit access to this workspace section." />
    );
  }

  return <Outlet />;
}
