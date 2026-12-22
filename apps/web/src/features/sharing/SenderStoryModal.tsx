import { useEffect, useId, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase.ts';
import type { SurpriseMediaItem } from '../builder/schemas.ts';
import { useReducedMotion } from '../reveal/useReducedMotion.ts';
import { type SenderStoryEventName, recordShareEvent } from './analytics.ts';
import {
  type RenderShareCardOptions,
  renderShareCardToPng,
} from './cardRenderer.ts';
import {
  safePublicShareUrlSchema,
  senderStoryCardSpecSchema,
} from './schemas.ts';
import {
  canShareCardFile,
  copyShareUrl,
  downloadCardBlob,
  shareCardImage,
} from './shareClient.ts';
import {
  SHARE_THEMES,
  SHARE_THEME_KEYS,
  type ShareCardSpec,
  type ShareOccasion,
  type ShareThemeKey,
} from './types.ts';

export interface SenderStoryModalProps {
  open: boolean;
  occasion: ShareOccasion;
  defaultTheme: ShareThemeKey;
  recipientName: string;
  senderName: string;
  closingMessage: string;
  media: ReadonlyArray<SurpriseMediaItem>;
  publicShareUrl?: string;
  onClose: () => void;
  onEvent?: (eventName: SenderStoryEventName) => void;
  downloadPhoto?: (storagePath: string) => Promise<Blob>;
  renderCard?: (
    spec: ShareCardSpec,
    options?: RenderShareCardOptions,
  ) => Promise<Blob>;
}

interface RenderedStoryState {
  key: string;
  blob: Blob | null;
  previewUrl: string | null;
  error: string | null;
}

async function defaultDownloadPrivatePhoto(storagePath: string): Promise<Blob> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  const { data, error } = await supabase.storage
    .from('surprise-media')
    .download(storagePath);
  if (error || !data) {
    throw new Error(error?.message ?? 'Could not download selected photo.');
  }
  return data;
}

function buildDefaultHeadline(
  occasion: ShareOccasion,
  recipientName: string,
): string {
  const name = recipientName.trim() || 'Friend';
  return occasion === 'anniversary'
    ? `Happy Anniversary ${name}! ❤️`
    : `Happy Birthday ${name}! ❤️`;
}

function buildDefaultMessage(closingMessage: string): string {
  const trimmed = closingMessage.trim();
  return (
    trimmed ||
    'May your life always be filled with happiness, love and beautiful memories.'
  );
}

function buildDefaultSignature(senderName: string): string {
  return `With Love, ${senderName.trim() || 'You'}`;
}

