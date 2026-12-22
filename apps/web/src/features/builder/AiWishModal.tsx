import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';
import {
  type AiWishStyle,
  type GeneratedWishResult,
  generateWish,
} from './api.ts';
import type { SurpriseLanguage } from './schemas.ts';

const STYLE_OPTIONS: ReadonlyArray<{ value: AiWishStyle; label: string }> = [
  { value: 'warm', label: 'Warm' },
  { value: 'playful', label: 'Playful' },
  { value: 'poetic', label: 'Poetic' },
  { value: 'short', label: 'Short' },
];

export interface AiWishModalProps {
  open: boolean;
  surpriseId: string | null;
  relationshipSlug: string;
  occasionSlug: string;
  language: SurpriseLanguage;
  recipientName: string;
  senderName: string;
  aiLeftToday: number;
  aiPerDay: number;
  onClose: () => void;
  onApply: (result: GeneratedWishResult) => void;
  requestWish?: typeof generateWish;
}

export function AiWishModal({
  open,
  surpriseId,
  relationshipSlug,
  occasionSlug,
  language,
  recipientName,
  senderName,
  aiLeftToday,
  aiPerDay,
  onClose,
  onApply,
  requestWish = generateWish,
}: AiWishModalProps) {
  const titleId = useId();
  const hintId = useId();
  const queryClient = useQueryClient();

  const [style, setStyle] = useState<AiWishStyle>('warm');
  const [memoryHint, setMemoryHint] = useState('');
  const [generated, setGenerated] = useState<GeneratedWishResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  const mutation = useMutation({
    mutationFn: () =>
      requestWish({
        ...(surpriseId ? { surpriseId } : {}),
        relationshipSlug,
        occasionSlug,
        language,
        style,
        recipientName,
        senderName,
        ...(memoryHint.trim() ? { memoryHint: memoryHint.trim() } : {}),
      }),
    onSuccess: (res) => {
      setErrorMessage(null);
      setGenerated(res);
      void queryClient.invalidateQueries({ queryKey: ['my_usage'] });
    },
    onError: (error) => {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not generate a wish right now.',
      );
      void queryClient.invalidateQueries({ queryKey: ['my_usage'] });
    },
  });

  if (!open) {
    return null;
  }

  const outOfQuota = aiLeftToday <= 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl border border-border-subtle bg-surface-elevated p-5 text-ink shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              Write with AI
            </h2>
            <p className="text-xs text-ink-muted">
              {aiLeftToday} of {aiPerDay} AI wishes left today.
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

        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-medium text-ink">Tone</legend>
          <div className="grid grid-cols-4 gap-2">
            {STYLE_OPTIONS.map((opt) => {
              const active = style === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStyle(opt.value)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-brand bg-brand text-brand-ink'
                      : 'border-border-subtle bg-surface text-ink hover:border-brand/60'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={hintId}
            className="flex items-center justify-between text-xs font-medium text-ink"
          >
            <span>Optional memory or detail</span>
            <span className="font-normal text-ink-muted">
              {memoryHint.length}/160
            </span>
          </label>
          <input
            id={hintId}
            name="ai_memory_hint"
            type="text"
            maxLength={160}
            value={memoryHint}
            onChange={(e) => setMemoryHint(e.target.value)}
            placeholder="e.g. Late-night filter coffee talks"
            className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-brand"
          />
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-surface px-3 py-2 text-xs text-danger-ink"
          >
            {errorMessage}
          </div>
        ) : null}

        {outOfQuota ? (
          <p className="rounded-lg border border-notice-border bg-notice-surface px-3 py-2 text-xs text-notice-ink">
            Daily AI wish limit reached ({aiPerDay} per day). You can still
            write your own letter.
          </p>
        ) : null}

        <button
          type="button"
          disabled={outOfQuota || mutation.isPending}
          onClick={() => mutation.mutate()}
          className="min-h-10 rounded-lg bg-brand px-4 py-2 text-xs font-medium text-brand-ink transition hover:bg-brand-hover disabled:opacity-50"
        >
          {mutation.isPending
            ? 'Generating...'
            : generated
              ? 'Generate another'
              : 'Generate wish'}
        </button>

        {generated ? (
          <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-3">
            <p className="whitespace-pre-line text-xs leading-relaxed text-ink">
              {generated.letterText}
            </p>
            {generated.closingMessage ? (
              <p className="border-t border-border-subtle pt-2 text-xs font-medium text-ink-muted">
                Closing: {generated.closingMessage}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => {
                onApply(generated);
                onClose();
              }}
              className="mt-1 min-h-9 rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-brand-ink hover:bg-brand-hover"
            >
              Use this wish
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
