export interface UserRecord {
  id: string;
  displayName: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  privacyAcceptedAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  rememberMe: boolean;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
  lastSeenAt: Date;
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

/**
 * Safe citizen DTO returned to the frontend.
 * Never includes `passwordHash` or internal token hashes.
 */
export interface PublicUserDTO {
  id: string;
  displayName: string;
  email: string;
  phone: string | null;
  privacyAcceptedAt: string;
  createdAt: string;
}

export function toPublicUserDTO(user: UserRecord): PublicUserDTO {
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    phone: user.phone,
    privacyAcceptedAt: user.privacyAcceptedAt.toISOString(),
    createdAt: user.createdAt.toISOString(),
  };
}
