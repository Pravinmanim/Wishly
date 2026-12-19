import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        Page not found
      </h1>
      <p className="text-sm text-ink-muted">
        The page you requested does not exist.
      </p>
      <Link
        to="/"
        className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Go home
      </Link>
    </section>
  );
}
