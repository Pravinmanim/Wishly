import { useEffect } from 'react';
import { Link } from 'react-router';
import { trackEvent } from '../features/analytics/track.ts';
import { useAuth } from '../features/auth/useAuth.ts';

export function HomePage() {
  const { status } = useAuth();

  useEffect(() => {
    void trackEvent('landing_viewed');
  }, []);

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col items-start gap-6 px-4 py-16">
      <span className="rounded-full border border-border-subtle bg-surface-elevated px-3 py-1 text-xs font-medium text-ink-muted">
        Free during launch
      </span>

      <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Wishly
      </h1>

      <p className="max-w-xl text-base text-ink-muted">
        Create and share thoughtful personal surprises in a browser link. Wishly
        is free for early users during launch. Standard limits apply once
        creation features are rolled out (5 photos per surprise, links last 30
        days).
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={status === 'authenticated' ? '/app' : '/login'}
          className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {status === 'authenticated'
            ? 'Open dashboard'
            : 'Sign in with Google'}
        </Link>
        <Link
          to="/demo"
          className="rounded-lg border border-border-subtle bg-surface-elevated px-5 py-2.5 text-sm font-medium text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Preview demo surprise
        </Link>
      </div>
    </section>
  );
}
