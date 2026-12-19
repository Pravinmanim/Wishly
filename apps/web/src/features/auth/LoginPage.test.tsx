import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from './auth-context.ts';
import { LoginPage } from './LoginPage.tsx';

function makeAuthValue(overrides: Partial<AuthContextValue>): AuthContextValue {
  return {
    status: 'unauthenticated',
    session: null,
    user: null,
    profileState: { status: 'idle', profile: null, message: null },
    configError: null,
    signInWithGoogle: vi.fn().mockResolvedValue(null),
    signOut: vi.fn().mockResolvedValue(null),
    refreshProfile: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function renderLogin(
  authValue: AuthContextValue,
  initialEntry = '/login?next=%2Fapp',
) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/app" element={<div>Dashboard Destination</div>} />
          <Route path="/privacy" element={<div>Privacy Page</div>} />
          <Route path="/terms" element={<div>Terms Page</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('LoginPage', () => {
  afterEach(() => {
    cleanup();
  });

  it('calls signInWithGoogle with a validated next path', async () => {
    const signInWithGoogle = vi.fn().mockResolvedValue(null);
    renderLogin(
      makeAuthValue({ signInWithGoogle }),
      '/login?next=https://evil.example',
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Continue with Google' }),
    );

    await waitFor(() => {
      expect(signInWithGoogle).toHaveBeenCalledWith('/app');
    });
  });

  it('shows a mapped error message when starting OAuth fails', async () => {
    const signInWithGoogle = vi.fn().mockResolvedValue('oauth_start_failed');
    renderLogin(makeAuthValue({ signInWithGoogle }));

    const button = screen.getByRole('button', { name: 'Continue with Google' });
    fireEvent.click(button);

    expect(
      await screen.findByText(
        'Could not start Google sign-in right now. Please try again.',
      ),
    ).toBeInTheDocument();
    expect(button).not.toBeDisabled();
  });

  it('disables Google sign-in and shows setup notice when env is missing', () => {
    renderLogin(
      makeAuthValue({
        configError:
          'Missing VITE_SUPABASE_PUBLISHABLE_KEY. Set it in apps/web/.env.local.',
      }),
    );

    expect(screen.getByText('Setup pending')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Continue with Google' }),
    ).toBeDisabled();
  });

  it('redirects already authenticated users away from /login', () => {
    renderLogin(makeAuthValue({ status: 'authenticated' }));

    expect(screen.getByText('Dashboard Destination')).toBeInTheDocument();
  });
});
