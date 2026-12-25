import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  LoginFormValues,
  RegisterFormValues,
  UpdateProfileFormValues,
} from '@/schemas';
import { authService, setSessionExpiredHandler } from '@/services';
import type { AuthUser } from '@/types';

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (values: LoginFormValues) => Promise<AuthUser>;
  register: (values: RegisterFormValues) => Promise<AuthUser>;
  updateProfile: (values: UpdateProfileFormValues) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    setSessionExpiredHandler((message) => {
      setUser(null);
      setSessionNotice(message);
    });

    return () => {
      setSessionExpiredHandler(null);
    };
  }, []);

  useEffect(() => {
    let active = true;
    authService
      .getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (values: LoginFormValues) => {
    const loggedInUser = await authService.login(values);
    setUser(loggedInUser);
    setSessionNotice(null);
    return loggedInUser;
  }, []);

  const register = useCallback(async (values: RegisterFormValues) => {
    const createdUser = await authService.register(values);
    setUser(createdUser);
    setSessionNotice(null);
    return createdUser;
  }, []);

  const updateProfile = useCallback(async (values: UpdateProfileFormValues) => {
    const updatedUser = await authService.updateProfile(values);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setSessionNotice(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      updateProfile,
      logout,
      refreshUser,
    }),
    [
      user,
      isLoading,
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      updateProfile,
      logout,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
