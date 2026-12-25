import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Button, Card, Input } from '@/components/common';
import { forgotPasswordFormSchema, type ForgotPasswordFormValues } from '@/schemas';
import { authService, getApiErrorMessage } from '@/services';
import { ROUTES } from '@/utils';

export function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    mode: 'onBlur',
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      const message = await authService.forgotPassword(values);
      setConfirmationMessage(message);
    } catch (error) {
      setServerError(getApiErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Card padding="lg">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-civic-50 text-civic-700">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            Reset Your Password
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Enter your email address to receive password reset instructions.
          </p>
        </div>

        {confirmationMessage ? (
          <div className="space-y-5">
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-civic-200 bg-civic-50 px-4 py-3.5 text-sm text-civic-900"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-civic-700"
                aria-hidden="true"
              />
              <span>{confirmationMessage}</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-muted">
              For your privacy, this confirmation is identical whether or not the email
              address is registered. Already have a reset token?{' '}
              <Link
                to={ROUTES.resetPassword}
                className="font-medium text-civic-700 hover:underline"
              >
                Enter it here
              </Link>
              .
            </p>
            <Link to={ROUTES.login} className="block">
              <Button variant="outline" fullWidth leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back to Sign In
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {serverError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                  aria-hidden="true"
                />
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

              <Button
                type="submit"
                size="lg"
                fullWidth
                isLoading={isSubmitting}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Sending instructions...' : 'Send Reset Instructions'}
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
          </>
        )}
      </Card>
    </div>
  );
}
