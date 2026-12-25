export interface AuthUser {
  id: string;
  displayName: string;
  email: string;
  phone: string | null;
  privacyAcceptedAt: string;
  createdAt: string;
}

export interface AuthResponse {
  data: {
    user: AuthUser;
    message?: string;
  };
}

export interface MessageResponse {
  data: {
    message: string;
  };
}
