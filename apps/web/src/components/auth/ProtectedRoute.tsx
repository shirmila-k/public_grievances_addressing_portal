import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loading } from '@/components/common';
import { useAuth } from '@/hooks';
import { ROUTES } from '@/utils';

/**
 * Protects private citizen routes.
 * Redirects unauthenticated visitors to `/login` while preserving their target path.
 */
export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <Loading fullScreen size="lg" label="Checking your session..." />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={ROUTES.login}
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return <Outlet />;
}
