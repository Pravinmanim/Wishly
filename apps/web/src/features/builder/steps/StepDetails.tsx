import {
  type CatalogueOption,
  LANGUAGE_VALUES,
  type SurpriseFormValues,
  type SurpriseLanguage,
} from '../schemas.ts';

const LANGUAGE_LABELS: Record<SurpriseLanguage, string> = {
  en: 'English',
  ta: 'தமிழ் (Tamil)',
  tanglish: 'Tanglish',
};

interface StepDetailsProps {
  values: SurpriseFormValues;
  relationships: ReadonlyArray<CatalogueOption>;
  occasions: ReadonlyArray<CatalogueOption>;
  disabled: boolean;
  errors: Partial<Record<'recipient_name' | 'sender_name', string>>;
  onChange: (patch: Partial<SurpriseFormValues>) => void;
}

export function StepDetails({
  values,
  relationships,
  occasions,
  disabled,
  errors,
  onChange,
}: StepDetailsProps) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">
          Who is this surprise for?
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Pick the relationship, occasion, and names for your reveal.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 text-sm">
          <label
            htmlFor="surprise-recipient-name"
            className="flex flex-col gap-1.5"
          >
            <span className="font-medium text-ink">Recipient name</span>
            <input
              id="surprise-recipient-name"
              name="recipient_name"
              type="text"
              value={values.recipient_name}
              disabled={disabled}
              maxLength={80}
              placeholder="e.g. Priya"
              onChange={(e) => onChange({ recipient_name: e.target.value })}
              className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-ink outline-none focus:border-brand disabled:opacity-60"
            />
          </label>
          {errors.recipient_name ? (
            <span className="text-xs text-danger-ink">
              {errors.recipient_name}
            </span>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5 text-sm">
          <label
            htmlFor="surprise-sender-name"
            className="flex flex-col gap-1.5"
          >
            <span className="font-medium text-ink">From (your name)</span>
            <input
              id="surprise-sender-name"
              name="sender_name"
              type="text"
              value={values.sender_name}
              disabled={disabled}
              maxLength={80}
              placeholder="e.g. Arjun"
              onChange={(e) => onChange({ sender_name: e.target.value })}
              className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-ink outline-none focus:border-brand disabled:opacity-60"
            />
          </label>
          {errors.sender_name ? (
            <span className="text-xs text-danger-ink">
              {errors.sender_name}
            </span>
          ) : null}
        </div>
      </div>

      <fieldset disabled={disabled} className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-ink">Relationship</legend>
        <div className="flex flex-wrap gap-2">
          {relationships.map((rel) => {
            const active = values.relationship_id === rel.id;
            return (
              <button
                key={rel.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ relationship_id: rel.id })}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                  active
                    ? 'border-brand bg-brand text-brand-ink'
                    : 'border-border-subtle bg-surface text-ink hover:border-brand/60'
                }`}
              >
                {rel.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset disabled={disabled} className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-ink">Occasion</legend>
        <div className="flex flex-wrap gap-2">
          {occasions.map((occ) => {
            const active = values.occasion_id === occ.id;
            return (
              <button
                key={occ.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ occasion_id: occ.id })}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                  active
                    ? 'border-brand bg-brand text-brand-ink'
                    : 'border-border-subtle bg-surface text-ink hover:border-brand/60'
                }`}
              >
                {occ.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset disabled={disabled} className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-ink">Language</legend>
        <div className="flex flex-wrap gap-2">
          {LANGUAGE_VALUES.map((lang) => {
            const active = values.language === lang;
            return (
              <button
                key={lang}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ language: lang })}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                  active
                    ? 'border-brand bg-brand text-brand-ink'
                    : 'border-border-subtle bg-surface text-ink hover:border-brand/60'
                }`}
              >
                {LANGUAGE_LABELS[lang]}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
