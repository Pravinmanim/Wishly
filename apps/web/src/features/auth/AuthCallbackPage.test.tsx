import { StrictMode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_NEXT_STORAGE_KEY } from './types.ts';

const exchangeCodeForSessionMock = vi.fn();

vi.mock('../../lib/supabase.ts', () => ({
  supabase: {
    auth: {
      exchangeCodeForSession: (...args: unknown[]) =>
        exchangeCodeForSessionMock(...args),
    },
  },
  supabaseConfigError: null,
}));

import { AuthCallbackPage } from './AuthCallbackPage.tsx';

function renderCallback(useStrictMode = false) {
  const tree = (
    <MemoryRouter initialEntries={['/auth/callback']}>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/app" element={<div>Arrived Dashboard</div>} />
        <Route path="/app/next" element={<div>Arrived Next</div>} />
        <Route path="/login" element={<div>Back Login</div>} />
      </Routes>
    </MemoryRouter>
  );

  return render(useStrictMode ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('AuthCallbackPage', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    exchangeCodeForSessionMock.mockReset();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/auth/callback');
  });

  it('exchanges PKCE code only once under StrictMode and strips query params immediately', async () => {
    window.history.replaceState({}, '', '/auth/callback?code=pkce-code-123');
    window.sessionStorage.setItem(AUTH_NEXT_STORAGE_KEY, '/app/next');

    let resolveExchange!: (value: {
      data: { session: { user: { id: string } } };
      error: null;
    }) => void;
    const pendingExchange = new Promise<{
      data: { session: { user: { id: string } } };
      error: null;
    }>((resolve) => {
      resolveExchange = resolve;
    });

    exchangeCodeForSessionMock.mockReturnValue(pendingExchange);

    renderCallback(true);

    // Must be stripped synchronously in the effect while exchange is still pending.
    expect(window.location.search).toBe('');
    expect(exchangeCodeForSessionMock).toHaveBeenCalledTimes(1);
    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith('pkce-code-123');
    expect(screen.getByText('Finishing sign-in...')).toBeInTheDocument();

    resolveExchange({
      data: { session: { user: { id: 'user-1' } } },
      error: null,
    });

    expect(await screen.findByText('Arrived Next')).toBeInTheDocument();
    expect(exchangeCodeForSessionMock).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem(AUTH_NEXT_STORAGE_KEY)).toBeNull();
  });

  it('rejects unsafe stored redirect paths and falls back to /app', async () => {
    window.history.replaceState({}, '', '/auth/callback?code=pkce-code-safe');
    window.sessionStorage.setItem(
      AUTH_NEXT_STORAGE_KEY,
      'https://evil.example/steal',
    );

    exchangeCodeForSessionMock.mockResolvedValue({
      data: { session: { user: { id: 'user-1' } } },
      error: null,
    });

    renderCallback();

    expect(await screen.findByText('Arrived Dashboard')).toBeInTheDocument();
    expect(window.location.search).toBe('');
  });

  it('maps OAuth error params safely without echoing raw descriptions', async () => {
    window.history.replaceState(
      {},
      '',
      '/auth/callback?error=access_denied&error_description=untrusted_raw_text',
    );

    renderCallback();

    expect(
      await screen.findByText(
        'Sign-in was cancelled. You can try again whenever you are ready.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/untrusted_raw_text/)).not.toBeInTheDocument();
    expect(exchangeCodeForSessionMock).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });

  it('shows a friendly error when no authorization code is returned', async () => {
    renderCallback();

    await waitFor(() => {
      expect(
        screen.getByText(
          'No sign-in verification code was returned. Please start sign-in again.',
        ),
      ).toBeInTheDocument();
    });
    expect(exchangeCodeForSessionMock).not.toHaveBeenCalled();
  });
});