export function SenderStoryModal({
  open,
  occasion,
  defaultTheme,
  recipientName,
  senderName,
  closingMessage,
  media,
  publicShareUrl,
  onClose,
  onEvent,
  downloadPhoto = defaultDownloadPrivatePhoto,
  renderCard = renderShareCardToPng,
}: SenderStoryModalProps) {
  const titleId = useId();
  const reducedMotion = useReducedMotion();

  const [theme, setTheme] = useState<ShareThemeKey>(defaultTheme);
  const [headline, setHeadline] = useState(() =>
    buildDefaultHeadline(occasion, recipientName),
  );
  const [message, setMessage] = useState(() =>
    buildDefaultMessage(closingMessage),
  );
  const [signature, setSignature] = useState(() =>
    buildDefaultSignature(senderName),
  );
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [photoWarning, setPhotoWarning] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [rendered, setRendered] = useState<RenderedStoryState>({
    key: '',
    blob: null,
    previewUrl: null,
    error: null,
  });

  const selectedPhoto = useMemo(
    () => media.find((m) => m.id === selectedPhotoId) ?? null,
    [media, selectedPhotoId],
  );

  const validation = useMemo(() => {
    return senderStoryCardSpecSchema.safeParse({
      kind: 'sender-story',
      theme,
      occasion,
      headline,
      message,
      signature,
      hasPhoto: Boolean(selectedPhoto),
    });
  }, [headline, message, occasion, selectedPhoto, signature, theme]);

  const validSpec = validation.success ? validation.data : null;
  const specKey =
    open && validSpec
      ? `${JSON.stringify(validSpec)}::${selectedPhoto?.storage_path ?? ''}`
      : '';

  useEffect(() => {
    if (!open) return;
    recordShareEvent('story_preview_opened');
    onEvent?.('story_preview_opened');
  }, [onEvent, open]);

  useEffect(() => {
    if (!open || !validSpec) {
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    const currentKey = `${JSON.stringify(validSpec)}::${selectedPhoto?.storage_path ?? ''}`;

    const run = async () => {
      let photoBlob: Blob | null = null;
      let specToRender = validSpec;

      if (selectedPhoto) {
        try {
          photoBlob = await downloadPhoto(selectedPhoto.storage_path);
          if (!cancelled) {
            setPhotoWarning(null);
          }
        } catch {
          photoBlob = null;
          specToRender = { ...validSpec, hasPhoto: false };
          if (!cancelled) {
            setPhotoWarning(
              'Could not load the selected photo. Rendering greeting card without a photo.',
            );
          }
        }
      } else if (!cancelled) {
        setPhotoWarning(null);
      }

      const blob = await renderCard(specToRender, { photoBlob });
      if (cancelled) return;

      createdUrl = URL.createObjectURL(blob);
      setRendered({
        key: currentKey,
        blob,
        previewUrl: createdUrl,
        error: null,
      });
      recordShareEvent('story_card_generated');
      onEvent?.('story_card_generated');
    };

    void run().catch((err: unknown) => {
      if (cancelled) return;
      setRendered({
        key: currentKey,
        blob: null,
        previewUrl: null,
        error:
          err instanceof Error ? err.message : 'Could not generate story card.',
      });
    });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [downloadPhoto, onEvent, open, renderCard, selectedPhoto, validSpec]);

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

  const validShareUrl = useMemo(() => {
    if (!publicShareUrl) return undefined;
    const parsed = safePublicShareUrlSchema.safeParse(publicShareUrl);
    return parsed.success ? parsed.data : undefined;
  }, [publicShareUrl]);

  if (!open) {
    return null;
  }

  const isCurrent = Boolean(validSpec) && rendered.key === specKey;
  const activeBlob = isCurrent ? rendered.blob : null;
  const activePreviewUrl = isCurrent ? rendered.previewUrl : null;
  const activeError = isCurrent ? rendered.error : null;
  const isRendering = Boolean(validSpec) && !isCurrent;
  const filename = `wishly-${occasion}-story.png`;
  const validationMessage = validation.success
    ? null
    : (validation.error.issues[0]?.message ?? 'Please check card text.');

  const emit = (eventName: SenderStoryEventName) => {
    recordShareEvent(eventName);
    onEvent?.(eventName);
  };

  const handleCopySurpriseLink = async () => {
    if (!validShareUrl) return;
    try {
      const outcome = await copyShareUrl(validShareUrl);
      if (outcome.status === 'copied') {
        emit('surprise_link_copied');
        setStatusMessage('Surprise link copied.');
      } else if (outcome.status === 'unsupported') {
        setStatusMessage(outcome.message);
      }
    } catch {
      setStatusMessage('Could not copy surprise link.');
    }
  };

  const handleDownload = () => {
    if (!activeBlob) return;
    downloadCardBlob(activeBlob, filename);
    emit('story_card_downloaded');
    setStatusMessage('Story PNG downloaded (1080×1920).');
  };

  const handleInstagramShare = async () => {
    if (!activeBlob) return;
    const supportsFileShare = canShareCardFile(activeBlob, filename);
    if (supportsFileShare) {
      const outcome = await shareCardImage({
        blob: activeBlob,
        filename,
        title: headline,
        text: `${headline} — Made with Wishly`,
      });
      if (outcome.status === 'share_sheet_opened') {
        emit('instagram_share_sheet_opened');
        setStatusMessage(
          'Share sheet opened — select Instagram Story to finish posting.',
        );
        return;
      }
      if (outcome.status === 'cancelled') {
        setStatusMessage('Share cancelled.');
        return;
      }
    } else {
      downloadCardBlob(activeBlob, filename);
    }
    emit('story_card_downloaded');
    setStatusMessage(
      'Story PNG downloaded — open Instagram -> Your Story and select the saved image.',
    );
  };

  const handleWhatsAppStatusShare = async () => {
    if (!activeBlob) return;
    const supportsFileShare = canShareCardFile(activeBlob, filename);
    if (supportsFileShare) {
      const outcome = await shareCardImage({
        blob: activeBlob,
        filename,
        title: headline,
        text: `${headline} — Made with Wishly`,
      });
      if (outcome.status === 'share_sheet_opened') {
        emit('whatsapp_share_started');
        setStatusMessage(
          'Share sheet opened — select WhatsApp -> My Status to finish posting.',
        );
        return;
      }
      if (outcome.status === 'cancelled') {
        setStatusMessage('Share cancelled.');
        return;
      }
    } else {
      downloadCardBlob(activeBlob, filename);
    }
    emit('whatsapp_share_started');
    emit('story_card_downloaded');
    setStatusMessage(
      'Story PNG downloaded — open WhatsApp -> Updates / Status -> My Status and upload the saved image.',
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        className={`flex max-h-[92dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl border border-border-subtle bg-surface-elevated p-5 text-ink shadow-2xl ${
          reducedMotion ? '' : 'transition-opacity duration-200'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              Create Story Card
            </h2>
            <p className="text-xs text-ink-muted">
              Export a 9:16 greeting card for Instagram Story or WhatsApp
              Status.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface"
          >
            Close
          </button>
        </div>

        <div className="mx-auto w-full max-w-[220px] shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface sm:max-w-[240px]">
          {!validSpec ? (
            <div
              role="status"
              className="flex aspect-[9/16] items-center justify-center p-4 text-center text-xs text-ink-muted"
            >
              Enter valid greeting text to preview your card.
            </div>
          ) : isRendering ? (
            <div
              role="status"
              className="flex aspect-[9/16] items-center justify-center text-xs text-ink-muted"
            >
              Creating 9:16 Story card...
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
              alt="Story card 9:16 preview"
              className="aspect-[9/16] w-full object-cover"
            />
          ) : null}
        </div>

        {photoWarning ? (
          <div
            role="status"
            className="rounded-lg border border-notice-border bg-notice-surface px-3 py-2 text-xs text-notice-ink"
          >
            {photoWarning}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-ink">Card theme</span>
            <div className="flex gap-2">
              {SHARE_THEME_KEYS.map((key) => {
                const active = theme === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(key)}
                    className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-brand bg-brand text-brand-ink'
                        : 'border-border-subtle bg-surface-elevated text-ink hover:border-brand/60'
                    }`}
                  >
                    {SHARE_THEMES[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          {media.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">
                Photo on card (optional)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={selectedPhotoId === null}
                  onClick={() => setSelectedPhotoId(null)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    selectedPhotoId === null
                      ? 'border-brand bg-brand text-brand-ink'
                      : 'border-border-subtle bg-surface-elevated text-ink'
                  }`}
                >
                  No photo
                </button>
                {media.map((item, idx) => {
                  const selected = selectedPhotoId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedPhotoId(item.id)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        selected
                          ? 'border-brand bg-brand text-brand-ink'
                          : 'border-border-subtle bg-surface-elevated text-ink'
                      }`}
                    >
                      {item.signedUrl ? (
                        <img
                          src={item.signedUrl}
                          alt=""
                          className="h-5 w-5 rounded object-cover"
                        />
                      ) : null}
                      <span>Photo {idx + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <label
              htmlFor="sender-story-headline"
              className="flex items-center justify-between text-xs font-medium text-ink"
            >
              <span>Greeting headline</span>
              <span className="font-normal text-ink-muted">
                {headline.length}/80
              </span>
            </label>
            <input
              id="sender-story-headline"
              name="story_headline"
              type="text"
              maxLength={80}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="rounded-lg border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink outline-none focus:border-brand"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="sender-story-message"
              className="flex items-center justify-between text-xs font-medium text-ink"
            >
              <span>Short wish (separate from private letter)</span>
              <span className="font-normal text-ink-muted">
                {message.length}/180
              </span>
            </label>
            <textarea
              id="sender-story-message"
              name="story_message"
              rows={2}
              maxLength={180}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="rounded-lg border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink outline-none focus:border-brand"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="sender-story-signature"
              className="flex items-center justify-between text-xs font-medium text-ink"
            >
              <span>Signature</span>
              <span className="font-normal text-ink-muted">
                {signature.length}/60
              </span>
            </label>
            <input
              id="sender-story-signature"
              name="story_signature"
              type="text"
              maxLength={60}
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              className="rounded-lg border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink outline-none focus:border-brand"
            />
          </div>

          {validationMessage ? (
            <p className="text-[11px] text-danger-ink">{validationMessage}</p>
          ) : null}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={!activeBlob}
            onClick={() => void handleInstagramShare()}
            className="min-h-11 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-brand-ink transition hover:bg-brand-hover disabled:opacity-50"
          >
            Share to Instagram Story
          </button>

          <button
            type="button"
            disabled={!activeBlob}
            onClick={() => void handleWhatsAppStatusShare()}
            className="min-h-11 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-brand-ink transition hover:bg-brand-hover disabled:opacity-50"
          >
            Share to WhatsApp Status
          </button>

          <button
            type="button"
            disabled={!activeBlob}
            onClick={handleDownload}
            className="min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-elevated disabled:opacity-50"
          >
            Download Story
          </button>

          {validShareUrl ? (
            <button
              type="button"
              onClick={() => void handleCopySurpriseLink()}
              className="min-h-10 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-elevated"
            >
              Copy Surprise Link
            </button>
          ) : (
            <button
              type="button"
              disabled
              title="Available after publishing is implemented."
              className="min-h-10 cursor-not-allowed rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink-muted opacity-60"
            >
              Copy Surprise Link
            </button>
          )}
        </div>

        <p className="text-xs text-ink-muted">
          {validShareUrl
            ? 'Surprise link ready to copy. Exported card CTA directs viewers to Wishly (/).'
            : 'Surprise link copying: Available after publishing or republishing. Exported card CTA directs viewers to Wishly (/).'}
        </p>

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
