import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import type { OccasionKind } from '../types.ts';

interface CelebrationSceneProps {
  occasion: OccasionKind;
  recipientName: string;
  accent: string;
  onAccentText: string;
  textColor: string;
  durationMs: number;
  candlesBlown: boolean;
  reducedMotion: boolean;
  onBlowCandles: () => void;
  onContinue: () => void;
}

const FLOATERS = [
  { id: 'f1', left: '10%', delay: 0, duration: 5.6, size: 32 },
  { id: 'f2', left: '24%', delay: 0.9, duration: 6.4, size: 24 },
  { id: 'f3', left: '76%', delay: 0.4, duration: 5.8, size: 30 },
  { id: 'f4', left: '88%', delay: 1.2, duration: 6.2, size: 26 },
  { id: 'f5', left: '52%', delay: 1.7, duration: 6.8, size: 22 },
];

export function CelebrationScene({
  occasion,
  recipientName,
  accent,
  onAccentText,
  textColor,
  durationMs,
  candlesBlown,
  reducedMotion,
  onBlowCandles,
  onContinue,
}: CelebrationSceneProps) {
  const [sparkleSent, setSparkleSent] = useState(false);

  const fireConfettiBurst = (particleCount: number, spread: number) => {
    if (reducedMotion) {
      return;
    }
    try {
      void confetti({
        particleCount,
        spread,
        origin: { y: 0.62 },
        colors: [accent, textColor, '#FFE082', '#FF8FAB'],
        disableForReducedMotion: true,
      });
    } catch {
      // Ignore environments where canvas 2D context is unavailable.
    }
  };

  useEffect(() => {
    fireConfettiBurst(85, 82);

    return () => {
      try {
        confetti.reset();
      } catch {
        // Ignore cleanup failures without canvas support.
      }
    };
    // Intentionally fire once on scene mount per palette/motion setting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accent, reducedMotion, textColor]);

  useEffect(() => {
    const delayMs = candlesBlown ? 2400 : durationMs;
    const timer = window.setTimeout(onContinue, delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [candlesBlown, durationMs, onContinue]);

  const handleBlowCandlesClick = () => {
    onBlowCandles();
    fireConfettiBurst(55, 100);
  };

  const handleSendSparkle = () => {
    setSparkleSent(true);
    fireConfettiBurst(50, 90);
  };

  return (
    <motion.div
      key="celebration"
      initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.45, ease: 'easeOut' }}
      className="relative flex w-full max-w-md flex-col items-center text-center"
    >
      {/* Floating balloons (birthday) or glowing hearts (anniversary) */}
      {!reducedMotion ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          {FLOATERS.map((item, idx) => (
            <motion.div
              key={item.id}
              className="absolute -bottom-16 opacity-65"
              style={{
                left: item.left,
                width: item.size,
                height: item.size * 1.25,
                color: idx % 2 === 0 ? accent : textColor,
              }}
              initial={{ y: 0, x: 0, opacity: 0 }}
              animate={{
                y: -760,
                x: idx % 2 === 0 ? [0, 14, -10, 8] : [0, -14, 10, -8],
                opacity: [0, 0.75, 0.75, 0],
              }}
              transition={{
                duration: item.duration,
                delay: item.delay,
                repeat: Infinity,
                ease: 'easeOut',
              }}
            >
              {occasion === 'birthday' ? (
                <svg viewBox="0 0 32 42" className="h-full w-full">
                  <ellipse
                    cx="16"
                    cy="14"
                    rx="13"
                    ry="14"
                    fill="currentColor"
                  />
                  <ellipse
                    cx="11"
                    cy="9"
                    rx="3.5"
                    ry="5"
                    fill="#ffffff"
                    fillOpacity="0.35"
                  />
                  <path
                    d="M16 28 Q13 34 17 40"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                  />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="h-full w-full"
                  fill="currentColor"
                >
                  <path d="M12 21s-7-4.5-9.5-8.5C.8 9.7 2.5 5.8 6.4 5.2c2.2-.3 4.3.7 5.6 2.5 1.3-1.8 3.4-2.8 5.6-2.5 3.9.6 5.6 4.5 3.9 7.3C19 16.5 12 21 12 21z" />
                </svg>
              )}
            </motion.div>
          ))}
        </div>
      ) : null}

      {occasion === 'birthday' ? (
        <>
          <motion.div
            initial={reducedMotion ? undefined : { y: 24, scale: 0.88 }}
            animate={reducedMotion ? undefined : { y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 210, damping: 16 }}
            className="relative h-56 w-56 sm:h-64 sm:w-64"
          >
            {!reducedMotion && !candlesBlown ? (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute top-4 left-1/2 h-28 w-36 -translate-x-1/2 rounded-full blur-2xl"
                style={{ backgroundColor: '#ffd95c' }}
                animate={{ opacity: [0.22, 0.42, 0.22] }}
                transition={{
                  duration: 1.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            ) : null}

            <svg
              aria-hidden="true"
              viewBox="0 0 220 220"
              className="relative h-full w-full drop-shadow-2xl"
            >
              {/* Plate */}
              <ellipse
                cx="110"
                cy="188"
                rx="88"
                ry="12"
                fill="rgba(255,255,255,0.24)"
              />
              {/* Bottom tier */}
              <rect
                x="40"
                y="138"
                width="140"
                height="48"
                rx="12"
                fill="rgba(255,255,255,0.2)"
                stroke="rgba(255,255,255,0.42)"
                strokeWidth="2"
              />
              <path
                d="M40 150 Q62 164 84 150 T128 150 T180 150 L180 138 L40 138 Z"
                fill={accent}
                fillOpacity="0.92"
              />
              {/* Sprinkles */}
              <circle cx="66" cy="172" r="3" fill="#ffe082" />
              <circle cx="98" cy="170" r="3" fill="#ff8fab" />
              <circle cx="134" cy="173" r="3" fill="#ffffff" />
              <circle cx="158" cy="169" r="3" fill="#ffe082" />
              {/* Top tier */}
              <rect
                x="62"
                y="96"
                width="96"
                height="44"
                rx="10"
                fill="rgba(255,255,255,0.28)"
                stroke="rgba(255,255,255,0.48)"
                strokeWidth="2"
              />
              <path
                d="M62 108 Q82 120 102 108 T158 108 L158 96 L62 96 Z"
                fill="#ffffff"
                fillOpacity="0.9"
              />
              {/* Candles */}
              {[82, 110, 138].map((cx, idx) => (
                <g key={cx}>
                  <rect
                    x={cx - 4}
                    y={64}
                    width="8"
                    height="32"
                    rx="3"
                    fill={idx === 1 ? '#ffffff' : accent}
                  />
                  {!candlesBlown ? (
                    <motion.path
                      d={`M${cx} 44 C${cx + 8} 54, ${cx + 6} 64, ${cx} 64 C${cx - 6} 64, ${cx - 8} 54, ${cx} 44 Z`}
                      fill="#ffd95c"
                      animate={
                        reducedMotion
                          ? undefined
                          : {
                              scaleY: [1, 1.18, 0.92, 1.12, 1],
                              rotate: [0, -6, 5, -3, 0],
                            }
                      }
                      transition={
                        reducedMotion
                          ? undefined
                          : {
                              duration: 1.0 + idx * 0.14,
                              repeat: Infinity,
                              ease: 'easeInOut',
                            }
                      }
                      style={{ transformOrigin: `${cx}px 62px` }}
                    />
                  ) : !reducedMotion ? (
                    <>
                      <motion.circle
                        cx={cx}
                        cy={52}
                        r="5"
                        fill="#ffffff"
                        initial={{ opacity: 0.78, y: 0, x: 0, scale: 0.7 }}
                        animate={{ opacity: 0, y: -34, x: 8, scale: 2.1 }}
                        transition={{ duration: 1.2, ease: 'easeOut' }}
                      />
                      <motion.circle
                        cx={cx}
                        cy={48}
                        r="4"
                        fill={accent}
                        initial={{ opacity: 0.65, y: 0, x: 0, scale: 0.6 }}
                        animate={{ opacity: 0, y: -44, x: -10, scale: 1.6 }}
                        transition={{
                          duration: 1.4,
                          delay: 0.15,
                          ease: 'easeOut',
                        }}
                      />
                    </>
                  ) : null}
                </g>
              ))}
            </svg>
          </motion.div>

          <motion.h2
            key={candlesBlown ? 'wish-made' : 'happy-bday'}
            initial={reducedMotion ? undefined : { scale: 0.9, opacity: 0 }}
            animate={reducedMotion ? undefined : { scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 18 }}
            className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
            style={{ color: textColor }}
          >
            {candlesBlown
              ? `Wish made for ${recipientName}!`
              : `Happy Birthday, ${recipientName}!`}
          </motion.h2>

          {!candlesBlown ? (
            <motion.button
              type="button"
              onClick={handleBlowCandlesClick}
              whileHover={reducedMotion ? undefined : { scale: 1.04 }}
              whileTap={reducedMotion ? undefined : { scale: 0.95 }}
              className="mt-4 min-h-11 rounded-full border px-5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                borderColor: accent,
                color: accent,
                backgroundColor: `${accent}1e`,
                outlineColor: textColor,
              }}
            >
              Tap to blow out candles
            </motion.button>
          ) : (
            <p className="mt-3 text-sm opacity-85" style={{ color: textColor }}>
              May every wish come true.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="relative flex h-48 w-48 items-center justify-center">
            {!reducedMotion ? (
              <motion.span
                aria-hidden="true"
                className="absolute inset-0 rounded-full border-2"
                style={{ borderColor: accent }}
                animate={{ scale: [0.85, 1.35], opacity: [0.65, 0] }}
                transition={{
                  duration: 2.0,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
              />
            ) : null}
            <motion.div
              animate={reducedMotion ? undefined : { scale: [1, 1.09, 1] }}
              transition={
                reducedMotion
                  ? undefined
                  : { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }
              }
              className="relative flex h-40 w-40 items-center justify-center rounded-full border shadow-xl"
              style={{
                borderColor: `${accent}88`,
                backgroundColor: `${accent}22`,
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="h-24 w-24"
                fill={accent}
              >
                <path d="M60 100 C25 74 14 54 14 38 C14 24 25 14 38 14 C47 14 55 19 60 27 C65 19 73 14 82 14 C95 14 106 24 106 38 C106 54 95 74 60 100 Z" />
              </svg>
            </motion.div>
          </div>

          <h2
            className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl"
            style={{ color: textColor }}
          >
            Celebrating you, {recipientName}!
          </h2>

          <motion.button
            type="button"
            onClick={handleSendSparkle}
            whileTap={reducedMotion ? undefined : { scale: 0.95 }}
            className="mt-4 min-h-11 rounded-full border px-5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              borderColor: accent,
              color: accent,
              backgroundColor: `${accent}1e`,
              outlineColor: textColor,
            }}
          >
            {sparkleSent ? 'Sparkle sent!' : 'Send a sparkle'}
          </motion.button>
        </>
      )}

      <motion.button
        type="button"
        onClick={onContinue}
        whileHover={reducedMotion ? undefined : { scale: 1.04 }}
        whileTap={reducedMotion ? undefined : { scale: 0.96 }}
        className="mt-7 min-h-12 min-w-44 rounded-full px-7 py-3 text-base font-semibold shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          backgroundColor: accent,
          color: onAccentText,
          outlineColor: textColor,
        }}
      >
        Continue
      </motion.button>
    </motion.div>
  );
}
