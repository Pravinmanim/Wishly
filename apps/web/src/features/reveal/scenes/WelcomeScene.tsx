import { motion } from 'framer-motion';
import type { OccasionKind } from '../types.ts';

interface WelcomeSceneProps {
  occasion: OccasionKind;
  recipientName: string;
  senderName: string;
  accent: string;
  onAccentText: string;
  textColor: string;
  hasAudioTrack: boolean;
  reducedMotion: boolean;
  onStart: () => void;
}

export function WelcomeScene({
  occasion,
  recipientName,
  senderName,
  accent,
  onAccentText,
  textColor,
  hasAudioTrack,
  reducedMotion,
  onStart,
}: WelcomeSceneProps) {
  const occasionLabel =
    occasion === 'birthday' ? 'Birthday surprise' : 'Special surprise';

  return (
    <motion.div
      key="welcome"
      initial={{ opacity: 0, y: reducedMotion ? 0 : 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{
        opacity: 0,
        scale: reducedMotion ? 1 : 0.96,
        y: reducedMotion ? 0 : -14,
      }}
      transition={{ duration: reducedMotion ? 0.2 : 0.5, ease: 'easeOut' }}
      className="flex w-full max-w-lg flex-col items-center text-center"
    >
      {/* Floating emblem with spinning dashed orbit */}
      <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
        {!reducedMotion ? (
          <motion.span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-dashed"
            style={{ borderColor: `${accent}88` }}
            animate={{ rotate: 360 }}
            transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
          />
        ) : null}
        <motion.div
          animate={
            reducedMotion ? undefined : { y: [0, -6, 0], rotate: [-2, 2, -2] }
          }
          transition={
            reducedMotion
              ? undefined
              : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
          }
          className="flex h-14 w-14 items-center justify-center rounded-2xl border shadow-lg backdrop-blur-sm"
          style={{
            borderColor: `${accent}80`,
            backgroundColor: `${accent}24`,
            color: accent,
          }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-7 w-7"
            fill="currentColor"
          >
            <path d="M12 2l2.1 6.4L20.5 10l-6.4 2.1L12 18.5l-2.1-6.4L3.5 10l6.4-1.6z" />
          </svg>
        </motion.div>
      </div>

      <motion.span
        initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.88 }}
        animate={{ opacity: 0.95, scale: 1 }}
        transition={{
          delay: reducedMotion ? 0 : 0.1,
          type: 'spring',
          stiffness: 260,
          damping: 20,
        }}
        className="rounded-full border px-4 py-1 text-xs font-medium tracking-wide uppercase"
        style={{
          borderColor: `${accent}80`,
          color: accent,
          backgroundColor: `${accent}18`,
        }}
      >
        {occasionLabel}
      </motion.span>

      <motion.h1
        initial={{ opacity: 0, y: reducedMotion ? 0 : 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          delay: reducedMotion ? 0 : 0.18,
          duration: reducedMotion ? 0.2 : 0.55,
          ease: 'easeOut',
        }}
        className="mt-5 text-3xl font-semibold tracking-tight sm:text-5xl"
        style={{ color: textColor }}
      >
        A surprise for {recipientName}
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
        animate={{ opacity: 0.88, y: 0 }}
        transition={{
          delay: reducedMotion ? 0 : 0.32,
          duration: reducedMotion ? 0.2 : 0.5,
        }}
        className="mt-4 text-base sm:text-lg"
        style={{ color: textColor }}
      >
        From {senderName}
      </motion.p>

      <motion.div
        initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          delay: reducedMotion ? 0 : 0.42,
          type: 'spring',
          stiffness: 240,
          damping: 18,
        }}
        className="relative mt-10"
      >
        {!reducedMotion ? (
          <>
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full"
              style={{ border: `2px solid ${accent}` }}
              animate={{ scale: [1, 1.22, 1], opacity: [0.55, 0, 0.55] }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-full"
              style={{ border: `1px solid ${accent}` }}
              animate={{ scale: [0.95, 1.32, 0.95], opacity: [0, 0.35, 0] }}
              transition={{
                duration: 2.2,
                delay: 0.45,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          </>
        ) : null}

        <motion.button
          type="button"
          onClick={onStart}
          whileHover={reducedMotion ? undefined : { scale: 1.06, y: -2 }}
          whileTap={reducedMotion ? undefined : { scale: 0.95 }}
          className="relative min-h-12 min-w-48 overflow-hidden rounded-full px-8 py-3.5 text-base font-semibold shadow-xl transition focus-visible:outline-2 focus-visible:outline-offset-4"
          style={{
            backgroundColor: accent,
            color: onAccentText,
            outlineColor: textColor,
          }}
        >
          {!reducedMotion ? (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-20deg] bg-white/35"
              animate={{ x: ['0%', '480%'] }}
              transition={{
                duration: 2.6,
                repeat: Infinity,
                repeatDelay: 1.4,
                ease: 'easeInOut',
              }}
            />
          ) : null}
          <span className="relative z-10">Start</span>
        </motion.button>
      </motion.div>

      <p className="mt-5 text-xs opacity-70" style={{ color: textColor }}>
        {hasAudioTrack
          ? 'Tap Start to begin with music'
          : 'Tap Start — then tap anywhere for sparkles'}
      </p>
    </motion.div>
  );
}
