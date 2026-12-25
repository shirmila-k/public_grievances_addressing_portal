import type {
  ForgotPasswordFormValues,
  LoginFormValues,
  RegisterFormValues,
  ResetPasswordFormValues,
  UpdateProfileFormValues,
} from '@/schemas';
import type { AuthResponse, AuthUser, MessageResponse } from '@/types';
import { apiClient, clearCachedCsrfToken } from './api';

export const authService = {
  async getCurrentUser(): Promise<AuthUser> {
    const response = await apiClient.get<AuthResponse>('/auth/me');
    return response.data.data.user;
  },

  async updateProfile(values: UpdateProfileFormValues): Promise<AuthUser> {
    const response = await apiClient.patch<AuthResponse>('/auth/me', values);
    return response.data.data.user;
  },

  async register(values: RegisterFormValues): Promise<AuthUser> {
    const response = await apiClient.post<AuthResponse>('/auth/register', values);
    clearCachedCsrfToken();
    return response.data.data.user;
  },

  async login(values: LoginFormValues): Promise<AuthUser> {
    const response = await apiClient.post<AuthResponse>('/auth/login', values);
    clearCachedCsrfToken();
    return response.data.data.user;
  },

  async logout(): Promise<void> {
    await apiClient.post<MessageResponse>('/auth/logout');
    clearCachedCsrfToken();
  },

  async forgotPassword(values: ForgotPasswordFormValues): Promise<string> {
    const response = await apiClient.post<MessageResponse>('/auth/forgot-password', values);
    return response.data.data.message;
  },

  async resetPassword(values: ResetPasswordFormValues): Promise<string> {
    const response = await apiClient.post<MessageResponse>('/auth/reset-password', values);
    clearCachedCsrfToken();
    return response.data.data.message;
  },
};
