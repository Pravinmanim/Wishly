import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { RevealPlayer } from './RevealPlayer.tsx';
import {
  SAMPLE_PRESETS,
  getSamplePreset,
  type SampleKey,
} from './sampleData.ts';

export function RevealDemoPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);

  const preset = getSamplePreset(searchParams.get('sample'));

  const handleSelectSample = (key: SampleKey) => {
    setSearchParams({ sample: key }, { replace: true });
    setMenuOpen(false);
  };

  return (
    <div className="relative">
      <RevealPlayer key={preset.key} data={preset.data} showFooter={true} />

      <div
        className="fixed left-4 z-30"
        style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {menuOpen ? (
          <div
            role="menu"
            aria-label="Demo samples"
            className="mb-2 flex w-64 flex-col gap-1 rounded-xl border border-white/25 bg-slate-950/90 p-2 text-xs text-white shadow-xl backdrop-blur-md"
          >
            {SAMPLE_PRESETS.map((item) => {
              const active = item.key === preset.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelectSample(item.key)}
                  className={`min-h-9 rounded-lg px-3 py-1.5 text-left transition ${
                    active
                      ? 'bg-white/20 font-semibold text-white'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          className="min-h-9 rounded-full border border-white/25 bg-black/35 px-3.5 py-1.5 text-xs font-medium text-white/90 backdrop-blur-sm transition hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {menuOpen ? 'Close samples' : 'Demo samples'}
        </button>
      </div>
    </div>
  );
}

export default RevealDemoPage;
