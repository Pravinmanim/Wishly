import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';
import {
  AuthContext,
  type AuthContextValue,
} from './features/auth/auth-context.ts';

function makeAuthValue(
  overrides?: Partial<AuthContextValue>,
): AuthContextValue {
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

function renderAppAt(path: string, authOverrides?: Partial<AuthContextValue>) {
  return render(
    <AuthContext.Provider value={makeAuthValue(authOverrides)}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('App', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the home page with launch-policy wording', () => {
    renderAppAt('/');

    expect(screen.getByRole('heading', { name: 'Wishly' })).toBeInTheDocument();
    expect(screen.getByText('Free during launch')).toBeInTheDocument();
    expect(document.body.textContent ?? '').not.toMatch(
      /free forever|always free|lifetime free|unlimited/i,
    );
  });

  it('renders final privacy and terms pages', () => {
    const { unmount } = renderAppAt('/privacy');
    expect(
      screen.getByRole('heading', { name: 'Privacy Policy' }),
    ).toBeInTheDocument();
    expect(document.body.textContent ?? '').toMatch(
      /without storing IP addresses/i,
    );
    expect(document.body.textContent ?? '').not.toMatch(
      /Draft — for review before public launch/i,
    );
    unmount();

    renderAppAt('/terms');
    expect(
      screen.getByRole('heading', { name: 'Terms of Use' }),
    ).toBeInTheDocument();
    expect(document.body.textContent ?? '').toMatch(/free during launch/i);
    expect(document.body.textContent ?? '').toMatch(/30 days/i);
    expect(document.body.textContent ?? '').toMatch(/60 days/i);
    expect(document.body.textContent ?? '').not.toMatch(
      /free forever|always free|lifetime free|unlimited/i,
    );
  });

  it('renders a link to the demo surprise on the home page', () => {
    renderAppAt('/');

    const demoLink = screen.getByRole('link', {
      name: 'Preview demo surprise',
    });
    expect(demoLink).toHaveAttribute('href', '/demo');
  });

  it('renders a 404 page for unknown routes', () => {
    renderAppAt('/unknown-route');

    expect(
      screen.getByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument();
  });
});
