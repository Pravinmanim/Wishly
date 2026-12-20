import { motion } from 'framer-motion';

interface AmbientBackdropProps {
  accent: string;
  reducedMotion: boolean;
}

const SPARKLES = [
  {
    id: 's1',
    x: '10%',
    y: '16%',
    size: 6,
    delay: 0,
    duration: 5.5,
    star: true,
  },
  {
    id: 's2',
    x: '86%',
    y: '14%',
    size: 5,
    delay: 1.0,
    duration: 6.2,
    star: false,
  },
  {
    id: 's3',
    x: '20%',
    y: '74%',
    size: 7,
    delay: 0.6,
    duration: 7.0,
    star: true,
  },
  {
    id: 's4',
    x: '78%',
    y: '68%',
    size: 5,
    delay: 1.8,
    duration: 5.8,
    star: false,
  },
  {
    id: 's5',
    x: '48%',
    y: '10%',
    size: 6,
    delay: 2.2,
    duration: 6.6,
    star: true,
  },
  {
    id: 's6',
    x: '91%',
    y: '44%',
    size: 5,
    delay: 0.4,
    duration: 6.0,
    star: false,
  },
  {
    id: 's7',
    x: '7%',
    y: '48%',
    size: 6,
    delay: 1.5,
    duration: 6.8,
    star: true,
  },
  {
    id: 's8',
    x: '64%',
    y: '86%',
    size: 5,
    delay: 2.6,
    duration: 5.4,
    star: false,
  },
  {
    id: 's9',
    x: '34%',
    y: '28%',
    size: 4,
    delay: 0.9,
    duration: 6.4,
    star: false,
  },
  {
    id: 's10',
    x: '70%',
    y: '30%',
    size: 6,
    delay: 1.9,
    duration: 5.9,
    star: true,
  },
  {
    id: 's11',
    x: '15%',
    y: '88%',
    size: 4,
    delay: 2.8,
    duration: 6.1,
    star: false,
  },
  {
    id: 's12',
    x: '54%',
    y: '62%',
    size: 4,
    delay: 0.3,
    duration: 7.2,
    star: false,
  },
];

export function AmbientBackdrop({
  accent,
  reducedMotion,
}: AmbientBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      {/* Breathing aurora orbs */}
      <motion.div
        className="absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full opacity-25 blur-3xl sm:h-[30rem] sm:w-[30rem]"
        style={{
          background: `radial-gradient(circle, ${accent} 0%, transparent 70%)`,
        }}
        animate={
          reducedMotion
            ? undefined
            : { scale: [1, 1.15, 0.96, 1], y: [0, 18, -10, 0] }
        }
        transition={
          reducedMotion
            ? undefined
            : { duration: 11, repeat: Infinity, ease: 'easeInOut' }
        }
      />
      <motion.div
        className="absolute -bottom-28 right-0 h-72 w-72 rounded-full opacity-20 blur-3xl sm:h-96 sm:w-96"
        style={{
          background: `radial-gradient(circle, ${accent} 0%, transparent 72%)`,
        }}
        animate={
          reducedMotion
            ? undefined
            : { scale: [1, 1.2, 1], x: [0, -24, 0], y: [0, -16, 0] }
        }
        transition={
          reducedMotion
            ? undefined
            : { duration: 13, repeat: Infinity, ease: 'easeInOut' }
        }
      />
      <motion.div
        className="absolute top-1/3 -left-24 h-64 w-64 rounded-full opacity-15 blur-3xl sm:h-80 sm:w-80"
        style={{
          background: `radial-gradient(circle, #ffffff 0%, ${accent} 45%, transparent 74%)`,
        }}
        animate={
          reducedMotion
            ? undefined
            : { scale: [0.95, 1.14, 0.95], x: [0, 22, 0] }
        }
        transition={
          reducedMotion
            ? undefined
            : { duration: 15, repeat: Infinity, ease: 'easeInOut' }
        }
      />

      {!reducedMotion
        ? SPARKLES.map((sparkle) => (
            <motion.span
              key={sparkle.id}
              className="absolute"
              style={{
                left: sparkle.x,
                top: sparkle.y,
                width: sparkle.size * (sparkle.star ? 2.4 : 1),
                height: sparkle.size * (sparkle.star ? 2.4 : 1),
                color: accent,
              }}
              initial={{ opacity: 0.14, scale: 0.75, y: 0, rotate: 0 }}
              animate={{
                opacity: [0.14, 0.9, 0.2],
                scale: [0.75, 1.35, 0.8],
                y: [0, -18, 0],
                rotate: sparkle.star ? [0, 22, -14, 0] : 0,
              }}
              transition={{
                duration: sparkle.duration,
                delay: sparkle.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              {sparkle.star ? (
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
                  style={{ backgroundColor: accent }}
                />
              )}
            </motion.span>
          ))
        : null}
    </div>
  );
}
