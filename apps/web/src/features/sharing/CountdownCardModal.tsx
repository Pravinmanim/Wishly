import { useId, useMemo, useState } from 'react';
import { ShareCardModal } from './ShareCardModal.tsx';
import { recordShareEvent } from './analytics.ts';
import {
  buildCountdownCopy,
  calculateCountdownDays,
} from './countdownUtils.ts';
import { countdownCardSpecSchema } from './schemas.ts';
import { SHARE_THEMES, type ShareThemeKey } from './types.ts';

const QUICK_MILESTONES = [7, 3, 1] as const;

export interface CountdownCardModalProps {
  open: boolean;
  defaultTheme?: ShareThemeKey;
  onClose: () => void;
}

export function CountdownCardModal({
  open,
  defaultTheme = 'midnight-gold',
  onClose,
}: CountdownCardModalProps) {
  const dateId = useId();
  const headlineId = useId();
  const subtextId = useId();
  const celebrantId = useId();
  const showCelebrantId = useId();

  const [theme, setTheme] = useState<ShareThemeKey>(defaultTheme);
  const [birthDate, setBirthDate] = useState<string>('');
  const [daysLeft, setDaysLeft] = useState<number>(7);
  const [headline, setHeadline] = useState<string>(
    buildCountdownCopy(7).headline,
  );
  const [subtext, setSubtext] = useState<string>(buildCountdownCopy(7).subtext);
  const [includeCelebrant, setIncludeCelebrant] = useState(false);
  const [celebrantLabel, setCelebrantLabel] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  const handleDateChange = (nextIso: string) => {
    setBirthDate(nextIso);
    if (!nextIso) {
      setDateError(null);
      return;
    }
    const calc = calculateCountdownDays(nextIso);
    if (calc.status === 'invalid') {
      setDateError(calc.reason);
      return;
    }
    setDateError(null);
    setDaysLeft(calc.daysLeft);
    const copy = buildCountdownCopy(calc.daysLeft);
    setHeadline(copy.headline);
    setSubtext(copy.subtext);
  };

  const handleSelectMilestone = (days: number) => {
    setDateError(null);
    setDaysLeft(days);
    const copy = buildCountdownCopy(days);
    setHeadline(copy.headline);
    setSubtext(copy.subtext);
  };

  const parsedSpec = useMemo(() => {
    const result = countdownCardSpecSchema.safeParse({
      kind: 'countdown',
      theme,
      daysLeft,
      headline,
      subtext,
      celebrantLabel:
        includeCelebrant && celebrantLabel.trim()
          ? celebrantLabel.trim()
          : undefined,
    });
    return result.success ? result.data : null;
  }, [celebrantLabel, daysLeft, headline, includeCelebrant, subtext, theme]);

  const controls = (
    <div className="flex flex-col gap-3">
      <div>
        <span className="text-xs font-medium text-ink">Card theme</span>
        <div className="mt-1.5 flex gap-2">
          {(Object.keys(SHARE_THEMES) as ShareThemeKey[]).map((key) => {
            const active = theme === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-brand bg-brand/15 text-brand'
                    : 'border-border-subtle bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {SHARE_THEMES[key].label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <span className="text-xs font-medium text-ink">
          Ready-made templates
        </span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {QUICK_MILESTONES.map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={daysLeft === days}
              onClick={() => handleSelectMilestone(days)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                daysLeft === days
                  ? 'border-brand bg-brand/15 text-brand'
                  : 'border-border-subtle bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              {days === 1 ? '1-day' : `${days}-day`} countdown
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={dateId} className="text-xs font-medium text-ink">
          Birthday date (stays private on your device)
        </label>
        <input
          id={dateId}
          name="birthday_date"
          type="date"
          value={birthDate}
          onChange={(e) => handleDateChange(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
        />
        {dateError ? (
          <p role="alert" className="text-xs text-danger-ink">
            {dateError}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={headlineId} className="text-xs font-medium text-ink">
          Countdown headline
        </label>
        <input
          id={headlineId}
          name="countdown_headline"
          type="text"
          maxLength={80}
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={subtextId} className="text-xs font-medium text-ink">
          Supporting message
        </label>
        <textarea
          id={subtextId}
          name="countdown_subtext"
          rows={2}
          maxLength={140}
          value={subtext}
          onChange={(e) => setSubtext(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
        />
      </div>

      <label
        htmlFor={showCelebrantId}
        className="flex items-center gap-2 text-xs text-ink-muted"
      >
        <input
          id={showCelebrantId}
          name="include_celebrant_label"
          type="checkbox"
          checked={includeCelebrant}
          onChange={(e) => setIncludeCelebrant(e.target.checked)}
        />
        Include a first name on the card (off by default)
      </label>

      {includeCelebrant ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={celebrantId} className="text-xs font-medium text-ink">
            Celebrant first name
          </label>
          <input
            id={celebrantId}
            name="celebrant_label"
            type="text"
            maxLength={40}
            value={celebrantLabel}
            onChange={(e) => setCelebrantLabel(e.target.value)}
            placeholder="e.g., Priya"
            className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
          />
        </div>
      ) : null}

      {!parsedSpec ? (
        <p role="alert" className="text-xs text-danger-ink">
          Headline and supporting message are required and cannot include
          private paths or tokens.
        </p>
      ) : null}
    </div>
  );

  return (
    <ShareCardModal
      open={open}
      spec={parsedSpec}
      title="Birthday Countdown Card"
      shareText={`${headline} — Made with Wishly`}
      unavailableLinkMessage="Download or share the countdown image directly — Wishly never posts automatically."
      filename={`wishly-countdown-${daysLeft}d.png`}
      controls={controls}
      onClose={onClose}
      onEvent={(eventName) => {
        if (eventName === 'generated') {
          recordShareEvent('countdown_card_generated');
        } else if (eventName === 'share_sheet_opened') {
          recordShareEvent('share_sheet_opened');
        }
      }}
    />
  );
}
