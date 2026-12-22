import { type FormEvent, useEffect, useId, useState } from 'react';
import { parseClientEnv } from '../../lib/env.ts';

export type ReportReason =
  'harassment' | 'inappropriate' | 'spam' | 'privacy' | 'other';

const REASON_OPTIONS: ReadonlyArray<{ value: ReportReason; label: string }> = [
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'inappropriate', label: 'Inappropriate or offensive content' },
  { value: 'privacy', label: 'Shared my photo or details without permission' },
  { value: 'spam', label: 'Spam or scam link' },
  { value: 'other', label: 'Other' },
];

export interface ReportSurpriseModalProps {
  open: boolean;
  token: string;
  onClose: () => void;
}

export function ReportSurpriseModal({
  open,
  token,
  onClose,
}: ReportSurpriseModalProps) {
  const titleId = useId();
  const reasonId = useId();
  const detailsId = useId();

  const [reason, setReason] = useState<ReportReason>('inappropriate');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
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

  if (!open) {
    return null;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const env = parseClientEnv(import.meta.env);
      const response = await fetch(
        `${env.supabaseUrl}/functions/v1/report-surprise`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: env.supabasePublishableKey,
          },
          body: JSON.stringify({
            token,
            reason,
            details: details.trim(),
          }),
        },
      );

      if (response.status === 429) {
        setErrorMessage('Too many reports sent. Please wait a moment.');
        return;
      }

      if (!response.ok) {
        setErrorMessage('Could not submit report right now. Please try again.');
        return;
      }

      setSubmitted(true);
    } catch {
      setErrorMessage('Could not submit report right now. Please try again.');
    } finally {
      setSubmitting(false);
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
            Report this surprise
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface"
          >
            Close
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-ink-muted">
              Thank you. Your report has been received for review.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="self-end rounded-full bg-brand px-4 py-2 text-xs font-semibold text-brand-ink hover:bg-brand-hover"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <p className="text-xs text-ink-muted">
              If this surprise contains abusive, harmful, or unauthorized
              content, let us know so we can review and disable it.
            </p>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={reasonId}
                className="text-xs font-medium text-ink"
              >
                Reason
              </label>
              <select
                id={reasonId}
                name="report_reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as ReportReason)}
                className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
              >
                {REASON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={detailsId}
                className="text-xs font-medium text-ink"
              >
                Additional details (optional)
              </label>
              <textarea
                id={detailsId}
                name="report_details"
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share any context that helps us review this..."
                className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
              />
              <span className="self-end text-[11px] text-ink-muted">
                {details.length}/500
              </span>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-lg border border-danger-border bg-danger-surface px-3 py-2 text-xs text-danger-ink"
              >
                {errorMessage}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-border-subtle px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-brand px-4 py-2 text-xs font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-50"
              >
                {submitting ? 'Sending...' : 'Submit report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
