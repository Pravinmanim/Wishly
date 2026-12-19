import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from './auth-context.ts';
import { ProtectedRoute } from './ProtectedRoute.tsx';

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

function LoginEcho() {
  const location = useLocation();
  return <div>Login target: {location.search}</div>;
}

function renderProtectedRoute(
  authValue: AuthContextValue,
  initialEntry = '/app',
) {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginEcho />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<div>Protected Dashboard</div>} />
            <Route path="/app/sub" element={<div>Protected Subpage</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('ProtectedRoute', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows a loading state without flashing content or redirecting', () => {
    renderProtectedRoute(makeAuthValue({ status: 'loading' }));

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Protected Dashboard')).not.toBeInTheDocument();
    expect(screen.queryByText(/Login target/)).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login with a safe next path', () => {
    renderProtectedRoute(
      makeAuthValue({ status: 'unauthenticated' }),
      '/app/sub?tab=info',
    );

    expect(
      screen.getByText('Login target: ?next=%2Fapp%2Fsub%3Ftab%3Dinfo'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Protected Subpage')).not.toBeInTheDocument();
  });

  it('renders protected routes when authenticated', () => {
    renderProtectedRoute(makeAuthValue({ status: 'authenticated' }));

    expect(screen.getByText('Protected Dashboard')).toBeInTheDocument();
  });
});
