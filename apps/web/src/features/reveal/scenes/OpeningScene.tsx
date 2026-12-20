import { useEffect } from 'react';
import { motion } from 'framer-motion';

interface OpeningSceneProps {
  accent: string;
  textColor: string;
  ribbonColor: string;
  reducedMotion: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

const BURST_PARTICLES = Array.from({ length: 18 }, (_, index) => {
  const angle = (index / 18) * Math.PI * 2;
  const ring = index % 2 === 0 ? 128 : 82;
  return {
    id: `burst-${index}`,
    tx: Math.round(Math.cos(angle) * ring),
    ty: Math.round(Math.sin(angle) * ring) - 26,
    size: index % 3 === 0 ? 14 : 7,
    star: index % 3 === 0,
  };
});

export function OpeningScene({
  accent,
  textColor,
  ribbonColor,
  reducedMotion,
  onComplete,
  onSkip,
}: OpeningSceneProps) {
  useEffect(() => {
    const durationMs = reducedMotion ? 450 : 1650;
    const timer = window.setTimeout(onComplete, durationMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [onComplete, reducedMotion]);

  return (
    <motion.div
      key="opening"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.3 }}
      className="flex w-full max-w-md flex-col items-center text-center"
    >
      <div className="relative flex h-64 w-64 items-center justify-center">
        {reducedMotion ? (
          <motion.div
            initial={{ opacity: 0.3, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35 }}
            className="text-xl font-semibold"
            style={{ color: accent }}
          >
            Opening your surprise...
          </motion.div>
        ) : (
          <>
            {/* Rotating sunburst rays */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute h-72 w-72 rounded-full"
              style={{
                background: `repeating-conic-gradient(from 0deg, ${accent}55 0deg 10deg, transparent 10deg 30deg)`,
                maskImage:
                  'radial-gradient(circle, rgba(0,0,0,0.95) 0%, transparent 68%)',
                WebkitMaskImage:
                  'radial-gradient(circle, rgba(0,0,0,0.95) 0%, transparent 68%)',
              }}
              initial={{ scale: 0.15, opacity: 0, rotate: 0 }}
              animate={{
                scale: [0.15, 1.35, 1.5],
                opacity: [0, 0.9, 0],
                rotate: [0, 48, 72],
              }}
              transition={{ duration: 1.3, delay: 0.16, ease: 'easeOut' }}
            />

            {/* Dual expanding shockwave rings */}
            {[0, 0.14].map((delay, idx) => (
              <motion.span
                key={`ring-${idx}`}
                aria-hidden="true"
                className="pointer-events-none absolute h-32 w-32 rounded-full"
                style={{
                  border: `3px solid ${idx === 0 ? accent : '#ffffff'}`,
                }}
                initial={{ scale: 0.35, opacity: 0 }}
                animate={{ scale: [0.35, 2.35], opacity: [0.9, 0] }}
                transition={{
                  duration: 0.95,
                  delay: 0.18 + delay,
                  ease: 'easeOut',
                }}
              />
            ))}

            {/* Radial light burst core */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute h-44 w-44 rounded-full"
              style={{
                background: `radial-gradient(circle, #ffffff 0%, ${accent} 40%, transparent 72%)`,
              }}
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: [0.2, 2.4, 2.9], opacity: [0, 0.95, 0] }}
              transition={{ duration: 1.15, delay: 0.16, ease: 'easeOut' }}
            />

            {/* Two rings of radial sparkles & stars */}
            {BURST_PARTICLES.map((particle, idx) => (
              <motion.span
                key={particle.id}
                aria-hidden="true"
                className="pointer-events-none absolute"
                style={{
                  width: particle.size,
                  height: particle.size,
                  color: idx % 2 === 0 ? accent : '#ffffff',
                }}
                initial={{ x: 0, y: 12, opacity: 0, scale: 0.2, rotate: 0 }}
                animate={{
                  x: particle.tx,
                  y: particle.ty,
                  opacity: [0, 1, 0],
                  scale: [0.3, 1.25, 0.15],
                  rotate: particle.star ? 140 : 0,
                }}
                transition={{
                  duration: 1.1,
                  delay: 0.18 + (idx % 3) * 0.05,
                  ease: 'easeOut',
                }}
              >
                {particle.star ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="h-full w-full"
                    fill="currentColor"
                  >
                    <path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4z" />
                  </svg>
                ) : (
                  <span
                    className="block h-full w-full rounded-full"
                    style={{
                      backgroundColor: idx % 2 === 0 ? accent : '#ffffff',
                    }}
                  />
                )}
              </motion.span>
            ))}

            {/* Animated popping box */}
            <svg
              aria-hidden="true"
              viewBox="0 0 220 220"
              className="relative h-56 w-56 overflow-visible drop-shadow-2xl"
            >
              {/* Popping lid */}
              <motion.g
                initial={{ y: 0, rotate: 0, opacity: 1 }}
                animate={{
                  y: [0, 8, -108, -142],
                  x: [0, 0, -24, -44],
                  rotate: [0, -3, -38, -52],
                  opacity: [1, 1, 0.92, 0],
                }}
                transition={{
                  duration: 1.2,
                  times: [0, 0.16, 0.72, 1],
                  ease: 'easeOut',
                }}
                style={{ transformOrigin: '110px 85px' }}
              >
                <rect
                  x="34"
                  y="68"
                  width="152"
                  height="34"
                  rx="10"
                  fill="rgba(255,255,255,0.24)"
                  stroke="rgba(255,255,255,0.7)"
                  strokeWidth="2.5"
                />
                <rect x="98" y="68" width="24" height="34" fill={ribbonColor} />
                <path
                  d="M110 68 C82 30, 44 36, 60 62 C68 74, 92 70, 110 68 Z"
                  fill={ribbonColor}
                />
                <path
                  d="M110 68 C138 30, 176 36, 160 62 C152 74, 128 70, 110 68 Z"
                  fill={ribbonColor}
                />
                <circle cx="110" cy="66" r="10" fill={ribbonColor} />
              </motion.g>

              {/* Upward golden beam inside box */}
              <motion.polygon
                points="58,98 162,98 192,-24 28,-24"
                fill={accent}
                initial={{ opacity: 0, scaleY: 0.1 }}
                animate={{ opacity: [0, 0.55, 0], scaleY: [0.1, 1, 1.15] }}
                transition={{ duration: 0.95, delay: 0.2, ease: 'easeOut' }}
                style={{ transformOrigin: '110px 98px' }}
              />

              {/* Base body */}
              <motion.g
                animate={{
                  scaleY: [1, 0.86, 1.08, 1],
                  scaleX: [1, 1.1, 0.95, 1],
                }}
                transition={{ duration: 0.72, ease: 'easeOut' }}
                style={{ transformOrigin: '110px 190px' }}
              >
                <rect
                  x="44"
                  y="98"
                  width="132"
                  height="92"
                  rx="14"
                  fill="rgba(255,255,255,0.22)"
                  stroke="rgba(255,255,255,0.55)"
                  strokeWidth="2.5"
                />
                <rect x="98" y="98" width="24" height="92" fill={ribbonColor} />
                <rect
                  x="44"
                  y="134"
                  width="132"
                  height="16"
                  fill={ribbonColor}
                  fillOpacity="0.9"
                />
              </motion.g>
            </svg>
          </>
        )}
      </div>

      {!reducedMotion ? (
        <motion.p
          initial={{ opacity: 0, scale: 0.85, y: 8 }}
          animate={{ opacity: [0, 1, 1], scale: [0.85, 1.06, 1], y: 0 }}
          transition={{ duration: 0.55, delay: 0.3 }}
          className="mt-2 text-lg font-semibold tracking-tight"
          style={{ color: accent }}
        >
          Here comes your surprise...
        </motion.p>
      ) : null}

      <button
        type="button"
        onClick={onSkip}
        className="mt-5 min-h-11 rounded-full border px-5 py-2 text-sm font-medium transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          color: textColor,
          borderColor: 'rgba(255,255,255,0.32)',
          backgroundColor: 'rgba(0,0,0,0.18)',
          outlineColor: accent,
        }}
      >
        Skip
      </button>
    </motion.div>
  );
}
