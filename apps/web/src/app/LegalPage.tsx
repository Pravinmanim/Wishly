interface LegalPageProps {
  kind: 'privacy' | 'terms';
}

export function LegalPage({ kind }: LegalPageProps) {
  if (kind === 'privacy') {
    return (
      <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-12 text-sm leading-6 text-ink-muted">
        <div className="rounded-lg border border-notice-border bg-notice-surface px-4 py-2.5 text-xs text-notice-ink">
          Draft — for review before public launch.
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Privacy Policy
        </h1>

        <p>
          During Phase 1, Wishly uses Google sign-in through Supabase Auth to
          authenticate your account. We request only basic profile details
          (name, email address, and Google account identifier) needed to sign
          you in and display your account name on your dashboard.
        </p>

        <p>
          Wishly is free during launch. This draft policy covers only features
          implemented today and will be updated before additional features such
          as photo uploads, AI wish generation, sharing links, or analytics are
          launched.
        </p>

        <p>
          Do not upload or share photos of other people without their permission
          once upload features become available.
        </p>
      </article>
    );
  }

  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-12 text-sm leading-6 text-ink-muted">
      <div className="rounded-lg border border-notice-border bg-notice-surface px-4 py-2.5 text-xs text-notice-ink">
        Draft — for review before public launch.
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        Terms of Use
      </h1>

      <p>
        Wishly is free during launch. We may add paid options, change limits, or
        end the free launch in future. If we start charging for something that
        is free today, we will tell users beforehand.
      </p>

      <p>
        Published surprise links expire 30 days after publishing, and photo
        limits apply (up to 5 photos per surprise). Unpublished drafts and
        unpublished surprises that remain inactive for 60 days may be
        automatically deleted along with their uploaded photos.
      </p>

      <p>
        By using Wishly, you agree to use it respectfully and lawfully, and to
        have permission before uploading photos of other people once upload
        features are available.
      </p>
    </article>
  );
}
