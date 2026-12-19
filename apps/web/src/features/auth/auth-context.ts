import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { AuthErrorCode, AuthStatus, ProfileState } from './types.ts';

export interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  user: User | null;
  profileState: ProfileState;
  configError: string | null;
  signInWithGoogle: (nextPath?: string) => Promise<AuthErrorCode | null>;
  signOut: () => Promise<AuthErrorCode | null>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
