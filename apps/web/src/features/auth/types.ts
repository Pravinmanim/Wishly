export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export type AuthErrorCode =
  | 'auth_not_configured'
  | 'oauth_cancelled'
  | 'oauth_start_failed'
  | 'missing_code'
  | 'code_exchange_failed'
  | 'sign_out_failed';

export const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  auth_not_configured:
    'Authentication is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to apps/web/.env.local.',
  oauth_cancelled:
    'Sign-in was cancelled. You can try again whenever you are ready.',
  oauth_start_failed:
    'Could not start Google sign-in right now. Please try again.',
  missing_code:
    'No sign-in verification code was returned. Please start sign-in again.',
  code_exchange_failed:
    'Could not complete sign-in. Please start Google sign-in again.',
  sign_out_failed: 'Could not sign out cleanly. Please try again.',
};

export interface UserProfile {
  id: string;
  display_name: string;
  created_at: string;
  updated_at: string;
}

export type ProfileState =
  | { status: 'idle'; profile: null; message: null }
  | { status: 'loading'; profile: null; message: null }
  | { status: 'loaded'; profile: UserProfile; message: null }
  | { status: 'missing'; profile: null; message: string }
  | { status: 'pending_db'; profile: null; message: string }
  | { status: 'error'; profile: null; message: string };

export const AUTH_NEXT_STORAGE_KEY = 'wishly.auth.next';
export const DEFAULT_AUTHENTICATED_PATH = '/app';

export function mapOAuthErrorParam(errorParam: string | null): AuthErrorCode {
  if (errorParam === 'access_denied') {
    return 'oauth_cancelled';
  }
  return 'code_exchange_failed';
}
