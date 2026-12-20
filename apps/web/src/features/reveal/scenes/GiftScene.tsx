import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
} from 'framer-motion';
import type { TemplateGiftboxConfig } from '../types.ts';

interface GiftSceneProps {
  recipientName: string;
  accent: string;
  textColor: string;
  giftbox: TemplateGiftboxConfig;
  reducedMotion: boolean;
  onOpenGift: () => void;
}

const TEASE_MESSAGES = [
  'Something bright is hiding inside...',
  'Ooh! Did you just hear it rattle?',
  'Almost ready — tap the box to open!',
];

const PEEK_SPARKS = [
  { id: 'ps1', x: -58, y: -42, size: 7 },
  { id: 'ps2', x: -24, y: -64, size: 6 },
  { id: 'ps3', x: 18, y: -68, size: 8 },
  { id: 'ps4', x: 54, y: -44, size: 6 },
  { id: 'ps5', x: 0, y: -76, size: 9 },
  { id: 'ps6', x: 40, y: -28, size: 5 },
];

export function GiftScene({
  recipientName,
  accent,
  textColor,
  giftbox,
  reducedMotion,
  onOpenGift,
}: GiftSceneProps) {
  const [shakeCount, setShakeCount] = useState(0);
  const [isShaking, setIsShaking] = useState(false);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  const rotateX = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 220, damping: 18 });

  const ribbonColor = giftbox.ribbon;
  const boxBodyColor = giftbox.style === 'elegant' ? '#ffffff22' : '#ffffff26';

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (reducedMotion) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    rotateY.set(px * 18);
    rotateX.set(-py * 14);
  };

  const handlePointerLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  const handleShakePeek = () => {
    setShakeCount((prev) => prev + 1);
    setIsShaking(true);
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = window.setTimeout(() => {
      setIsShaking(false);
      shakeTimerRef.current = null;
    }, 520);
  };

  const teaserMessage =
    shakeCount === 0
      ? `Made just for you, ${recipientName}`
      : TEASE_MESSAGES[Math.min(shakeCount - 1, TEASE_MESSAGES.length - 1)];

  return (
    <motion.div
      key="gift"
      initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: reducedMotion ? 1 : 1.08 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.45, ease: 'easeOut' }}
      className="flex w-full max-w-md flex-col items-center text-center"
    >
      <AnimatePresence mode="wait">
        <motion.p
          key={teaserMessage}
          initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
          animate={{ opacity: 0.88, y: 0 }}
          exit={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
          transition={{ duration: 0.22 }}
          className="min-h-6 text-sm font-medium sm:text-base"
          style={{ color: textColor }}
        >
          {teaserMessage}
        </motion.p>
      </AnimatePresence>

      <div
        className="relative mt-8 flex items-center justify-center"
        style={{ perspective: 900 }}
      >
        {!reducedMotion ? (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute h-56 w-56 rounded-full blur-2xl sm:h-68 sm:w-68"
            style={{ backgroundColor: accent }}
            animate={{
              opacity: isShaking ? [0.35, 0.58, 0.3] : [0.18, 0.36, 0.18],
              scale: isShaking ? [1, 1.18, 1] : [0.95, 1.1, 0.95],
            }}
            transition={{
              duration: isShaking ? 0.5 : 2.8,
              repeat: isShaking ? 0 : Infinity,
              ease: 'easeInOut',
            }}
          />
        ) : null}

        {/* Peek sparkles escaping when user shakes the box */}
        {!reducedMotion && isShaking
          ? PEEK_SPARKS.map((spark, idx) => (
              <motion.span
                key={`${shakeCount}-${spark.id}`}
                aria-hidden="true"
                className="pointer-events-none absolute rounded-full"
                style={{
                  width: spark.size,
                  height: spark.size,
                  backgroundColor: idx % 2 === 0 ? accent : '#ffffff',
                }}
                initial={{ x: 0, y: -18, opacity: 1, scale: 0.4 }}
                animate={{
                  x: spark.x,
                  y: spark.y,
                  opacity: 0,
                  scale: 1.25,
                }}
                transition={{ duration: 0.52, ease: 'easeOut' }}
              />
            ))
          : null}

        <motion.button
          type="button"
          onClick={onOpenGift}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          aria-label="Tap to open your gift"
          animate={
            reducedMotion
              ? undefined
              : isShaking
                ? {
                    rotate: [0, -10, 10, -8, 8, -3, 0],
                    scale: [1, 1.07, 1.05, 1.08, 1],
                    y: [0, -14, -4, -10, 0],
                  }
                : {
                    y: [0, -11, 0, -4, 0],
                    rotate: [0, -2.5, 2.5, -1.5, 0],
                  }
          }
          transition={
            reducedMotion
              ? undefined
              : isShaking
                ? { duration: 0.5, ease: 'easeInOut' }
                : {
                    duration: 3.1,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }
          }
          whileHover={reducedMotion ? undefined : { scale: 1.07 }}
          whileTap={
            reducedMotion ? undefined : { scale: 0.9, y: 8, rotate: -3 }
          }
          style={{
            rotateX: reducedMotion ? 0 : rotateX,
            rotateY: reducedMotion ? 0 : rotateY,
            outlineColor: accent,
          }}
          className="relative flex h-56 w-56 cursor-pointer items-center justify-center rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 sm:h-64 sm:w-64"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 220 220"
            className="h-full w-full overflow-visible drop-shadow-2xl"
          >
            {/* Ground shadow */}
            <ellipse
              cx="110"
              cy="196"
              rx="70"
              ry="12"
              fill="#000000"
              fillOpacity="0.34"
            />
            {/* Box body */}
            <rect
              x="44"
              y="98"
              width="132"
              height="92"
              rx="14"
              fill={boxBodyColor}
              stroke="rgba(255,255,255,0.48)"
              strokeWidth="2.5"
            />
            {/* Vertical ribbon on body */}
            <rect x="98" y="98" width="24" height="92" fill={ribbonColor} />
            {/* Horizontal ribbon */}
            <rect
              x="44"
              y="134"
              width="132"
              height="16"
              fill={ribbonColor}
              fillOpacity="0.9"
            />
            {/* Glowing seam line peeking out under lid */}
            {!reducedMotion ? (
              <motion.rect
                x="44"
                y="97"
                width="132"
                height="5"
                rx="2"
                fill="#fff6cc"
                animate={{
                  opacity: isShaking ? [0.4, 1, 0.4] : [0.15, 0.65, 0.15],
                }}
                transition={{
                  duration: isShaking ? 0.3 : 2.1,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            ) : null}
            {/* Animated lid that peeks upward when shaking */}
            <motion.g
              animate={
                reducedMotion
                  ? undefined
                  : isShaking
                    ? { y: [0, -16, -2, -12, 0], rotate: [0, -6, 5, -4, 0] }
                    : undefined
              }
              transition={{ duration: 0.48, ease: 'easeOut' }}
              style={{ transformOrigin: '110px 85px' }}
            >
              <rect
                x="34"
                y="68"
                width="152"
                height="34"
                rx="10"
                fill={boxBodyColor}
                stroke="rgba(255,255,255,0.58)"
                strokeWidth="2.5"
              />
              <rect x="98" y="68" width="24" height="34" fill={ribbonColor} />
              {/* Bow tails */}
              <path
                d="M104 70 Q86 86 78 96"
                stroke={ribbonColor}
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M116 70 Q134 86 142 96"
                stroke={ribbonColor}
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
              {/* Bow loops */}
              <path
                d="M110 68 C82 30, 44 36, 60 62 C68 74, 92 70, 110 68 Z"
                fill={ribbonColor}
              />
              <path
                d="M110 68 C138 30, 176 36, 160 62 C152 74, 128 70, 110 68 Z"
                fill={ribbonColor}
              />
              <circle cx="110" cy="66" r="10" fill={ribbonColor} />
              <circle
                cx="110"
                cy="66"
                r="4"
                fill="#ffffff"
                fillOpacity="0.48"
              />
            </motion.g>
            {/* Sparkle highlight */}
            <circle cx="62" cy="118" r="5" fill="#ffffff" fillOpacity="0.34" />
          </svg>
        </motion.button>
      </div>

      <motion.p
        animate={reducedMotion ? undefined : { opacity: [0.68, 1, 0.68] }}
        transition={
          reducedMotion
            ? undefined
            : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
        }
        className="mt-6 text-lg font-semibold tracking-tight sm:text-xl"
        style={{ color: accent }}
      >
        Tap to open
      </motion.p>

      <motion.button
        type="button"
        onClick={handleShakePeek}
        whileTap={reducedMotion ? undefined : { scale: 0.94 }}
        className="mt-4 min-h-10 rounded-full border px-4 py-1.5 text-xs font-medium opacity-85 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          color: textColor,
          borderColor: 'rgba(255,255,255,0.28)',
          backgroundColor: 'rgba(0,0,0,0.18)',
          outlineColor: accent,
        }}
      >
        {shakeCount === 0 ? 'Shake for a peek' : 'Shake again'}
      </motion.button>
    </motion.div>
  );
}
