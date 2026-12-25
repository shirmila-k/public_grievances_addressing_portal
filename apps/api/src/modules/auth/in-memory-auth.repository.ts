import crypto from 'node:crypto';
import type {
  AuthRepository,
  CreatePasswordResetData,
  CreateSessionData,
  CreateUserData,
  SessionWithUser,
} from './auth.repository.js';
import type {
  PasswordResetTokenRecord,
  SessionRecord,
  UserRecord,
} from './auth.types.js';

/**
 * Strictly for automated unit/API tests when no PostgreSQL server is running.
 * Never wired into `src/server.ts`.
 */
export class InMemoryAuthRepository implements AuthRepository {
  public users: UserRecord[] = [];
  public sessions: SessionRecord[] = [];
  public resetTokens: PasswordResetTokenRecord[] = [];

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async createUser(data: CreateUserData): Promise<UserRecord> {
    const now = new Date();
    const user: UserRecord = {
      id: crypto.randomUUID(),
      displayName: data.displayName,
      email: data.email,
      phone: data.phone,
      passwordHash: data.passwordHash,
      privacyAcceptedAt: data.privacyAcceptedAt,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);
    return user;
  }

  async updateUserProfile(
    id: string,
    data: { displayName: string; phone: string },
  ): Promise<UserRecord> {
    const user = this.users.find((u) => u.id === id);
    if (!user) {
      throw new Error('User not found');
    }
    user.displayName = data.displayName;
    user.phone = data.phone;
    user.updatedAt = new Date();
    return user;
  }

  async createSession(data: CreateSessionData): Promise<SessionRecord> {
    const now = new Date();
    const session: SessionRecord = {
      id: crypto.randomUUID(),
      userId: data.userId,
      tokenHash: data.tokenHash,
      rememberMe: data.rememberMe,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: now,
      lastSeenAt: now,
    };
    this.sessions.push(session);
    return session;
  }

  async findSessionWithUserByTokenHash(tokenHash: string): Promise<SessionWithUser | null> {
    const session = this.sessions.find((s) => s.tokenHash === tokenHash);
    if (!session) return null;
    const user = this.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return { session, user };
  }

  async revokeSessionByTokenHash(tokenHash: string, revokedAt: Date): Promise<void> {
    const session = this.sessions.find((s) => s.tokenHash === tokenHash && !s.revokedAt);
    if (session) session.revokedAt = revokedAt;
  }

  async revokeAllSessionsForUser(userId: string, revokedAt: Date): Promise<void> {
    for (const session of this.sessions) {
      if (session.userId === userId && !session.revokedAt) {
        session.revokedAt = revokedAt;
      }
    }
  }

  async touchSession(sessionId: string, lastSeenAt: Date): Promise<void> {
    const session = this.sessions.find((s) => s.id === sessionId);
    if (session) session.lastSeenAt = lastSeenAt;
  }

  async invalidateUnusedResetTokensForUser(userId: string, usedAt: Date): Promise<void> {
    for (const token of this.resetTokens) {
      if (token.userId === userId && !token.usedAt) {
        token.usedAt = usedAt;
      }
    }
  }

  async createPasswordResetToken(
    data: CreatePasswordResetData,
  ): Promise<PasswordResetTokenRecord> {
    const record: PasswordResetTokenRecord = {
      id: crypto.randomUUID(),
      userId: data.userId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    };
    this.resetTokens.push(record);
    return record;
  }

  async findPasswordResetTokenByHash(
    tokenHash: string,
  ): Promise<PasswordResetTokenRecord | null> {
    return this.resetTokens.find((t) => t.tokenHash === tokenHash) ?? null;
  }

  async completePasswordReset(params: {
    tokenId: string;
    userId: string;
    newPasswordHash: string;
    now: Date;
  }): Promise<void> {
    const user = this.users.find((u) => u.id === params.userId);
    if (user) {
      user.passwordHash = params.newPasswordHash;
      user.updatedAt = params.now;
    }
    const token = this.resetTokens.find((t) => t.id === params.tokenId);
    if (token) token.usedAt = params.now;
    await this.invalidateUnusedResetTokensForUser(params.userId, params.now);
    await this.revokeAllSessionsForUser(params.userId, params.now);
  }
}
