import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { PasswordInput, PasswordStrengthMeter } from '@/components/auth';
import { Button, Card, Input } from '@/components/common';
import { useAuth } from '@/hooks';
import { registerFormSchema, type RegisterFormValues } from '@/schemas';
import { getApiErrorMessage, getApiFieldErrors } from '@/services';
import { ROUTES } from '@/utils';

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    mode: 'onBlur',
    defaultValues: {
      fullName: '',
      email: '',
      mobileNumber: '',
      password: '',
      confirmPassword: '',
      acceptPrivacyPolicy: false,
    },
  });

  const passwordValue = watch('password');

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount(values);
      navigate(ROUTES.dashboard, { replace: true });
    } catch (error) {
      const fieldErrors = getApiFieldErrors(error);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in values) {
          setError(field as keyof RegisterFormValues, { message });
        }
      }
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:px-6 sm:py-14">
      <Card padding="lg">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-civic-50 text-civic-700">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            Create Citizen Account
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Register to privately submit and track civic issues.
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
            label="Full name"
            placeholder="e.g., Asha Verma"
            autoComplete="name"
            required
            disabled={isSubmitting}
            error={errors.fullName?.message}
            {...register('fullName')}
          />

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

          <Input
            label="Mobile number"
            type="tel"
            placeholder="e.g., +91 98765 43210"
            autoComplete="tel"
            helperText="Kept private and never shown on public views."
            required
            disabled={isSubmitting}
            error={errors.mobileNumber?.message}
            {...register('mobileNumber')}
          />

          <div>
            <PasswordInput
              label="Password"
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
            label="Confirm password"
            placeholder="Re-enter your password"
            autoComplete="new-password"
            required
            disabled={isSubmitting}
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <div className="pt-1">
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-secondary">
              <input
                type="checkbox"
                disabled={isSubmitting}
                aria-invalid={errors.acceptPrivacyPolicy ? true : undefined}
                className="mt-0.5 h-4 w-4 rounded border-border-strong text-civic-700 focus:ring-civic-600"
                {...register('acceptPrivacyPolicy')}
              />
              <span>
                I have read and accept the{' '}
                <Link
                  to={ROUTES.privacy}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-civic-700 underline underline-offset-2 hover:text-civic-800"
                >
                  Privacy Notice
                </Link>
                .
              </span>
            </label>
            {errors.acceptPrivacyPolicy && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                {errors.acceptPrivacyPolicy.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            disabled={isSubmitting}
            className="mt-2"
          >
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-ink-secondary">
          Already have an account?{' '}
          <Link
            to={ROUTES.login}
            className="font-semibold text-civic-700 hover:text-civic-800 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
