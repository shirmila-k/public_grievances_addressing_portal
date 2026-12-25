import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { generateSecureToken, hashToken } from '../../lib/crypto.js';
import type { EmailService } from '../../lib/email.js';
import { AppError } from '../../lib/errors.js';
import type { AuthRepository } from './auth.repository.js';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from './auth.schema.js';
import { type PublicUserDTO, toPublicUserDTO } from './auth.types.js';

const BCRYPT_SALT_ROUNDS = 12;
const SESSION_DURATION_DEFAULT_MS = 24 * 60 * 60 * 1000; // 24 hours
const SESSION_DURATION_REMEMBER_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const PASSWORD_RESET_TTL_MINUTES = 30;
const PASSWORD_RESET_TTL_MS = PASSWORD_RESET_TTL_MINUTES * 60 * 1000;

// Dummy hash used to equalize login response timing when an email is not found
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('CivicSignal-timing-guard-placeholder', 10);

export interface AuthSessionResult {
  user: PublicUserDTO;
  sessionToken: string;
  expiresAt: Date;
  rememberMe: boolean;
}

export const FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If an account is registered with that email address, we have sent password reset instructions.';

export class AuthService {
  private readonly repo: AuthRepository;
  private readonly emailService: EmailService;

  constructor(repo: AuthRepository, emailService: EmailService) {
    this.repo = repo;
    this.emailService = emailService;
  }

  async register(input: RegisterInput): Promise<AuthSessionResult> {
    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) {
      throw new AppError(
        409,
        'EMAIL_ALREADY_IN_USE',
        'An account with this email address already exists. Please sign in instead.',
      );
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    const now = new Date();

    const user = await this.repo.createUser({
      displayName: input.fullName,
      email: input.email,
      phone: input.mobileNumber,
      passwordHash,
      privacyAcceptedAt: now,
    });

    return this.createSessionForUser(user, false);
  }

  async login(input: LoginInput): Promise<AuthSessionResult> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user || !user.isActive) {
      await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH);
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email address or password.',
      );
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email address or password.',
      );
    }

    return this.createSessionForUser(user, input.rememberMe);
  }

  async logout(rawSessionToken: string | undefined): Promise<void> {
    if (!rawSessionToken) return;
    await this.repo.revokeSessionByTokenHash(hashToken(rawSessionToken), new Date());
  }

  async getCurrentSession(
    rawSessionToken: string | undefined,
  ): Promise<{ user: PublicUserDTO; sessionId: string }> {
    if (!rawSessionToken) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.');
    }

    const tokenHash = hashToken(rawSessionToken);
    const result = await this.repo.findSessionWithUserByTokenHash(tokenHash);

    if (!result) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Your session is invalid. Please sign in.');
    }

    const { session, user } = result;
    const now = new Date();

    if (session.revokedAt) {
      throw new AppError(
        401,
        'SESSION_EXPIRED',
        'Your session has ended. Please sign in again.',
      );
    }

    if (session.expiresAt.getTime() <= now.getTime()) {
      await this.repo.revokeSessionByTokenHash(tokenHash, now);
      throw new AppError(
        401,
        'SESSION_EXPIRED',
        'Your session has expired. Please sign in again.',
      );
    }

    if (!user.isActive) {
      await this.repo.revokeSessionByTokenHash(tokenHash, now);
      throw new AppError(
        401,
        'ACCOUNT_DISABLED',
        'This account is inactive. Please contact support.',
      );
    }

    await this.repo.touchSession(session.id, now);

    return {
      user: toPublicUserDTO(user),
      sessionId: session.id,
    };
  }

  async updateProfile(
    rawSessionToken: string | undefined,
    input: UpdateProfileInput,
  ): Promise<PublicUserDTO> {
    const { user } = await this.getCurrentSession(rawSessionToken);
    const updated = await this.repo.updateUserProfile(user.id, {
      displayName: input.fullName,
      phone: input.mobileNumber,
    });
    return toPublicUserDTO(updated);
  }

  async requestPasswordReset(input: ForgotPasswordInput): Promise<{ message: string }> {
    const user = await this.repo.findUserByEmail(input.email);

    // Always return the same generic message to avoid revealing whether an email exists.
    if (!user || !user.isActive) {
      return { message: FORGOT_PASSWORD_GENERIC_MESSAGE };
    }

    const now = new Date();
    const rawToken = generateSecureToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MS);

    await this.repo.invalidateUnusedResetTokensForUser(user.id, now);
    await this.repo.createPasswordResetToken({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    const resetUrl = `${env.WEB_ORIGIN}/reset-password?token=${encodeURIComponent(rawToken)}`;
    await this.emailService.sendPasswordResetEmail({
      to: user.email,
      resetUrl,
      expiresInMinutes: PASSWORD_RESET_TTL_MINUTES,
    });

    return { message: FORGOT_PASSWORD_GENERIC_MESSAGE };
  }

  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const tokenHash = hashToken(input.token);
    const resetRecord = await this.repo.findPasswordResetTokenByHash(tokenHash);
    const now = new Date();

    if (
      !resetRecord ||
      resetRecord.usedAt !== null ||
      resetRecord.expiresAt.getTime() <= now.getTime()
    ) {
      throw new AppError(
        400,
        'INVALID_RESET_TOKEN',
        'This password reset link is invalid or has expired. Please request a new one.',
      );
    }

    const user = await this.repo.findUserById(resetRecord.userId);
    if (!user || !user.isActive) {
      throw new AppError(
        400,
        'INVALID_RESET_TOKEN',
        'This password reset link is invalid or has expired. Please request a new one.',
      );
    }

    const newPasswordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

    await this.repo.completePasswordReset({
      tokenId: resetRecord.id,
      userId: user.id,
      newPasswordHash,
      now,
    });

    return {
      message: 'Your password has been updated. Please sign in with your new password.',
    };
  }

  private async createSessionForUser(
    user: Parameters<typeof toPublicUserDTO>[0],
    rememberMe: boolean,
  ): Promise<AuthSessionResult> {
    const rawToken = generateSecureToken(32);
    const durationMs = rememberMe
      ? SESSION_DURATION_REMEMBER_MS
      : SESSION_DURATION_DEFAULT_MS;
    const expiresAt = new Date(Date.now() + durationMs);

    await this.repo.createSession({
      userId: user.id,
      tokenHash: hashToken(rawToken),
      rememberMe,
      expiresAt,
    });

    return {
      user: toPublicUserDTO(user),
      sessionToken: rawToken,
      expiresAt,
      rememberMe,
    };
  }
}
