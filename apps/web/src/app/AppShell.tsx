import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router';
import {
  AUTH_ERROR_MESSAGES,
  type AuthErrorCode,
} from '../features/auth/types.ts';
import { useAuth } from '../features/auth/useAuth.ts';

export function AppShell() {
  const { status, profileState, signOut } = useAuth();
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState<AuthErrorCode | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSignOutError(null);
    setIsSigningOut(true);
    const error = await signOut();
    setIsSigningOut(false);
    if (error) {
      setSignOutError(error);
      return;
    }
    void navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="border-b border-border-subtle bg-surface-elevated">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/"
            className="text-lg font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Wishly
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-3 text-sm">
            {status === 'authenticated' ? (
              <>
                <Link
                  to="/app"
                  className="font-medium text-ink-muted hover:text-ink"
                >
                  Dashboard
                </Link>
                {profileState.status === 'loaded' ? (
                  <span className="hidden max-w-40 truncate text-ink-muted sm:inline">
                    {profileState.profile.display_name}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={isSigningOut}
                  className="rounded-md border border-border-subtle px-3 py-1.5 font-medium text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
                >
                  {isSigningOut ? 'Signing out...' : 'Sign out'}
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="rounded-md bg-accent px-3 py-1.5 font-medium text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>

      {signOutError ? (
        <div
          role="alert"
          className="mx-auto mt-4 w-full max-w-5xl px-4 text-sm text-danger-ink"
        >
          <div className="rounded-lg border border-danger-border bg-danger-surface px-4 py-2">
            {AUTH_ERROR_MESSAGES[signOutError]}
          </div>
        </div>
      ) : null}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border-subtle bg-surface-elevated">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-ink-muted">
          <span>Wishly — Free during launch</span>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-ink">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-ink">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
