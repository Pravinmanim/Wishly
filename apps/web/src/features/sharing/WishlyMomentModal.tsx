import { useCallback, useMemo, useState } from 'react';
import {
  ShareCardModal,
  type ShareModalLifecycleEvent,
} from './ShareCardModal.tsx';
import { type MomentShareEventName, recordShareEvent } from './analytics.ts';
import { momentCardSpecSchema } from './schemas.ts';
import {
  MOMENT_MESSAGE_PRESETS,
  SHARE_THEMES,
  SHARE_THEME_KEYS,
  type ShareCardSpec,
  type ShareOccasion,
  type ShareThemeKey,
} from './types.ts';

export interface WishlyMomentModalProps {
  open: boolean;
  occasion: ShareOccasion;
  defaultTheme: ShareThemeKey;
  /** Passed only if the recipient explicitly opts in; never included by default. */
  recipientFirstName?: string;
  onClose: () => void;
  onEvent?: (eventName: MomentShareEventName) => void;
  renderCard?: (spec: ShareCardSpec) => Promise<Blob>;
}

const EVENT_MAP: Record<ShareModalLifecycleEvent, MomentShareEventName> = {
  generated: 'moment_generated',
  downloaded: 'moment_downloaded',
  share_sheet_opened: 'share_sheet_opened',
  share_link_copied: 'share_link_copied',
};

export function WishlyMomentModal({
  open,
  occasion,
  defaultTheme,
  recipientFirstName,
  onClose,
  onEvent,
  renderCard,
}: WishlyMomentModalProps) {
  const [theme, setTheme] = useState<ShareThemeKey>(defaultTheme);
  const [message, setMessage] = useState<string>(MOMENT_MESSAGE_PRESETS[0]);
  const [includeFirstName, setIncludeFirstName] = useState(false);

  const safeFirstName = recipientFirstName?.trim() || undefined;
  const headline =
    occasion === 'anniversary'
      ? 'A Magical Anniversary Moment'
      : 'A Magical Birthday Moment';

  const validation = useMemo(() => {
    return momentCardSpecSchema.safeParse({
      kind: 'moment',
      theme,
      occasion,
      headline,
      message,
      recipientFirstName:
        includeFirstName && safeFirstName ? safeFirstName : undefined,
    });
  }, [headline, includeFirstName, message, occasion, safeFirstName, theme]);

  const handleLifecycleEvent = useCallback(
    (lifecycleEvent: ShareModalLifecycleEvent) => {
      const mapped = EVENT_MAP[lifecycleEvent];
      recordShareEvent(mapped);
      onEvent?.(mapped);
    },
    [onEvent],
  );

  const messageError = validation.success
    ? null
    : (validation.error.issues[0]?.message ?? 'Please enter a valid message.');

  const validSpec = validation.success ? validation.data : null;

  const controls = (
    <>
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

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-ink">Quick messages</span>
        <div className="flex flex-wrap gap-1.5">
          {MOMENT_MESSAGE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setMessage(preset)}
              className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                message === preset
                  ? 'border-brand bg-brand/15 font-medium text-brand'
                  : 'border-border-subtle bg-surface-elevated text-ink-muted hover:text-ink'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="wishly-moment-message"
          className="flex items-center justify-between text-xs font-medium text-ink"
        >
          <span>Your appreciation message</span>
          <span className="font-normal text-ink-muted">
            {message.length}/180
          </span>
        </label>
        <input
          id="wishly-moment-message"
          name="moment_message"
          type="text"
          maxLength={180}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="A beautiful surprise made my day special! ❤️"
          className="rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 text-xs text-ink outline-none focus:border-brand"
        />
        {messageError ? (
          <span className="text-[11px] text-danger-ink">{messageError}</span>
        ) : null}
      </div>

      {safeFirstName ? (
        <label
          htmlFor="wishly-moment-include-name"
          className="flex cursor-pointer items-center gap-2 text-xs text-ink"
        >
          <input
            id="wishly-moment-include-name"
            name="include_first_name"
            type="checkbox"
            checked={includeFirstName}
            onChange={(e) => setIncludeFirstName(e.target.checked)}
            className="h-4 w-4 rounded border-border-subtle"
          />
          <span>Include my first name ({safeFirstName}) on the card</span>
        </label>
      ) : null}
    </>
  );

  return (
    <ShareCardModal
      open={open}
      spec={validSpec}
      title="Wishly Moment"
      shareText={`${validSpec?.message ?? MOMENT_MESSAGE_PRESETS[0]} — Made with Wishly`}
      unavailableLinkMessage="Link sharing will be available once public surprise links are enabled."
      filename={`wishly-moment-${occasion}.png`}
      controls={controls}
      onClose={onClose}
      onEvent={handleLifecycleEvent}
      renderCard={renderCard}
    />
  );
}
