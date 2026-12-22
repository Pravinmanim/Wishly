import { type ReactNode, useEffect, useId, useState } from 'react';
import { useReducedMotion } from '../reveal/useReducedMotion.ts';
import { renderShareCardToPng } from './cardRenderer.ts';
import {
  INSTAGRAM_STORY_HINT,
  buildWhatsAppShareUrl,
  canShareCardFile,
  copyShareUrl,
  downloadCardBlob,
  shareCardImage,
} from './shareClient.ts';
import type { ShareCardSpec } from './types.ts';

export type ShareModalLifecycleEvent =
  'generated' | 'downloaded' | 'share_sheet_opened' | 'share_link_copied';

export interface ShareCardModalProps {
  open: boolean;
  spec: ShareCardSpec | null;
  title: string;
  shareText: string;
  shareUrl?: string;
  unavailableLinkMessage?: string;
  filename?: string;
  controls?: ReactNode;
  onClose: () => void;
  onEvent?: (eventName: ShareModalLifecycleEvent) => void;
  renderCard?: (spec: ShareCardSpec) => Promise<Blob>;
}

interface RenderedPreviewState {
  key: string;
  blob: Blob | null;
  previewUrl: string | null;
  error: string | null;
}

export function ShareCardModal({
  open,
  spec,
  title,
  shareText,
  shareUrl,
  unavailableLinkMessage,
  filename = 'wishly-share-card.png',
  controls,
  onClose,
  onEvent,
  renderCard = renderShareCardToPng,
}: ShareCardModalProps) {
  const titleId = useId();
  const reducedMotion = useReducedMotion();
  const specKey = open && spec ? JSON.stringify(spec) : '';

  const [rendered, setRendered] = useState<RenderedPreviewState>({
    key: '',
    blob: null,
    previewUrl: null,
    error: null,
  });
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!open || !spec) {
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    const currentKey = JSON.stringify(spec);

    void renderCard(spec)
      .then((blob) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setRendered({
          key: currentKey,
          blob,
          previewUrl: createdUrl,
          error: null,
        });
        onEvent?.('generated');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRendered({
          key: currentKey,
          blob: null,
          previewUrl: null,
          error:
            err instanceof Error ? err.message : 'Could not render share card.',
        });
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [onEvent, open, renderCard, spec]);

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

  if (!open) {
    return null;
  }

  const isCurrent = Boolean(spec) && rendered.key === specKey;
  const activeBlob = isCurrent ? rendered.blob : null;
  const activePreviewUrl = isCurrent ? rendered.previewUrl : null;
  const activeError = isCurrent ? rendered.error : null;
  const isRendering = !isCurrent;
  const supportsNativeFileShare = activeBlob
    ? canShareCardFile(activeBlob, filename)
    : false;

  const handleNativeShare = async () => {
    if (!activeBlob) return;
    const outcome = await shareCardImage({
      blob: activeBlob,
      filename,
      title,
      text: shareText,
      url: shareUrl,
    });
    if (outcome.status === 'share_sheet_opened') {
      setStatusMessage('Share sheet opened.');
      onEvent?.('share_sheet_opened');
    } else if (outcome.status === 'cancelled') {
      setStatusMessage('Share cancelled.');
    } else if (outcome.status === 'downloaded') {
      setStatusMessage('Image downloaded.');
      onEvent?.('downloaded');
    }
  };

  const handleDownload = () => {
    if (!activeBlob) return;
    downloadCardBlob(activeBlob, filename);
    setStatusMessage('Image downloaded.');
    onEvent?.('downloaded');
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      const outcome = await copyShareUrl(shareUrl);
      if (outcome.status === 'copied') {
        setStatusMessage('Link copied.');
        onEvent?.('share_link_copied');
      } else if (outcome.status === 'unsupported') {
        setStatusMessage(outcome.message);
      }
    } catch {
      setStatusMessage('Could not copy link.');
    }
  };

  const whatsappHref = buildWhatsAppShareUrl({
    text: shareText,
    url: shareUrl,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        className={`flex max-h-[92dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl border border-border-subtle bg-surface-elevated p-5 text-ink shadow-2xl ${
          reducedMotion ? '' : 'transition-opacity duration-200'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface"
          >
            Close
          </button>
        </div>

        <div className="mx-auto w-full max-w-[220px] shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface sm:max-w-[240px]">
          {!spec ? (
            <div
              role="status"
              className="flex aspect-[9/16] items-center justify-center p-4 text-center text-xs text-ink-muted"
            >
              Enter a valid message to preview your card.
            </div>
          ) : isRendering ? (
            <div
              role="status"
              className="flex aspect-[9/16] items-center justify-center text-xs text-ink-muted"
            >
              Creating 9:16 card...
            </div>
          ) : activeError ? (
            <div
              role="alert"
              className="flex aspect-[9/16] items-center justify-center p-4 text-center text-xs text-danger-ink"
            >
              {activeError}
            </div>
          ) : activePreviewUrl ? (
            <img
              src={activePreviewUrl}
              alt={`${title} 9:16 preview`}
              className="aspect-[9/16] w-full object-cover"
            />
          ) : null}
        </div>

        {controls ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3">
            {controls}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          {supportsNativeFileShare ? (
            <button
              type="button"
              disabled={!activeBlob}
              onClick={() => void handleNativeShare()}
              className="min-h-11 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-brand-ink transition hover:bg-brand-hover disabled:opacity-50"
            >
              Share card
            </button>
          ) : null}

          <button
            type="button"
            disabled={!activeBlob}
            onClick={handleDownload}
            className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 ${
              supportsNativeFileShare
                ? 'border border-border-subtle bg-surface text-ink hover:bg-surface-elevated'
                : 'bg-brand text-brand-ink hover:bg-brand-hover'
            }`}
          >
            Download PNG (1080×1920)
          </button>

          <div className="grid grid-cols-2 gap-2">
            {shareUrl ? (
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-elevated"
              >
                Copy link
              </button>
            ) : unavailableLinkMessage ? (
              <button
                type="button"
                disabled
                title={unavailableLinkMessage}
                className="min-h-10 cursor-not-allowed rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink-muted opacity-60"
              >
                Copy link
              </button>
            ) : null}

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setStatusMessage('WhatsApp share opened.')}
              className={`flex min-h-10 items-center justify-center rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-elevated ${
                shareUrl || unavailableLinkMessage ? '' : 'col-span-2'
              }`}
            >
              Share via WhatsApp
            </a>
          </div>

          {!shareUrl && unavailableLinkMessage ? (
            <p className="text-xs text-ink-muted">{unavailableLinkMessage}</p>
          ) : null}
        </div>

        <p className="text-xs text-ink-muted">{INSTAGRAM_STORY_HINT}</p>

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
