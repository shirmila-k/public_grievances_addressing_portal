import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, KeyRound } from 'lucide-react';
import { PasswordInput, PasswordStrengthMeter } from '@/components/auth';
import { Button, Card, Input } from '@/components/common';
import { useAuth } from '@/hooks';
import { resetPasswordFormSchema, type ResetPasswordFormValues } from '@/schemas';
import { authService, getApiErrorMessage } from '@/services';
import { ROUTES } from '@/utils';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const initialToken = searchParams.get('token') ?? '';

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    mode: 'onBlur',
    defaultValues: {
      token: initialToken,
      password: '',
      confirmPassword: '',
    },
  });

  const passwordValue = watch('password');

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      const message = await authService.resetPassword(values);
      await refreshUser();
      navigate(ROUTES.login, {
        replace: true,
        state: { successMessage: message },
      });
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Card padding="lg">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-civic-50 text-civic-700">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            Set a New Password
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Choose a strong password to regain access to your account.
          </p>
        </div>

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
            label="Reset token"
            placeholder="Paste the token from your reset link"
            autoComplete="off"
            required
            disabled={isSubmitting}
            error={errors.token?.message}
            {...register('token')}
          />

          <div>
            <PasswordInput
              label="New password"
              placeholder="Create a strong password"
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              error={errors.password?.message}
              {...register('password')}
            />
            <PasswordStrengthMeter password={passwordValue} />
          </div>

          <PasswordInput
            label="Confirm new password"
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            required
            disabled={isSubmitting}
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Button
            type="submit"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Updating password...' : 'Update Password'}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <Link
            to={ROUTES.login}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-civic-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}
