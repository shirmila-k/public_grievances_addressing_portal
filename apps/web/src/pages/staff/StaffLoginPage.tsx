import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Shield } from 'lucide-react';
import { useStaffAuth } from '@/contexts/StaffAuthContext';
import { getApiErrorMessage } from '@/services/api';
import { STAFF_ROUTES } from '@/types/staff';

interface LoginState {
  from?: string;
}

export function StaffLoginPage() {
  const { identity, isLoading, signInStaff } = useStaffAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LoginState | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isLoading && identity) {
    return <Navigate to={STAFF_ROUTES.dashboard} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Enter both your staff email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInStaff(email.trim().toLowerCase(), password, rememberMe);
      const next =
        state?.from && state.from.startsWith('/staff')
          ? state.from
          : STAFF_ROUTES.dashboard;
      navigate(next, { replace: true });
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403) {
        setError('This account does not have an active staff role.');
      } else {
        setError(getApiErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F5F5] px-4 py-12 text-[#111111]">
      <div className="w-full max-w-md rounded-xl border border-[#E0E0E0] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-[#333333] text-[#FFFFFF]">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111111]">
            CivicSignal Staff Sign In
          </h1>
          <p className="mt-1.5 text-sm text-[#777777]">
            Authorized reviewers, moderators, and administrators only.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#555555] bg-[#F5F5F5] px-3.5 py-3 text-sm text-[#111111]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#333333]"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="staff-email"
              className="mb-1.5 block text-sm font-medium text-[#111111]"
            >
              Staff email address
            </label>
            <input
              id="staff-email"
              type="email"
              autoComplete="email"
              required
              disabled={submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@civicsignal.local"
              className="block h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3.5 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#111111] disabled:bg-[#F5F5F5] disabled:text-[#777777]"
            />
          </div>

          <div>
            <label
              htmlFor="staff-password"
              className="mb-1.5 block text-sm font-medium text-[#111111]"
            >
              Password
            </label>
            <input
              id="staff-password"
              type="password"
              autoComplete="current-password"
              required
              disabled={submitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="block h-10 w-full rounded-lg border border-[#777777] bg-[#FFFFFF] px-3.5 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#111111] disabled:bg-[#F5F5F5] disabled:text-[#777777]"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-[#555555]">
            <input
              type="checkbox"
              checked={rememberMe}
              disabled={submitting}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#555555] accent-[#333333]"
            />
            <span>Keep session active for 30 days</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#333333] px-4 text-sm font-medium text-[#FFFFFF] hover:bg-[#111111] disabled:cursor-not-allowed disabled:bg-[#999999] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Signing in…' : 'Sign In to Staff Workspace'}</span>
          </button>
        </form>

        <p className="mt-6 border-t border-[#E0E0E0] pt-4 text-center text-xs text-[#777777]">
          Staff accounts are provisioned by platform administrators. Public citizen
          accounts cannot access this workspace.
        </p>
      </div>
    </div>
  );
}
