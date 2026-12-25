export const APP_NAME = 'CivicSignal';

export const APP_TAGLINE = 'Privacy-conscious civic issue reporting prototype';

export const NON_GOV_DISCLAIMER =
  'CivicSignal is a complementary prototype and is not officially connected to any government department or emergency service.';

export const EMERGENCY_NOTICE =
  'For immediate emergencies, contact your local emergency services directly.';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || '/api/v1';

export const ROUTES = {
  home: '/',
  privacy: '/privacy',
  publicTrack: '/track',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  dashboard: '/dashboard',
  complaints: '/complaints',
  reportIssue: '/complaints/new',
  trackComplaint: '/complaints/track',
  notifications: '/notifications',
} as const;
