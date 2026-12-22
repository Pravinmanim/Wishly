import { type ChangeEvent, useId } from 'react';
import type { UploadQueueItem } from '../photoUpload.ts';
import type { SurpriseMediaItem } from '../schemas.ts';

interface StepPhotosProps {
  surpriseId: string | null;
  media: ReadonlyArray<SurpriseMediaItem>;
  uploadQueue: ReadonlyArray<UploadQueueItem>;
  maxPhotos: number;
  disabled: boolean;
  interestedInMorePhotos: boolean;
  isRecordingInterest: boolean;
  onSelectFiles: (files: File[]) => void;
  onUpdateMeta: (
    mediaId: string,
    patch: { alt_text: string; caption: string; sort_order: number },
  ) => void;
  onMovePhoto: (index: number, direction: -1 | 1) => void;
  onDeletePhoto: (item: SurpriseMediaItem) => void;
  onRequestMorePhotos: () => void;
}

export function StepPhotos({
  surpriseId,
  media,
  uploadQueue,
  maxPhotos,
  disabled,
  interestedInMorePhotos,
  isRecordingInterest,
  onSelectFiles,
  onUpdateMeta,
  onMovePhoto,
  onDeletePhoto,
  onRequestMorePhotos,
}: StepPhotosProps) {
  const inputId = useId();
  const activeUploads = uploadQueue.filter(
    (item) => item.status !== 'done' && item.status !== 'error',
  ).length;
  const remaining = Math.max(0, maxPhotos - media.length);
  const canUpload = Boolean(surpriseId) && !disabled && remaining > 0;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (selected.length > 0) {
      onSelectFiles(selected);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            Add photos (optional)
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Up to {maxPhotos} photos ({media.length}/{maxPhotos} added). Photos
            are compressed on your device and stored privately.
          </p>
        </div>

        <label
          htmlFor={inputId}
          className={`inline-flex min-h-10 cursor-pointer items-center rounded-lg px-4 py-2 text-sm font-medium transition ${
            canUpload
              ? 'bg-brand text-brand-ink hover:opacity-90'
              : 'cursor-not-allowed border border-border-subtle bg-surface text-ink-muted opacity-60'
          }`}
        >
          {activeUploads > 0
            ? `Uploading (${activeUploads})...`
            : remaining === 0
              ? 'Photo limit reached'
              : 'Choose photos'}
          <input
            id={inputId}
            name="photos"
            type="file"
            accept="image/*"
            multiple
            disabled={!canUpload}
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>

      {!surpriseId ? (
        <p className="rounded-lg border border-notice-border bg-notice-surface px-4 py-3 text-sm text-notice-ink">
          Save Step 1 details first before uploading photos.
        </p>
      ) : null}

      {uploadQueue.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label="Upload queue">
          {uploadQueue.map((item) => (
            <li
              key={item.localId}
              className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5 overflow-hidden">
                <img
                  src={item.previewUrl}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded object-cover"
                />
                <span className="truncate font-medium text-ink">
                  {item.fileName}
                </span>
              </div>
              <span
                className={
                  item.status === 'error'
                    ? 'text-danger-ink'
                    : item.status === 'done'
                      ? 'text-ink-muted'
                      : 'text-brand'
                }
              >
                {item.status === 'error'
                  ? (item.error ?? 'Failed')
                  : item.status === 'done'
                    ? 'Uploaded'
                    : `${item.status}...`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {media.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-subtle bg-surface px-4 py-8 text-center text-sm text-ink-muted">
          No photos yet. You can skip photos and still create a great surprise.
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {media.map((item, idx) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3 sm:flex-row sm:items-start"
            >
              {item.signedUrl ? (
                <img
                  src={item.signedUrl}
                  alt={item.alt_text || `Memory ${idx + 1}`}
                  className="h-28 w-full shrink-0 rounded-lg object-cover sm:w-28"
                />
              ) : (
                <div className="flex h-28 w-full shrink-0 items-center justify-center rounded-lg bg-border-subtle text-xs text-ink-muted sm:w-28">
                  Preview unavailable
                </div>
              )}

              <div className="flex flex-1 flex-col gap-2">
                <label htmlFor={`photo-caption-${item.id}`} className="sr-only">
                  Caption for photo {idx + 1}
                </label>
                <input
                  id={`photo-caption-${item.id}`}
                  name={`photo_caption_${idx}`}
                  type="text"
                  disabled={disabled}
                  maxLength={160}
                  defaultValue={item.caption}
                  placeholder="Caption (optional)"
                  onBlur={(e) => {
                    if (e.target.value !== item.caption) {
                      onUpdateMeta(item.id, {
                        alt_text: item.alt_text,
                        caption: e.target.value,
                        sort_order: item.sort_order,
                      });
                    }
                  }}
                  className="rounded-lg border border-border-subtle bg-surface-elevated px-3 py-1.5 text-sm text-ink outline-none focus:border-brand disabled:opacity-60"
                />
                <label htmlFor={`photo-alt-${item.id}`} className="sr-only">
                  Alt text for photo {idx + 1}
                </label>
                <input
                  id={`photo-alt-${item.id}`}
                  name={`photo_alt_${idx}`}
                  type="text"
                  disabled={disabled}
                  maxLength={200}
                  defaultValue={item.alt_text}
                  placeholder="Alt text for screen readers (optional)"
                  onBlur={(e) => {
                    if (e.target.value !== item.alt_text) {
                      onUpdateMeta(item.id, {
                        alt_text: e.target.value,
                        caption: item.caption,
                        sort_order: item.sort_order,
                      });
                    }
                  }}
                  className="rounded-lg border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink outline-none focus:border-brand disabled:opacity-60"
                />

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    disabled={disabled || idx === 0}
                    onClick={() => onMovePhoto(idx, -1)}
                    className="rounded border border-border-subtle px-2.5 py-1 text-ink hover:bg-surface-elevated disabled:opacity-40"
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    disabled={disabled || idx === media.length - 1}
                    onClick={() => onMovePhoto(idx, 1)}
                    className="rounded border border-border-subtle px-2.5 py-1 text-ink hover:bg-surface-elevated disabled:opacity-40"
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDeletePhoto(item)}
                    className="ml-auto rounded border border-danger-border px-2.5 py-1 text-danger-ink hover:bg-danger-surface disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-4 py-3 text-xs text-ink-muted">
        <span>Need more than {maxPhotos} photos in a future update?</span>
        <button
          type="button"
          disabled={interestedInMorePhotos || isRecordingInterest}
          onClick={onRequestMorePhotos}
          className="font-medium text-brand underline disabled:no-underline disabled:opacity-70"
        >
          {interestedInMorePhotos
            ? 'Vote recorded — thanks!'
            : isRecordingInterest
              ? 'Saving...'
              : 'Request more photos'}
        </button>
      </div>
    </div>
  );
}
