import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Lock } from 'lucide-react';
import { PasswordInput } from '@/components/auth';
import { Button, Card, Input } from '@/components/common';
import { useAuth } from '@/hooks';
import { loginFormSchema, type LoginFormValues } from '@/schemas';
import { getApiErrorMessage } from '@/services';
import { ROUTES } from '@/utils';

interface LoginLocationState {
  from?: string;
  successMessage?: string;
}

export function LoginPage() {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LoginLocationState | null) ?? null;

  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    mode: 'onBlur',
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    clearSessionNotice();
    try {
      await login(values);
      const destination =
        state?.from && state.from.startsWith('/') ? state.from : ROUTES.dashboard;
      navigate(destination, { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Card padding="lg">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-civic-50 text-civic-700">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            Citizen Sign In
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Access your private CivicSignal workspace.
          </p>
        </div>

        {state?.successMessage && !serverError && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-civic-200 bg-civic-50 px-3.5 py-3 text-sm text-civic-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-civic-700"
              aria-hidden="true"
            />
            <span>{state.successMessage}</span>
          </div>
        )}

        {sessionNotice && !serverError && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{sessionNotice}</span>
          </div>
        )}

        {serverError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <Input
            label="Email address"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
            disabled={isSubmitting}
            error={errors.email?.message}
            {...register('email')}
          />

          <PasswordInput
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            disabled={isSubmitting}
            error={errors.password?.message}
            {...register('password')}
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-secondary">
              <input
                type="checkbox"
                disabled={isSubmitting}
                className="h-4 w-4 rounded border-border-strong text-civic-700 focus:ring-civic-600"
                {...register('rememberMe')}
              />
              <span>Remember me (30 days)</span>
            </label>

            <Link
              to={ROUTES.forgotPassword}
              className="text-sm font-medium text-civic-700 hover:text-civic-800 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            disabled={isSubmitting}
            className="mt-2"
          >
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-secondary">
          New to CivicSignal?{' '}
          <Link
            to={ROUTES.register}
            className="font-semibold text-civic-700 hover:text-civic-800 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
