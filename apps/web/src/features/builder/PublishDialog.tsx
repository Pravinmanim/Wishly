import { useEffect, useId, useState } from 'react';
import { MysteryCardModal } from '../sharing/MysteryCardModal.tsx';
import { buildWhatsAppShareUrl, copyShareUrl } from '../sharing/shareClient.ts';

export interface PublishDialogProps {
  open: boolean;
  shareUrl: string | null;
  expiresAt: string | null;
  recipientName: string;
  interestedFeatures?: ReadonlyArray<string>;
  recordingFeature?: string | null;
  onClose: () => void;
  onCreateStoryCard: (shareUrl: string) => void;
  onRecordInterest?: (featureKey: 'longer_link' | 'remove_footer') => void;
}

export function PublishDialog({
  open,
  shareUrl,
  expiresAt,
  recipientName,
  interestedFeatures = [],
  recordingFeature = null,
  onClose,
  onCreateStoryCard,
  onRecordInterest,
}: PublishDialogProps) {
  const titleId = useId();
  const inputId = useId();
  const [statusMessage, setStatusMessage] = useState('');
  const [mysteryOpen, setMysteryOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, open]);

  if (!open || !shareUrl) {
    return null;
  }

  const formattedExpiry = expiresAt
    ? new Date(expiresAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '30 days';

  const whatsappHref = buildWhatsAppShareUrl({
    text: `I made a Wishly surprise for you, ${recipientName}! Open it here:`,
    url: shareUrl,
  });

  const handleCopy = async () => {
    try {
      const outcome = await copyShareUrl(shareUrl);
      if (outcome.status === 'copied') {
        setStatusMessage('Surprise link copied.');
      } else if (outcome.status === 'unsupported') {
        setStatusMessage(outcome.message);
      }
    } catch {
      setStatusMessage('Could not copy link.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-elevated p-5 text-ink shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            Surprise published!
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface"
          >
            Close
          </button>
        </div>

        <p className="text-xs text-ink-muted">
          Active until <strong className="text-ink">{formattedExpiry}</strong>.
          Copy this link now — for security, Wishly stores only a hash and
          cannot display this exact link again unless you republish to create a
          new one.
        </p>

        {onRecordInterest ? (
          <div className="flex flex-col gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-xs">
            {interestedFeatures.includes('longer_link') ? (
              <p className="text-ink-muted">
                Thanks! No payment needed. You told us you are interested in
                longer-lasting links.
              </p>
            ) : (
              <button
                type="button"
                disabled={recordingFeature === 'longer_link'}
                onClick={() => onRecordInterest('longer_link')}
                className="self-start font-medium text-brand underline hover:text-brand-hover disabled:opacity-60"
              >
                {recordingFeature === 'longer_link'
                  ? 'Saving...'
                  : 'Need it to last longer? Tell us.'}
              </button>
            )}

            {interestedFeatures.includes('remove_footer') ? (
              <p className="text-ink-muted">
                Thanks! No payment needed. You told us you are interested in
                removing the footer.
              </p>
            ) : (
              <button
                type="button"
                disabled={recordingFeature === 'remove_footer'}
                onClick={() => onRecordInterest('remove_footer')}
                className="self-start font-medium text-brand underline hover:text-brand-hover disabled:opacity-60"
              >
                {recordingFeature === 'remove_footer'
                  ? 'Saving...'
                  : 'Remove the Made with Wishly footer? Tell us.'}
              </button>
            )}
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={inputId} className="text-xs font-medium text-ink">
            Shareable surprise link
          </label>
          <input
            id={inputId}
            name="published_share_url"
            type="text"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.target.select()}
            className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-10 rounded-lg bg-brand px-4 py-2 text-xs font-medium text-brand-ink transition hover:bg-brand-hover"
          >
            Copy surprise link
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-10 items-center justify-center rounded-lg border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-surface-elevated"
          >
            Send via WhatsApp
          </a>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onCreateStoryCard(shareUrl)}
            className="min-h-10 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-surface-elevated"
          >
            Create Story Card with link
          </button>

          <button
            type="button"
            onClick={() => setMysteryOpen(true)}
            className="min-h-10 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-xs font-medium text-ink hover:bg-surface-elevated"
          >
            Guess Who Mystery Card
          </button>
        </div>

        <MysteryCardModal
          open={mysteryOpen}
          publicShareUrl={shareUrl}
          onClose={() => setMysteryOpen(false)}
        />

        <p
          role="status"
          aria-live="polite"
          className="min-h-4 text-xs font-medium text-brand"
        >
          {statusMessage}
        </p>
      </div>
    </div>
  );
}
