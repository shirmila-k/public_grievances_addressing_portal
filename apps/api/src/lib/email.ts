import { env } from '../config/env.js';
import { logger } from './logger.js';

export interface PasswordResetEmailPayload {
  to: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface EmailService {
  sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void>;
}

/**
 * Default email adapter.
 *
 * In development, logs the reset URL to the server console (without logging the email address)
 * so the flow can be tested locally without an SMTP provider.
 * In production, never logs reset tokens — wire up an approved email provider
 * (e.g. Resend/SMTP) before launching.
 */
export const defaultEmailService: EmailService = {
  async sendPasswordResetEmail(payload) {
    if (env.NODE_ENV === 'development') {
      console.info(
        `[DEV EMAIL] Password reset requested (expires in ${payload.expiresInMinutes}m): ${payload.resetUrl}`,
      );
      return;
    }

    if (env.NODE_ENV === 'production') {
      logger.warn('Password reset email provider is not configured. Message not dispatched.');
    }
  },
};
