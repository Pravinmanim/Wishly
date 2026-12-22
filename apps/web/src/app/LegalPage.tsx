interface LegalPageProps {
  kind: 'privacy' | 'terms';
}

export function LegalPage({ kind }: LegalPageProps) {
  if (kind === 'privacy') {
    return (
      <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-12 text-sm leading-6 text-ink-muted">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Privacy Policy
        </h1>

        <p>
          Wishly is free during launch. We collect only the minimum information
          needed to operate the service safely and improve the product.
        </p>

        <h2 className="text-base font-semibold text-ink">
          Account &amp; Surprise Content
        </h2>
        <p>
          When you sign in with Google through Supabase Auth, we store your
          basic profile details (display name and account identifier) so you can
          create and manage surprises. Uploaded photos are compressed in your
          browser and stored in a private bucket accessible only to you and,
          while published, through short-lived signed URLs for recipients who
          open your share link.
        </p>

        <h2 className="text-base font-semibold text-ink">AI Wish Generation</h2>
        <p>
          When you use &ldquo;Write with AI&rdquo;, your selected relationship,
          occasion, tone, names, and optional detail are sent to an AI provider
          to draft a wish. We log aggregate usage and token counts for daily
          limits, and do not store your prompt details or generated text in the
          usage log.
        </p>

        <h2 className="text-base font-semibold text-ink">
          Analytics Without IP Storage
        </h2>
        <p>
          We count basic funnel visits and reveal interactions using a random
          browser identifier stored locally, without storing IP addresses. Share
          links are stored only as one-way SHA-256 hashes.
        </p>

        <h2 className="text-base font-semibold text-ink">
          Permissions &amp; Deletion
        </h2>
        <p>
          Do not upload or share photos of other people without their
          permission. Published links expire automatically after 30 days, and
          unpublished drafts inactive for 60 days may be deleted along with
          their uploaded photos.
        </p>
      </article>
    );
  }

  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-12 text-sm leading-6 text-ink-muted">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        Terms of Use
      </h1>

      <p>
        Wishly is free during launch. We may add paid options, change limits, or
        end the free launch in future. If we start charging for something that
        is free today, we will tell users beforehand.
      </p>

      <h2 className="text-base font-semibold text-ink">
        Limits &amp; Link Expiry
      </h2>
      <p>
        Standard launch limits apply: up to 5 photos per surprise, up to 10
        surprises created per day, and up to 5 AI wish generations per day.
        Published surprise links expire 30 days after publishing. Drafts and
        unpublished surprises not edited for 60 days may be deleted along with
        their uploaded photos.
      </p>

      <h2 className="text-base font-semibold text-ink">
        Acceptable Use &amp; Reporting
      </h2>
      <p>
        By using Wishly, you agree to use it respectfully and lawfully, and to
        have permission before uploading photos of other people. Recipients can
        report abusive, harmful, or unauthorized surprises using the
        &ldquo;Report this surprise&rdquo; option on any shared link, and we may
        disable reported surprises.
      </p>
    </article>
  );
}
