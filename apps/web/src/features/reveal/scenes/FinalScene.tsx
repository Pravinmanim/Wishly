import confetti from 'canvas-confetti';
import { Link } from 'react-router';
import { motion } from 'framer-motion';

interface FinalSceneProps {
  recipientName: string;
  senderName: string;
  closingMessage: string;
  accent: string;
  onAccentText: string;
  textColor: string;
  showFooter: boolean;
  reducedMotion: boolean;
  onReplay: () => void;
  onCreateYours: () => void;
  onOpenMoment?: () => void;
  onOpenMystery?: () => void;
}

export function FinalScene({
  recipientName,
  senderName,
  closingMessage,
  accent,
  onAccentText,
  textColor,
  showFooter,
  reducedMotion,
  onReplay,
  onCreateYours,
  onOpenMoment,
  onOpenMystery,
}: FinalSceneProps) {
  const handleEncoreConfetti = () => {
    if (reducedMotion) {
      return;
    }
    try {
      void confetti({
        particleCount: 60,
        spread: 85,
        origin: { y: 0.65 },
        colors: [accent, textColor, '#FFE082', '#FF8FAB'],
        disableForReducedMotion: true,
      });
    } catch {
      // Ignore environments without canvas support.
    }
  };

  return (
    <motion.div
      key="final"
      initial={{
        opacity: 0,
        y: reducedMotion ? 0 : 20,
        scale: reducedMotion ? 1 : 0.96,
      }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.5, ease: 'easeOut' }}
      className="flex w-full max-w-md flex-col items-center text-center"
    >
      <div
        className="w-full rounded-2xl border p-7 shadow-2xl backdrop-blur-sm sm:p-8"
        style={{
          borderColor: `${accent}66`,
          backgroundColor: 'rgba(255,255,255,0.09)',
        }}
      >
        <motion.div
          aria-hidden="true"
          initial={reducedMotion ? undefined : { scale: 0, rotate: -20 }}
          animate={reducedMotion ? undefined : { scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 250, damping: 16 }}
          className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border"
          style={{
            borderColor: `${accent}88`,
            backgroundColor: `${accent}24`,
            color: accent,
          }}
        >
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor">
            <path d="M12 2l2.4 6.8L21 11l-6.6 2.2L12 20l-2.4-6.8L3 11l6.6-2.2z" />
          </svg>
        </motion.div>

        <p
          className="text-xs font-semibold tracking-wide uppercase"
          style={{ color: accent }}
        >
          For {recipientName} · From {senderName}
        </p>

        <h2
          className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl"
          style={{ color: textColor }}
        >
          {closingMessage}
        </h2>

        <div className="mt-7 flex flex-col gap-3">
          {!reducedMotion ? (
            <motion.button
              type="button"
              onClick={handleEncoreConfetti}
              whileTap={{ scale: 0.96 }}
              className="min-h-11 w-full rounded-full border px-6 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                borderColor: `${accent}88`,
                color: accent,
                backgroundColor: `${accent}18`,
                outlineColor: textColor,
              }}
            >
              Pop more confetti
            </motion.button>
          ) : null}

          <motion.button
            type="button"
            onClick={onReplay}
            whileHover={reducedMotion ? undefined : { scale: 1.02 }}
            whileTap={reducedMotion ? undefined : { scale: 0.97 }}
            className="min-h-12 w-full rounded-full border px-6 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              borderColor: 'rgba(255,255,255,0.35)',
              color: textColor,
              outlineColor: accent,
            }}
          >
            Replay
          </motion.button>

          <Link
            to="/"
            onClick={onCreateYours}
            className="flex min-h-12 w-full items-center justify-center rounded-full px-6 py-3 text-sm font-semibold shadow-lg transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              backgroundColor: accent,
              color: onAccentText,
              outlineColor: textColor,
            }}
          >
            Create your own surprise
          </Link>

          {onOpenMoment ? (
            <div className="mt-2 flex flex-col items-center gap-1.5 border-t border-white/15 pt-4">
              <motion.button
                type="button"
                onClick={onOpenMoment}
                whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                className="min-h-11 w-full rounded-full border px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  borderColor: `${accent}88`,
                  backgroundColor: `${accent}18`,
                  color: textColor,
                  outlineColor: accent,
                }}
              >
                Create My Wishly Moment ❤️
              </motion.button>
              <p className="text-xs opacity-75" style={{ color: textColor }}>
                Save this beautiful moment and share the happiness.
              </p>
              {onOpenMystery ? (
                <button
                  type="button"
                  onClick={onOpenMystery}
                  className="mt-1 text-xs font-medium underline underline-offset-4 opacity-80 transition hover:opacity-100"
                  style={{ color: accent }}
                >
                  Or share a &ldquo;Guess Who Sent This?&rdquo; Story card
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <p className="mt-4 text-xs opacity-70" style={{ color: textColor }}>
          Free during launch
        </p>
      </div>

      {showFooter ? (
        <footer
          className="mt-8 text-xs font-medium tracking-wide opacity-80"
          style={{ color: textColor }}
        >
          Made with Wishly
        </footer>
      ) : null}
    </motion.div>
  );
}
