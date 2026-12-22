import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { trackEvent } from '../analytics/track.ts';
import { ReportSurpriseModal } from './ReportSurpriseModal.tsx';
import { RevealPlayer } from './RevealPlayer.tsx';
import {
  type PublicSurpriseResult,
  fetchPublicSurprise,
  isValidShareToken,
} from './publicApi.ts';

export default function PublicSurprisePage() {
  const { token } = useParams<{ token: string }>();
  const validToken = isValidShareToken(token);

  const [state, setState] = useState<{
    token: string;
    result: PublicSurpriseResult;
  } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    if (!validToken || !token) {
      return;
    }
    let cancelled = false;
    void fetchPublicSurprise(token).then((result) => {
      if (!cancelled) {
        setState({ token, result });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [token, validToken]);

  if (!validToken || !token) {
    return <UnavailableView />;
  }

  const activeResult = state && state.token === token ? state.result : null;

  if (!activeResult) {
    return (
      <main
        role="status"
        aria-live="polite"
        className="flex min-h-dvh items-center justify-center bg-surface px-4 text-sm text-ink-muted"
      >
        Unwrapping your surprise...
      </main>
    );
  }

  if (activeResult.status === 'unavailable') {
    return <UnavailableView />;
  }

  if (activeResult.status === 'error') {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-surface px-4 text-center text-ink">
        <div className="max-w-sm rounded-2xl border border-border-subtle bg-surface-elevated p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-ink">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{activeResult.message}</p>
          <Link
            to="/"
            className="mt-5 inline-flex rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-hover"
          >
            Go to Wishly
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="relative min-h-dvh">
      <RevealPlayer
        data={activeResult.data}
        showFooter={activeResult.showFooter}
        onEvent={(eventName) => {
          void trackEvent(eventName, { token });
        }}
      />
      <div className="fixed bottom-3 left-3 z-40">
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="rounded-full bg-black/45 px-3 py-1.5 text-[11px] font-medium text-white/75 backdrop-blur-sm transition hover:bg-black/65 hover:text-white"
        >
          Report this surprise
        </button>
      </div>
      <ReportSurpriseModal
        open={reportOpen}
        token={token}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}

function UnavailableView() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-4 text-center text-ink">
      <div className="max-w-md rounded-2xl border border-border-subtle bg-surface-elevated p-7 shadow-sm">
        <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
          Wishly
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
          Surprise unavailable
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          This surprise link is unavailable or has expired. Published links stay
          active for 30 days.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-brand-hover"
        >
          Create your own surprise
        </Link>
      </div>
    </main>
  );
}
