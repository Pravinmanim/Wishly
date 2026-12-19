import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigError } from '../../lib/supabase.ts';
import { AuthContext, type AuthContextValue } from './auth-context.ts';
import { fetchOwnProfile } from './profile.ts';
import { clearPendingRedirect, savePendingRedirect } from './safeRedirect.ts';
import type { AuthErrorCode, AuthStatus, ProfileState } from './types.ts';

const IDLE_PROFILE_STATE: ProfileState = {
  status: 'idle',
  profile: null,
  message: null,
};

const LOADING_PROFILE_STATE: ProfileState = {
  status: 'loading',
  profile: null,
  message: null,
};

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    supabase ? 'loading' : 'unauthenticated',
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profileState, setProfileState] =
    useState<ProfileState>(IDLE_PROFILE_STATE);

  const activeUserIdRef = useRef<string | null>(null);
  const profileRequestIdRef = useRef(0);

  const user = session?.user ?? null;
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let active = true;
    let authEventReceived = false;

    const applySession = (nextSession: Session | null) => {
      if (!active) {
        return;
      }

      const nextUserId = nextSession?.user.id ?? null;
      const userChanged = nextUserId !== activeUserIdRef.current;
      activeUserIdRef.current = nextUserId;

      setSession(nextSession);
      setStatus(nextSession ? 'authenticated' : 'unauthenticated');

      if (userChanged) {
        profileRequestIdRef.current += 1;
        setProfileState(
          nextUserId ? LOADING_PROFILE_STATE : IDLE_PROFILE_STATE,
        );
      } else if (!nextSession) {
        setProfileState(IDLE_PROFILE_STATE);
      }
    };

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (authEventReceived) {
          return;
        }
        if (error) {
          applySession(null);
          return;
        }
        applySession(data.session);
      })
      .catch(() => {
        if (authEventReceived) {
          return;
        }
        applySession(null);
      });

    // Keep callback strictly synchronous: never run async Supabase DB queries
    // inside onAuthStateChange (avoids auth-lock deadlocks).
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authEventReceived = true;
      applySession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId || !supabase) {
      return;
    }

    let active = true;
    const requestedUserId = userId;
    const requestId = ++profileRequestIdRef.current;

    void fetchOwnProfile(requestedUserId)
      .then((nextState) => {
        if (
          active &&
          profileRequestIdRef.current === requestId &&
          activeUserIdRef.current === requestedUserId
        ) {
          setProfileState(nextState);
        }
      })
      .catch(() => {
        if (
          active &&
          profileRequestIdRef.current === requestId &&
          activeUserIdRef.current === requestedUserId
        ) {
          setProfileState({
            status: 'error',
            profile: null,
            message:
              'Unable to load your profile right now. Please refresh and try again.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const refreshProfile = useCallback(async () => {
    if (!userId || !supabase || activeUserIdRef.current !== userId) {
      return;
    }

    const requestedUserId = userId;
    const requestId = ++profileRequestIdRef.current;
    setProfileState(LOADING_PROFILE_STATE);

    try {
      const nextState = await fetchOwnProfile(requestedUserId);
      if (
        profileRequestIdRef.current === requestId &&
        activeUserIdRef.current === requestedUserId
      ) {
        setProfileState(nextState);
      }
    } catch {
      if (
        profileRequestIdRef.current === requestId &&
        activeUserIdRef.current === requestedUserId
      ) {
        setProfileState({
          status: 'error',
          profile: null,
          message:
            'Unable to load your profile right now. Please refresh and try again.',
        });
      }
    }
  }, [userId]);

  const signInWithGoogle = useCallback(
    async (nextPath?: string): Promise<AuthErrorCode | null> => {
      if (!supabase) {
        return 'auth_not_configured';
      }

      savePendingRedirect(nextPath);
      const redirectTo = `${window.location.origin}/auth/callback`;

      try {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo },
        });
        if (error) {
          clearPendingRedirect();
          return 'oauth_start_failed';
        }
        return null;
      } catch {
        clearPendingRedirect();
        return 'oauth_start_failed';
      }
    },
    [],
  );

  const signOut = useCallback(async (): Promise<AuthErrorCode | null> => {
    if (!supabase) {
      return 'auth_not_configured';
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return 'sign_out_failed';
      }
      clearPendingRedirect();
      activeUserIdRef.current = null;
      profileRequestIdRef.current += 1;
      setSession(null);
      setStatus('unauthenticated');
      setProfileState(IDLE_PROFILE_STATE);
      return null;
    } catch {
      return 'sign_out_failed';
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user,
      profileState,
      configError: supabaseConfigError,
      signInWithGoogle,
      signOut,
      refreshProfile,
    }),
    [
      status,
      session,
      user,
      profileState,
      signInWithGoogle,
      signOut,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
