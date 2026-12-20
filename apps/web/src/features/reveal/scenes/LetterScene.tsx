import { motion } from 'framer-motion';

interface LetterSceneProps {
  senderName: string;
  lines: ReadonlyArray<string>;
  visibleLineCount: number;
  accent: string;
  onAccentText: string;
  textColor: string;
  reducedMotion: boolean;
  onRevealNextLine: () => void;
  onRevealAllLines: () => void;
  onContinue: () => void;
}

export function LetterScene({
  senderName,
  lines,
  visibleLineCount,
  accent,
  onAccentText,
  textColor,
  reducedMotion,
  onRevealNextLine,
  onRevealAllLines,
  onContinue,
}: LetterSceneProps) {
  const safeCount = Math.min(Math.max(visibleLineCount, 1), lines.length);
  const allRevealed = safeCount >= lines.length;
  const shownLines = lines.slice(0, safeCount);

  const handleCardClick = () => {
    if (allRevealed) {
      return;
    }
    const selection = window.getSelection?.()?.toString() ?? '';
    if (selection.length > 0) {
      return;
    }
    onRevealNextLine();
  };

  return (
    <motion.div
      key="letter"
      initial={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, y: 26, rotateX: -14, scale: 0.95 }
      }
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -14 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.55, ease: 'easeOut' }}
      style={{ perspective: 1000 }}
      className="flex w-full max-w-lg flex-col items-center"
    >
      {/* Decorative envelope wax seal */}
      <motion.div
        aria-hidden="true"
        initial={reducedMotion ? undefined : { scale: 0, rotate: -25 }}
        animate={reducedMotion ? undefined : { scale: 1, rotate: 0 }}
        transition={{
          delay: 0.16,
          type: 'spring',
          stiffness: 260,
          damping: 16,
        }}
        className="relative z-10 -mb-5 flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg"
        style={{
          backgroundColor: accent,
          borderColor: 'rgba(255,255,255,0.65)',
          color: onAccentText,
        }}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d="M12 21s-7-4.5-9.5-8.5C.8 9.7 2.5 5.8 6.4 5.2c2.2-.3 4.3.7 5.6 2.5 1.3-1.8 3.4-2.8 5.6-2.5 3.9.6 5.6 4.5 3.9 7.3C19 16.5 12 21 12 21z" />
        </svg>
      </motion.div>

      <div
        onClick={handleCardClick}
        className="w-full rounded-2xl border p-6 pt-9 text-left shadow-2xl backdrop-blur-sm sm:p-8 sm:pt-10"
        style={{
          borderColor: `${accent}60`,
          backgroundColor: 'rgba(255,255,255,0.09)',
          color: textColor,
          cursor: allRevealed ? 'default' : 'pointer',
        }}
      >
        <div className="flex items-center justify-between gap-2 pb-4">
          <span
            className="text-xs font-semibold tracking-wide uppercase"
            style={{ color: accent }}
          >
            A note for you
          </span>
          <span className="text-xs opacity-65">
            {safeCount} / {lines.length} lines
          </span>
        </div>

        {/* Thin reading progress bar */}
        <div className="mb-5 h-1 w-full overflow-hidden rounded-full bg-white/15">
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: accent }}
            initial={false}
            animate={{ width: `${(safeCount / lines.length) * 100}%` }}
            transition={{ duration: reducedMotion ? 0.1 : 0.35 }}
          />
        </div>

        <div className="min-h-40 space-y-2.5 text-base leading-relaxed sm:text-lg">
          {shownLines.map((line, index) => {
            const isLatest = index === shownLines.length - 1;
            return (
              <motion.p
                key={`line-${index}`}
                initial={
                  reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, x: -4 }
                }
                animate={{ opacity: 1, y: 0, x: 0 }}
                transition={{
                  duration: reducedMotion ? 0.15 : 0.42,
                  ease: 'easeOut',
                }}
                className={
                  line === ''
                    ? 'h-2'
                    : `whitespace-pre-wrap break-words ${isLatest && !allRevealed ? 'font-medium' : ''}`
                }
              >
                {line}
              </motion.p>
            );
          })}
        </div>

        {allRevealed ? (
          <div className="mt-6 flex flex-col items-end">
            <motion.p
              initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
              animate={{ opacity: 0.95, y: 0 }}
              transition={{ duration: 0.35 }}
              className="text-right text-sm font-medium italic sm:text-base"
              style={{ color: accent }}
            >
              — {senderName}
            </motion.p>
            {!reducedMotion ? (
              <svg
                aria-hidden="true"
                viewBox="0 0 120 12"
                className="mt-1 h-3 w-28"
                fill="none"
              >
                <motion.path
                  d="M2 8 Q32 2 62 7 T118 4"
                  stroke={accent}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 0.85 }}
                  transition={{ duration: 0.8, delay: 0.15, ease: 'easeOut' }}
                />
              </svg>
            ) : null}
          </div>
        ) : (
          <div
            className="mt-6 flex flex-wrap items-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <motion.button
              type="button"
              onClick={onRevealNextLine}
              whileTap={reducedMotion ? undefined : { scale: 0.95 }}
              className="min-h-11 rounded-full border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                borderColor: accent,
                color: accent,
                backgroundColor: `${accent}1c`,
                outlineColor: textColor,
              }}
            >
              Next line
            </motion.button>
            <button
              type="button"
              onClick={onRevealAllLines}
              className="min-h-11 rounded-full px-3 py-2 text-sm opacity-80 underline underline-offset-4 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ color: textColor, outlineColor: accent }}
            >
              Show full letter
            </button>
          </div>
        )}
      </div>

      <motion.button
        type="button"
        onClick={onContinue}
        whileHover={reducedMotion ? undefined : { scale: 1.04 }}
        whileTap={reducedMotion ? undefined : { scale: 0.96 }}
        className="mt-6 min-h-12 min-w-44 rounded-full px-7 py-3 text-base font-semibold shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          backgroundColor: accent,
          color: onAccentText,
          outlineColor: textColor,
        }}
      >
        Next
      </motion.button>
    </motion.div>
  );
}
