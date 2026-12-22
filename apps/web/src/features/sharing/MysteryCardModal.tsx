import { useId, useMemo, useState } from 'react';
import { ShareCardModal } from './ShareCardModal.tsx';
import { recordShareEvent } from './analytics.ts';
import { mysteryCardSpecSchema } from './schemas.ts';
import { SHARE_THEMES, type ShareThemeKey } from './types.ts';

const MYSTERY_HEADLINE_PRESETS = [
  'Someone made my day magical...',
  'A secret wish just arrived for me ✨',
  'யாரோ என் நாளை மாயாஜாலமாக்கினார்கள்...',
] as const;

export interface MysteryCardModalProps {
  open: boolean;
  defaultTheme?: ShareThemeKey;
  publicShareUrl?: string;
  onClose: () => void;
}

export function MysteryCardModal({
  open,
  defaultTheme = 'midnight-gold',
  publicShareUrl,
  onClose,
}: MysteryCardModalProps) {
  const headlineId = useId();
  const promptId = useId();
  const hintId = useId();
  const includeLinkId = useId();

  const [theme, setTheme] = useState<ShareThemeKey>(defaultTheme);
  const [headline, setHeadline] = useState<string>(MYSTERY_HEADLINE_PRESETS[0]);
  const [prompt, setPrompt] = useState<string>('Can you guess who?');
  const [hint, setHint] = useState<string>('');
  const [includePublicLink, setIncludePublicLink] = useState(false);

  const parsedSpec = useMemo(() => {
    const result = mysteryCardSpecSchema.safeParse({
      kind: 'mystery',
      theme,
      headline,
      prompt,
      hint: hint.trim() ? hint.trim() : undefined,
    });
    return result.success ? result.data : null;
  }, [headline, hint, prompt, theme]);

  const effectiveShareUrl =
    includePublicLink && publicShareUrl ? publicShareUrl : undefined;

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
        <span className="text-xs font-medium text-ink">Mystery presets</span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {MYSTERY_HEADLINE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setHeadline(preset)}
              className="rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[11px] text-ink-muted hover:text-ink"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={headlineId} className="text-xs font-medium text-ink">
          Mystery headline
        </label>
        <input
          id={headlineId}
          name="mystery_headline"
          type="text"
          maxLength={90}
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={promptId} className="text-xs font-medium text-ink">
          Guess prompt
        </label>
        <input
          id={promptId}
          name="mystery_prompt"
          type="text"
          maxLength={80}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={hintId} className="text-xs font-medium text-ink">
          Optional clue (never reveals sender identity)
        </label>
        <input
          id={hintId}
          name="mystery_hint"
          type="text"
          maxLength={80}
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="e.g., Someone from college days"
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-ink outline-none"
        />
      </div>

      {publicShareUrl ? (
        <label
          htmlFor={includeLinkId}
          className="flex items-center gap-2 text-xs text-ink-muted"
        >
          <input
            id={includeLinkId}
            name="include_public_link"
            type="checkbox"
            checked={includePublicLink}
            onChange={(e) => setIncludePublicLink(e.target.checked)}
          />
          Include surprise link when sharing (off by default to keep it a
          surprise)
        </label>
      ) : null}

      {!parsedSpec ? (
        <p role="alert" className="text-xs text-danger-ink">
          Headline and prompt are required and cannot include private paths or
          tokens.
        </p>
      ) : null}
    </div>
  );

  return (
    <ShareCardModal
      open={open}
      spec={parsedSpec}
      title="Guess Who Sent This?"
      shareText={`${headline} ${prompt} — Made with Wishly`}
      shareUrl={effectiveShareUrl}
      unavailableLinkMessage={
        publicShareUrl
          ? 'Link sharing is turned off above to keep the sender a mystery.'
          : 'No public surprise link attached — share the mystery image directly.'
      }
      filename="wishly-guess-who.png"
      controls={controls}
      onClose={onClose}
      onEvent={(eventName) => {
        if (eventName === 'generated') {
          recordShareEvent('mystery_card_generated');
        } else if (eventName === 'share_sheet_opened') {
          recordShareEvent('share_sheet_opened');
        } else if (eventName === 'share_link_copied') {
          recordShareEvent('share_link_copied');
        }
      }}
    />
  );
}
