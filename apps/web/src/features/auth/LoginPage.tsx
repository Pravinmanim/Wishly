import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { getSafeRedirectPath } from './safeRedirect.ts';
import { AUTH_ERROR_MESSAGES, type AuthErrorCode } from './types.ts';
import { useAuth } from './useAuth.ts';

export function LoginPage() {
  const { status, configError, signInWithGoogle } = useAuth();
  const [searchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  const nextPath = getSafeRedirectPath(searchParams.get('next'));

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto w-full max-w-md px-4 py-16 text-center text-sm text-ink-muted"
      >
        Checking your session...
      </div>
    );
  }

  if (status === 'authenticated') {
    return <Navigate to={nextPath} replace />;
  }

  const handleGoogleSignIn = async () => {
    setErrorCode(null);
    setIsSubmitting(true);
    const result = await signInWithGoogle(nextPath);
    if (result) {
      setErrorCode(result);
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-14">
      <div className="rounded-xl border border-border-subtle bg-surface-elevated p-6 shadow-xs">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Sign in to Wishly
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Wishly is free during launch. Continue with your Google account to
          access your dashboard.
        </p>

        {configError ? (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-notice-border bg-notice-surface p-3 text-sm text-notice-ink"
          >
            <p className="font-medium">Setup pending</p>
            <p className="mt-1">{configError}</p>
          </div>
        ) : null}

        {errorCode ? (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-danger-border bg-danger-surface p-3 text-sm text-danger-ink"
          >
            {AUTH_ERROR_MESSAGES[errorCode]}
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={isSubmitting || Boolean(configError)}
          className="mt-6 flex w-full items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Redirecting to Google...' : 'Continue with Google'}
        </button>

        <p className="mt-4 text-center text-xs text-ink-muted">
          By continuing, you agree to our{' '}
          <Link to="/terms" className="underline hover:text-ink">
            Terms
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="underline hover:text-ink">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
