import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import type { RevealPhoto } from '../types.ts';

interface GallerySceneProps {
  photos: ReadonlyArray<RevealPhoto>;
  photoIndex: number;
  photoDirection: 1 | -1;
  accent: string;
  onAccentText: string;
  textColor: string;
  reducedMotion: boolean;
  onPrev: () => void;
  onNextPhoto: () => void;
  onGoTo: (index: number) => void;
  onContinue: () => void;
}

const SWIPE_OFFSET_THRESHOLD = 55;
const SWIPE_VELOCITY_THRESHOLD = 380;

const HEART_OFFSETS = [
  { id: 'h1', x: -24, y: -56, scale: 1.0, delay: 0 },
  { id: 'h2', x: 0, y: -74, scale: 1.25, delay: 0.05 },
  { id: 'h3', x: 26, y: -52, scale: 0.9, delay: 0.1 },
];

export function GalleryScene({
  photos,
  photoIndex,
  photoDirection,
  accent,
  onAccentText,
  textColor,
  reducedMotion,
  onPrev,
  onNextPhoto,
  onGoTo,
  onContinue,
}: GallerySceneProps) {
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const burstTimerRef = useRef<number | null>(null);

  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-180, 0, 180], [-7, 0, 7]);

  const safeIndex = Math.min(Math.max(photoIndex, 0), photos.length - 1);
  const currentPhoto = photos[safeIndex];
  const canGoPrev = safeIndex > 0;
  const canGoNext = safeIndex < photos.length - 1;
  const isCurrentLiked = currentPhoto
    ? likedIds.includes(currentPhoto.id)
    : false;

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' && canGoPrev) {
        onPrev();
      } else if (event.key === 'ArrowRight' && canGoNext) {
        onNextPhoto();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [canGoNext, canGoPrev, onNextPhoto, onPrev]);

  const triggerLike = (photoId: string) => {
    setLikedIds((prev) => (prev.includes(photoId) ? prev : [...prev, photoId]));
    setHeartBurstKey((prev) => prev + 1);
    setShowHeartBurst(true);
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
    }
    burstTimerRef.current = window.setTimeout(() => {
      setShowHeartBurst(false);
      burstTimerRef.current = null;
    }, 800);
  };

  const handleToggleLike = () => {
    if (!currentPhoto) {
      return;
    }
    if (isCurrentLiked) {
      setLikedIds((prev) => prev.filter((id) => id !== currentPhoto.id));
    } else {
      triggerLike(currentPhoto.id);
    }
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    dragX.set(0);
    if (
      (info.offset.x < -SWIPE_OFFSET_THRESHOLD ||
        info.velocity.x < -SWIPE_VELOCITY_THRESHOLD) &&
      canGoNext
    ) {
      onNextPhoto();
    } else if (
      (info.offset.x > SWIPE_OFFSET_THRESHOLD ||
        info.velocity.x > SWIPE_VELOCITY_THRESHOLD) &&
      canGoPrev
    ) {
      onPrev();
    }
  };

  if (!currentPhoto) {
    return null;
  }

  return (
    <motion.div
      key="gallery"
      initial={{ opacity: 0, y: reducedMotion ? 0 : 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -14 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.45, ease: 'easeOut' }}
      className="flex w-full max-w-lg flex-col items-center"
    >
      <div className="flex w-full items-center justify-between px-1">
        <h2
          className="text-lg font-semibold tracking-tight sm:text-xl"
          style={{ color: textColor }}
        >
          Favorite memories
        </h2>
        <span
          className="rounded-full border px-3 py-0.5 text-xs font-medium"
          style={{
            borderColor: 'rgba(255,255,255,0.28)',
            color: textColor,
          }}
        >
          {safeIndex + 1} / {photos.length}
        </span>
      </div>

      {/* Polaroid-style draggable card */}
      <div className="relative mt-4 w-full" style={{ perspective: 900 }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.figure
            key={currentPhoto.id}
            drag={photos.length > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.28}
            onDragEnd={handleDragEnd}
            onDoubleClick={() => triggerLike(currentPhoto.id)}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    x: photoDirection * 64,
                    rotate: photoDirection * 4,
                    scale: 0.95,
                  }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 1, x: 0, rotate: 0, scale: 1 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    x: photoDirection * -64,
                    rotate: photoDirection * -4,
                    scale: 0.95,
                  }
            }
            transition={{
              duration: reducedMotion ? 0.2 : 0.36,
              ease: 'easeOut',
            }}
            className="relative w-full cursor-grab overflow-hidden rounded-2xl border border-white/25 bg-black/28 shadow-2xl select-none active:cursor-grabbing"
            style={{
              touchAction: 'pan-y',
              x: reducedMotion ? 0 : dragX,
              rotate: reducedMotion ? 0 : dragRotate,
            }}
          >
            <div className="relative overflow-hidden">
              <motion.img
                src={currentPhoto.url}
                alt={currentPhoto.alt}
                loading="lazy"
                decoding="async"
                draggable={false}
                initial={reducedMotion ? undefined : { scale: 1.07 }}
                animate={reducedMotion ? undefined : { scale: 1 }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
                className="aspect-[4/3] w-full object-cover"
              />

              {/* Floating hearts reaction burst */}
              {!reducedMotion && showHeartBurst ? (
                <div
                  key={heartBurstKey}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  {HEART_OFFSETS.map((heart) => (
                    <motion.span
                      key={`${heartBurstKey}-${heart.id}`}
                      className="absolute text-3xl"
                      style={{ color: accent }}
                      initial={{ x: 0, y: 8, opacity: 0, scale: 0.4 }}
                      animate={{
                        x: heart.x,
                        y: heart.y,
                        opacity: [0, 1, 0],
                        scale: [0.4, heart.scale, 0.7],
                      }}
                      transition={{
                        duration: 0.72,
                        delay: heart.delay,
                        ease: 'easeOut',
                      }}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-9 w-9 drop-shadow-lg"
                        fill="currentColor"
                      >
                        <path d="M12 21s-7-4.5-9.5-8.5C.8 9.7 2.5 5.8 6.4 5.2c2.2-.3 4.3.7 5.6 2.5 1.3-1.8 3.4-2.8 5.6-2.5 3.9.6 5.6 4.5 3.9 7.3C19 16.5 12 21 12 21z" />
                      </svg>
                    </motion.span>
                  ))}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleToggleLike}
                aria-pressed={isCurrentLiked}
                aria-label={
                  isCurrentLiked ? 'Remove heart reaction' : 'Love this memory'
                }
                className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/40 backdrop-blur-sm transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  color: isCurrentLiked ? accent : '#ffffff',
                  outlineColor: accent,
                }}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill={isCurrentLiked ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 21s-7-4.5-9.5-8.5C.8 9.7 2.5 5.8 6.4 5.2c2.2-.3 4.3.7 5.6 2.5 1.3-1.8 3.4-2.8 5.6-2.5 3.9.6 5.6 4.5 3.9 7.3C19 16.5 12 21 12 21z" />
                </svg>
              </button>
            </div>

            {currentPhoto.caption ? (
              <figcaption
                className="px-4 py-3 text-center text-sm"
                style={{ color: textColor }}
              >
                {currentPhoto.caption}
              </figcaption>
            ) : null}
          </motion.figure>
        </AnimatePresence>
      </div>

      {photos.length > 1 ? (
        <div className="mt-4 flex w-full items-center justify-between gap-2">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canGoPrev}
            aria-label="Previous photo"
            className="min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-35"
            style={{
              color: textColor,
              borderColor: 'rgba(255,255,255,0.28)',
              outlineColor: accent,
            }}
          >
            Prev
          </button>

          <div className="flex items-center gap-2" aria-label="Choose photo">
            {photos.map((photo, index) => {
              const active = index === safeIndex;
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => onGoTo(index)}
                  aria-label={`View photo ${index + 1}`}
                  aria-current={active ? 'true' : undefined}
                  className="h-3 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    width: active ? '1.75rem' : '0.75rem',
                    backgroundColor: active ? accent : textColor,
                    opacity: active ? 1 : 0.35,
                    outlineColor: accent,
                  }}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={onNextPhoto}
            disabled={!canGoNext}
            aria-label="Next photo"
            className="min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-35"
            style={{
              color: textColor,
              borderColor: 'rgba(255,255,255,0.28)',
              outlineColor: accent,
            }}
          >
            Next photo
          </button>
        </div>
      ) : null}

      <p className="mt-3 text-xs opacity-65" style={{ color: textColor }}>
        {photos.length > 1
          ? 'Swipe photos or double-tap for hearts'
          : 'Double-tap photo for hearts, or tap Next'}
      </p>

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
