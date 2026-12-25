import { Navigate, Outlet } from 'react-router-dom';
import { Loading } from '@/components/common';
import { useAuth } from '@/hooks';
import { ROUTES } from '@/utils';

/**
 * Redirects already-authenticated citizens away from Login / Register to the dashboard.
 */
export function GuestOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <Loading fullScreen size="lg" label="Checking your session..." />;
  }

  if (isAuthenticated) {
    return <Navigate to={ROUTES.dashboard} replace />;
  }

  return <Outlet />;
}
