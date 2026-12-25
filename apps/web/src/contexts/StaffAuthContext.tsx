import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService } from '@/services/auth.service';
import { staffService } from '@/services/staff.service';
import type { StaffIdentity, StaffRole } from '@/types/staff';

interface StaffAuthContextValue {
  identity: StaffIdentity | null;
  isLoading: boolean;
  isDenied: boolean;
  errorMessage: string | null;
  hasRole: (...roles: StaffRole[]) => boolean;
  canAccessCases: boolean;
  canModerate: boolean;
  isGlobalAdmin: boolean;
  refreshStaff: () => Promise<StaffIdentity | null>;
  signInStaff: (email: string, password: string, rememberMe: boolean) => Promise<StaffIdentity>;
  signOutStaff: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | undefined>(undefined);

export function StaffAuthProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<StaffIdentity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDenied, setIsDenied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadStaff = useCallback(async (): Promise<StaffIdentity | null> => {
    setErrorMessage(null);
    setIsDenied(false);
    try {
      const me = await staffService.getMe();
      setIdentity(me);
      return me;
    } catch (err: unknown) {
      setIdentity(null);
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403) {
        setIsDenied(true);
        setErrorMessage('This account does not have an active staff role.');
      }
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadStaff().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadStaff]);

  const signInStaff = useCallback(
    async (email: string, password: string, rememberMe: boolean) => {
      await authService.login({ email, password, rememberMe });
      try {
        const me = await staffService.getMe();
        setIdentity(me);
        setIsDenied(false);
        setErrorMessage(null);
        return me;
      } catch (err) {
        setIdentity(null);
        setIsDenied(true);
        throw err;
      }
    },
    [],
  );

  const signOutStaff = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setIdentity(null);
      setIsDenied(false);
      setErrorMessage(null);
    }
  }, []);

  const hasRole = useCallback(
    (...roles: StaffRole[]) =>
      Boolean(identity && roles.some((r) => identity.staff.roles.includes(r))),
    [identity],
  );

  const value = useMemo<StaffAuthContextValue>(
    () => ({
      identity,
      isLoading,
      isDenied,
      errorMessage,
      hasRole,
      canAccessCases: Boolean(
        identity &&
          (identity.staff.roles.includes('REVIEWER') ||
            identity.staff.roles.includes('ADMIN')),
      ),
      canModerate: Boolean(
        identity &&
          (identity.staff.roles.includes('MODERATOR') ||
            identity.staff.roles.includes('ADMIN')),
      ),
      isGlobalAdmin: Boolean(identity?.staff.hasGlobalAdminAccess),
      refreshStaff: loadStaff,
      signInStaff,
      signOutStaff,
    }),
    [identity, isLoading, isDenied, errorMessage, hasRole, loadStaff, signInStaff, signOutStaff],
  );

  return <StaffAuthContext.Provider value={value}>{children}</StaffAuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStaffAuth(): StaffAuthContextValue {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error('useStaffAuth must be used inside StaffAuthProvider');
  }
  return ctx;
}
