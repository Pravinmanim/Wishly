import type { Step } from '../types.ts';

interface RevealProgressProps {
  visibleSteps: ReadonlyArray<Step>;
  currentStep: Step;
  accent: string;
  textColor: string;
  isMuted: boolean;
  hasAudioTrack: boolean;
  onToggleMute: () => void;
}

export function RevealProgress({
  visibleSteps,
  currentStep,
  accent,
  textColor,
  isMuted,
  hasAudioTrack,
  onToggleMute,
}: RevealProgressProps) {
  const currentIndex = visibleSteps.indexOf(currentStep);

  return (
    <header
      className="fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-4 pb-2"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
      }}
    >
      <div
        role="progressbar"
        aria-label="Surprise progress"
        aria-valuemin={1}
        aria-valuemax={visibleSteps.length}
        aria-valuenow={currentIndex >= 0 ? currentIndex + 1 : 1}
        className="flex flex-1 items-center gap-1.5"
      >
        {visibleSteps.map((step, index) => {
          const isReached = index <= currentIndex;
          const isCurrent = index === currentIndex;
          return (
            <span
              key={step}
              className="h-1.5 flex-1 rounded-full transition-opacity duration-300"
              style={{
                backgroundColor: isReached ? accent : textColor,
                opacity: isCurrent ? 1 : isReached ? 0.65 : 0.2,
                maxWidth: '2.75rem',
              }}
            />
          );
        })}
      </div>

      <button
        type="button"
        onClick={onToggleMute}
        aria-pressed={isMuted}
        aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
        title={
          hasAudioTrack
            ? isMuted
              ? 'Unmute sound'
              : 'Mute sound'
            : isMuted
              ? 'Sound muted (no music track added)'
              : 'Mute sound (no music track added)'
        }
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border backdrop-blur-sm transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          color: textColor,
          borderColor: 'rgba(255,255,255,0.28)',
          backgroundColor: 'rgba(0,0,0,0.24)',
          outlineColor: accent,
        }}
      >
        {isMuted ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            <line x1="22" y1="9" x2="16" y2="15" />
            <line x1="16" y1="9" x2="22" y2="15" />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        )}
      </button>
    </header>
  );
}
