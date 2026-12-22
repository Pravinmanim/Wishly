import type { SurpriseFormValues } from '../schemas.ts';

interface StepLetterPreviewProps {
  values: SurpriseFormValues;
  disabled: boolean;
  canPreview: boolean;
  canPublish: boolean;
  isPublishing: boolean;
  aiLeftToday: number;
  onChange: (patch: Partial<SurpriseFormValues>) => void;
  onOpenAiModal: () => void;
  onOpenPreview: () => void;
  onOpenStoryCard: () => void;
  onPublish: () => void;
}

export function StepLetterPreview({
  values,
  disabled,
  canPreview,
  canPublish,
  isPublishing,
  aiLeftToday,
  onChange,
  onOpenAiModal,
  onOpenPreview,
  onOpenStoryCard,
  onPublish,
}: StepLetterPreviewProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            Write your letter & preview
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Your message is rendered safely as plain text in the reveal.
          </p>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onOpenAiModal}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:bg-surface-elevated disabled:opacity-50"
        >
          Write with AI ({aiLeftToday} left)
        </button>
      </div>

      <label
        htmlFor="surprise-letter-text"
        className="flex flex-col gap-1.5 text-sm"
      >
        <span className="flex items-center justify-between font-medium text-ink">
          <span>Heartfelt letter</span>
          <span className="text-xs font-normal text-ink-muted">
            {values.letter_text.length}/2000
          </span>
        </span>
        <textarea
          id="surprise-letter-text"
          name="letter_text"
          rows={6}
          disabled={disabled}
          maxLength={2000}
          value={values.letter_text}
          placeholder="Write something memorable..."
          onChange={(e) => onChange({ letter_text: e.target.value })}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-ink outline-none focus:border-brand disabled:opacity-60"
        />
      </label>

      <label
        htmlFor="surprise-closing-message"
        className="flex flex-col gap-1.5 text-sm"
      >
        <span className="flex items-center justify-between font-medium text-ink">
          <span>Closing note (shown after celebration)</span>
          <span className="text-xs font-normal text-ink-muted">
            {values.closing_message.length}/240
          </span>
        </span>
        <input
          id="surprise-closing-message"
          name="closing_message"
          type="text"
          disabled={disabled}
          maxLength={240}
          value={values.closing_message}
          placeholder="e.g. Wishing you the brightest year ahead!"
          onChange={(e) => onChange({ closing_message: e.target.value })}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-ink outline-none focus:border-brand disabled:opacity-60"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-4">
        <p className="text-xs text-ink-muted">
          Published links stay active for 30 days. Write a heartfelt letter to
          publish, or export a Story greeting card anytime.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canPreview}
            onClick={onOpenStoryCard}
            className="rounded-lg border border-border-subtle bg-surface-elevated px-4 py-2 text-sm font-medium text-ink transition hover:bg-surface disabled:opacity-50"
          >
            Create Story Card
          </button>
          <button
            type="button"
            disabled={!canPreview}
            onClick={onOpenPreview}
            className="rounded-lg border border-border-subtle bg-surface-elevated px-4 py-2 text-sm font-medium text-ink transition hover:bg-surface disabled:opacity-50"
          >
            Preview surprise
          </button>
          <button
            type="button"
            disabled={!canPublish || isPublishing}
            onClick={onPublish}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition hover:bg-brand-hover disabled:opacity-50"
          >
            {isPublishing ? 'Publishing...' : 'Publish surprise'}
          </button>
        </div>
      </div>
    </div>
  );
}
