import { useAuth } from '../features/auth/useAuth.ts';

export function DashboardPage() {
  const { profileState, refreshProfile } = useAuth();

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12">
      <div className="rounded-xl border border-border-subtle bg-surface-elevated p-6 shadow-xs">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          You are signed in with Google. Surprise creation tools will be added
          in upcoming phases.
        </p>

        {profileState.status === 'loading' || profileState.status === 'idle' ? (
          <div
            role="status"
            className="mt-6 h-5 w-48 animate-pulse rounded bg-border-subtle"
          />
        ) : null}

        {profileState.status === 'loaded' ? (
          <dl className="mt-6 grid gap-3 border-t border-border-subtle pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted">Display name</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {profileState.profile.display_name}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Account status</dt>
              <dd className="mt-0.5 font-medium text-ink">Active</dd>
            </div>
          </dl>
        ) : null}

        {profileState.status === 'pending_db' ||
        profileState.status === 'missing' ? (
          <div
            role="status"
            className="mt-6 rounded-lg border border-notice-border bg-notice-surface p-4 text-sm text-notice-ink"
          >
            <p className="font-medium">Profile setup pending</p>
            <p className="mt-1">{profileState.message}</p>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="mt-3 font-medium underline hover:opacity-80"
            >
              Retry loading profile
            </button>
          </div>
        ) : null}

        {profileState.status === 'error' ? (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-danger-border bg-danger-surface p-4 text-sm text-danger-ink"
          >
            <p className="font-medium">Profile unavailable</p>
            <p className="mt-1">{profileState.message}</p>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="mt-3 font-medium underline hover:opacity-80"
            >
              Retry
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
