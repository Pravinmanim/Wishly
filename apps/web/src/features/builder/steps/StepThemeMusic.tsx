import { templateConfigSchema } from '../../reveal/schemas.ts';
import type {
  MusicTrackOption,
  SurpriseFormValues,
  TemplateOption,
} from '../schemas.ts';

interface StepThemeMusicProps {
  values: SurpriseFormValues;
  templates: ReadonlyArray<TemplateOption>;
  musicTracks: ReadonlyArray<MusicTrackOption>;
  disabled: boolean;
  interestedInPremiumThemes?: boolean;
  isRecordingThemeInterest?: boolean;
  onChange: (patch: Partial<SurpriseFormValues>) => void;
  onRequestPremiumThemes?: () => void;
}

export function StepThemeMusic({
  values,
  templates,
  musicTracks,
  disabled,
  interestedInPremiumThemes = false,
  isRecordingThemeInterest = false,
  onChange,
  onRequestPremiumThemes,
}: StepThemeMusicProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">
          Choose a theme & music
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Set the mood and color palette for the reveal experience.
        </p>
      </div>

      <fieldset disabled={disabled} className="flex flex-col gap-3">
        <legend className="text-sm font-medium text-ink">Theme</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {templates.map((tpl) => {
            const active = values.template_id === tpl.id;
            const parsed = templateConfigSchema.safeParse(tpl.config);
            const palette = parsed.success
              ? parsed.data.palette
              : { bg: '#1B1035', accent: '#FFB84D', text: '#FFFFFF' };

            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ template_id: tpl.id })}
                className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-brand ring-2 ring-brand/30'
                    : 'border-border-subtle hover:border-brand/50'
                }`}
              >
                <div>
                  <p className="font-medium text-ink">{tpl.name}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {active ? 'Selected' : 'Tap to select'}
                  </p>
                </div>
                <span className="flex items-center gap-1.5" aria-hidden="true">
                  <span
                    className="h-6 w-6 rounded-full border border-white/20"
                    style={{ backgroundColor: palette.bg }}
                  />
                  <span
                    className="h-6 w-6 rounded-full border border-white/20"
                    style={{ backgroundColor: palette.accent }}
                  />
                </span>
              </button>
            );
          })}
          {onRequestPremiumThemes ? (
            <button
              type="button"
              disabled={
                disabled ||
                interestedInPremiumThemes ||
                isRecordingThemeInterest
              }
              onClick={onRequestPremiumThemes}
              className="flex flex-col justify-between rounded-xl border border-dashed border-border-subtle bg-surface/50 p-4 text-left transition hover:border-brand/50 disabled:opacity-80"
            >
              <p className="text-sm font-medium text-ink">
                More themes — not available yet.
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {interestedInPremiumThemes
                  ? 'Thanks! No payment needed. You told us you are interested.'
                  : isRecordingThemeInterest
                    ? 'Saving...'
                    : 'Interested? Tap to tell us.'}
              </p>
            </button>
          ) : null}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink">Background music</span>
        {musicTracks.length === 0 ? (
          <p className="rounded-lg border border-border-subtle bg-surface px-4 py-3 text-sm text-ink-muted">
            Background music tracks are coming soon. Your surprise still plays
            smoothly without music.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="radio"
                name="music_track_id"
                disabled={disabled}
                checked={values.music_track_id === null}
                onChange={() => onChange({ music_track_id: null })}
              />
              No background music
            </label>
            {musicTracks.map((track) => (
              <label
                key={track.id}
                className="flex items-center gap-2 text-sm text-ink"
              >
                <input
                  type="radio"
                  name="music_track_id"
                  disabled={disabled}
                  checked={values.music_track_id === track.id}
                  onChange={() => onChange({ music_track_id: track.id })}
                />
                {track.title}
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
