import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import type { Session } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProfileState } from './types.ts';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

function makeSession(userId: string): Session {
  return {
    access_token: 'test-access-token',
    refresh_token: 'test-refresh-token',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: userId,
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: '2026-12-19T00:00:00Z',
    },
  };
}

function makeLoadedProfile(userId: string, displayName: string): ProfileState {
  return {
    status: 'loaded',
    profile: {
      id: userId,
      display_name: displayName,
      created_at: '2026-12-19T00:00:00Z',
      updated_at: '2026-12-19T00:00:00Z',
    },
    message: null,
  };
}

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

type AuthListener = (event: string, session: Session | null) => void;

const getSessionMock = vi.fn();
const signOutMock = vi.fn();
const signInWithOAuthMock = vi.fn();
const unsubscribeMock = vi.fn();
const fetchOwnProfileMock = vi.fn<(userId: string) => Promise<ProfileState>>();
let authListener: AuthListener | null = null;

vi.mock('../../lib/supabase.ts', () => ({
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => getSessionMock(...args),
      onAuthStateChange: (callback: AuthListener) => {
        authListener = callback;
        return { data: { subscription: { unsubscribe: unsubscribeMock } } };
      },
      signOut: (...args: unknown[]) => signOutMock(...args),
      signInWithOAuth: (...args: unknown[]) => signInWithOAuthMock(...args),
    },
  },
  supabaseConfigError: null,
}));

vi.mock('./profile.ts', () => ({
  fetchOwnProfile: (userId: string) => fetchOwnProfileMock(userId),
}));

import { AuthProvider } from './AuthProvider.tsx';
import { useAuth } from './useAuth.ts';

function AuthProbe() {
  const { status, user, profileState, refreshProfile, signOut } = useAuth();
  return (
    <div>
      <div data-testid="status">{status}</div>
      <div data-testid="user-id">{user?.id ?? 'none'}</div>
      <div data-testid="profile-status">{profileState.status}</div>
      <div data-testid="profile-name">
        {profileState.profile?.display_name ?? 'none'}
      </div>
      <button type="button" onClick={() => void refreshProfile()}>
        Refresh
      </button>
      <button type="button" onClick={() => void signOut()}>
        SignOut
      </button>
    </div>
  );
}

describe('AuthProvider', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    getSessionMock.mockReset();
    signOutMock.mockReset();
    signInWithOAuthMock.mockReset();
    unsubscribeMock.mockReset();
    fetchOwnProfileMock.mockReset();
    authListener = null;
  });

  it('ignores a stale getSession() null result after onAuthStateChange SIGNED_IN', async () => {
    const initialSession = createDeferred<{
      data: { session: Session | null };
      error: null;
    }>();
    getSessionMock.mockReturnValue(initialSession.promise);
    fetchOwnProfileMock.mockResolvedValue(makeLoadedProfile(USER_A, 'Alice'));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('loading');

    await act(async () => {
      authListener?.('SIGNED_IN', makeSession(USER_A));
    });

    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('user-id')).toHaveTextContent(USER_A);

    await act(async () => {
      initialSession.resolve({ data: { session: null }, error: null });
    });

    expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    expect(screen.getByTestId('user-id')).toHaveTextContent(USER_A);
    expect(await screen.findByText('Alice')).toBeInTheDocument();
  });

  it('immediately resets profileState when switching directly from User A to User B', async () => {
    getSessionMock.mockResolvedValue({
      data: { session: makeSession(USER_A) },
      error: null,
    });
    const userBProfile = createDeferred<ProfileState>();

    fetchOwnProfileMock.mockImplementation((uid) => {
      if (uid === USER_A) {
        return Promise.resolve(makeLoadedProfile(USER_A, 'Alice'));
      }
      return userBProfile.promise;
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(await screen.findByText('Alice')).toBeInTheDocument();

    await act(async () => {
      authListener?.('SIGNED_IN', makeSession(USER_B));
    });

    expect(screen.getByTestId('user-id')).toHaveTextContent(USER_B);
    expect(screen.getByTestId('profile-status')).toHaveTextContent('loading');
    expect(screen.getByTestId('profile-name')).toHaveTextContent('none');

    await act(async () => {
      userBProfile.resolve(makeLoadedProfile(USER_B, 'Bala'));
    });

    expect(await screen.findByText('Bala')).toBeInTheDocument();
  });

  it('ignores a stale refreshProfile() response after sign-out', async () => {
    getSessionMock.mockResolvedValue({
      data: { session: makeSession(USER_A) },
      error: null,
    });
    signOutMock.mockResolvedValue({ error: null });

    const staleRefresh = createDeferred<ProfileState>();
    let calls = 0;
    fetchOwnProfileMock.mockImplementation(() => {
      calls += 1;
      if (calls === 1) {
        return Promise.resolve(makeLoadedProfile(USER_A, 'Alice'));
      }
      return staleRefresh.promise;
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(await screen.findByText('Alice')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(screen.getByTestId('profile-status')).toHaveTextContent('loading');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'SignOut' }));
    });

    expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    expect(screen.getByTestId('profile-status')).toHaveTextContent('idle');

    await act(async () => {
      staleRefresh.resolve(makeLoadedProfile(USER_A, 'Stale Alice'));
    });

    expect(screen.getByTestId('profile-status')).toHaveTextContent('idle');
    expect(screen.getByTestId('profile-name')).toHaveTextContent('none');
  });

  it('ignores a stale refreshProfile() response after switching accounts', async () => {
    getSessionMock.mockResolvedValue({
      data: { session: makeSession(USER_A) },
      error: null,
    });

    const staleRefreshA = createDeferred<ProfileState>();
    let userACalls = 0;
    fetchOwnProfileMock.mockImplementation((uid) => {
      if (uid === USER_A) {
        userACalls += 1;
        if (userACalls === 1) {
          return Promise.resolve(makeLoadedProfile(USER_A, 'Alice'));
        }
        return staleRefreshA.promise;
      }
      return Promise.resolve(makeLoadedProfile(USER_B, 'Bala'));
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(await screen.findByText('Alice')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(screen.getByTestId('profile-status')).toHaveTextContent('loading');

    await act(async () => {
      authListener?.('SIGNED_IN', makeSession(USER_B));
    });

    expect(await screen.findByText('Bala')).toBeInTheDocument();

    await act(async () => {
      staleRefreshA.resolve(makeLoadedProfile(USER_A, 'Stale Alice'));
    });

    expect(screen.getByTestId('user-id')).toHaveTextContent(USER_B);
    expect(screen.getByTestId('profile-status')).toHaveTextContent('loaded');
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Bala');
  });
});
