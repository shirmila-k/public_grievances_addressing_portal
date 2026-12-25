import type { PrismaClient } from '@prisma/client';
import type {
  PasswordResetTokenRecord,
  SessionRecord,
  UserRecord,
} from './auth.types.js';

export interface CreateUserData {
  displayName: string;
  email: string;
  phone: string;
  passwordHash: string;
  privacyAcceptedAt: Date;
}

export interface CreateSessionData {
  userId: string;
  tokenHash: string;
  rememberMe: boolean;
  expiresAt: Date;
}

export interface CreatePasswordResetData {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface SessionWithUser {
  session: SessionRecord;
  user: UserRecord;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  createUser(data: CreateUserData): Promise<UserRecord>;
  updateUserProfile(
    id: string,
    data: { displayName: string; phone: string },
  ): Promise<UserRecord>;
  createSession(data: CreateSessionData): Promise<SessionRecord>;
  findSessionWithUserByTokenHash(tokenHash: string): Promise<SessionWithUser | null>;
  revokeSessionByTokenHash(tokenHash: string, revokedAt: Date): Promise<void>;
  revokeAllSessionsForUser(userId: string, revokedAt: Date): Promise<void>;
  touchSession(sessionId: string, lastSeenAt: Date): Promise<void>;
  invalidateUnusedResetTokensForUser(userId: string, usedAt: Date): Promise<void>;
  createPasswordResetToken(data: CreatePasswordResetData): Promise<PasswordResetTokenRecord>;
  findPasswordResetTokenByHash(tokenHash: string): Promise<PasswordResetTokenRecord | null>;
  completePasswordReset(params: {
    tokenId: string;
    userId: string;
    newPasswordHash: string;
    now: Date;
  }): Promise<void>;
}

/**
 * Production PostgreSQL implementation powered by Prisma ORM.
 */
export class PrismaAuthRepository implements AuthRepository {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  async createUser(data: CreateUserData): Promise<UserRecord> {
    return this.db.user.create({
      data: {
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        passwordHash: data.passwordHash,
        privacyAcceptedAt: data.privacyAcceptedAt,
      },
    });
  }

  async updateUserProfile(
    id: string,
    data: { displayName: string; phone: string },
  ): Promise<UserRecord> {
    return this.db.user.update({
      where: { id },
      data: {
        displayName: data.displayName,
        phone: data.phone,
      },
    });
  }

  async createSession(data: CreateSessionData): Promise<SessionRecord> {
    return this.db.authSession.create({ data });
  }

  async findSessionWithUserByTokenHash(tokenHash: string): Promise<SessionWithUser | null> {
    const record = await this.db.authSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!record) return null;
    const { user, ...session } = record;
    return { session, user };
  }

  async revokeSessionByTokenHash(tokenHash: string, revokedAt: Date): Promise<void> {
    await this.db.authSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt },
    });
  }

  async revokeAllSessionsForUser(userId: string, revokedAt: Date): Promise<void> {
    await this.db.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });
  }

  async touchSession(sessionId: string, lastSeenAt: Date): Promise<void> {
    await this.db.authSession.update({
      where: { id: sessionId },
      data: { lastSeenAt },
    });
  }

  async invalidateUnusedResetTokensForUser(userId: string, usedAt: Date): Promise<void> {
    await this.db.passwordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt },
    });
  }

  async createPasswordResetToken(
    data: CreatePasswordResetData,
  ): Promise<PasswordResetTokenRecord> {
    return this.db.passwordResetToken.create({ data });
  }

  async findPasswordResetTokenByHash(
    tokenHash: string,
  ): Promise<PasswordResetTokenRecord | null> {
    return this.db.passwordResetToken.findUnique({ where: { tokenHash } });
  }

  async completePasswordReset(params: {
    tokenId: string;
    userId: string;
    newPasswordHash: string;
    now: Date;
  }): Promise<void> {
    await this.db.$transaction([
      this.db.user.update({
        where: { id: params.userId },
        data: { passwordHash: params.newPasswordHash },
      }),
      this.db.passwordResetToken.update({
        where: { id: params.tokenId },
        data: { usedAt: params.now },
      }),
      this.db.passwordResetToken.updateMany({
        where: { userId: params.userId, usedAt: null },
        data: { usedAt: params.now },
      }),
      this.db.authSession.updateMany({
        where: { userId: params.userId, revokedAt: null },
        data: { revokedAt: params.now },
      }),
    ]);
  }
}
