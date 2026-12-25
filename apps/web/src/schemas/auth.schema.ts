import { z } from 'zod';

const phoneRegex = /^\+?[\d\s\-()]{7,20}$/;

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/\d/, 'Include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Include at least one special character.');

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required.')
  .max(254, 'Email address is too long.')
  .email('Enter a valid email address.');

export const registerFormSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must not exceed 100 characters.'),
    email: emailSchema,
    mobileNumber: z
      .string()
      .trim()
      .min(1, 'Mobile number is required.')
      .regex(phoneRegex, 'Enter a valid mobile number (7–15 digits).')
      .refine((value) => {
        const digitCount = value.replace(/\D/g, '').length;
        return digitCount >= 7 && digitCount <= 15;
      }, 'Mobile number must contain between 7 and 15 digits.'),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptPrivacyPolicy: z.boolean().refine((val) => val === true, {
      message: 'You must accept the privacy policy to create an account.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.').max(128, 'Password is too long.'),
  rememberMe: z.boolean(),
});

export const forgotPasswordFormSchema = z.object({
  email: emailSchema,
});

export const resetPasswordFormSchema = z
  .object({
    token: z.string().trim().min(20, 'Enter the valid reset token from your email.'),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const updateProfileFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name must not exceed 100 characters.'),
  mobileNumber: z
    .string()
    .trim()
    .min(1, 'Mobile number is required.')
    .regex(phoneRegex, 'Enter a valid mobile number (7–15 digits).')
    .refine((value) => {
      const digitCount = value.replace(/\D/g, '').length;
      return digitCount >= 7 && digitCount <= 15;
    }, 'Mobile number must contain between 7 and 15 digits.'),
});

export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;
export type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;
export type UpdateProfileFormValues = z.infer<typeof updateProfileFormSchema>;

export interface PasswordRuleCheck {
  label: string;
  passed: boolean;
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  rules: PasswordRuleCheck[];
} {
  const rules: PasswordRuleCheck[] = [
    { label: 'At least 8 characters', passed: password.length >= 8 },
    { label: 'Uppercase letter (A–Z)', passed: /[A-Z]/.test(password) },
    { label: 'Lowercase letter (a–z)', passed: /[a-z]/.test(password) },
    { label: 'Number (0–9)', passed: /\d/.test(password) },
    { label: 'Special character (!@#$…)', passed: /[^A-Za-z0-9]/.test(password) },
  ];

  const score = rules.filter((r) => r.passed).length;
  let label: 'Weak' | 'Fair' | 'Good' | 'Strong' = 'Weak';
  if (score === 5) label = 'Strong';
  else if (score >= 4) label = 'Good';
  else if (score >= 3) label = 'Fair';

  return { score, label, rules };
}
