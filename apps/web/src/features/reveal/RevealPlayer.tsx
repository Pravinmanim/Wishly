import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AmbientBackdrop } from './components/AmbientBackdrop.tsx';
import { RevealProgress } from './components/RevealProgress.tsx';
import {
  INITIAL_REVEAL_STATE,
  getVisibleSteps,
  revealReducer,
  splitLetterLines,
} from './revealMachine.ts';
import { parseRevealSurpriseData } from './schemas.ts';
import { CelebrationScene } from './scenes/CelebrationScene.tsx';
import { FinalScene } from './scenes/FinalScene.tsx';
import { GalleryScene } from './scenes/GalleryScene.tsx';
import { GiftScene } from './scenes/GiftScene.tsx';
import { LetterScene } from './scenes/LetterScene.tsx';
import { OpeningScene } from './scenes/OpeningScene.tsx';
import { WelcomeScene } from './scenes/WelcomeScene.tsx';
import type { RevealEventName, RevealSurpriseData } from './types.ts';
import { MysteryCardModal } from '../sharing/MysteryCardModal.tsx';
import { WishlyMomentModal } from '../sharing/WishlyMomentModal.tsx';
import { useReducedMotion } from './useReducedMotion.ts';
import { useRevealAudio } from './useRevealAudio.ts';

const FONT_STACK =
  "'Inter', 'Poppins', 'Noto Sans Tamil', 'Nirmala UI', 'Tamil Sangam MN', system-ui, -apple-system, sans-serif";

const TAP_BURST_OFFSETS = [
  { x: -24, y: -22 },
  { x: 0, y: -32 },
  { x: 26, y: -20 },
  { x: 28, y: 16 },
  { x: 0, y: 28 },
  { x: -26, y: 14 },
];

interface TapBurst {
  id: number;
  x: number;
  y: number;
}

function getAccessibleOnColor(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  // Crossover threshold where dark ink (#0f172a) outperforms white (#ffffff)
  // for WCAG relative-luminance contrast against the accent background.
  return luminance > 0.18 ? '#0f172a' : '#ffffff';
}

export interface RevealPlayerProps {
  data: RevealSurpriseData;
  /** Server-driven footer flag (plan_limits.show_footer in Phase 5). */
  showFooter?: boolean;
  onEvent?: (eventName: RevealEventName) => void;
  onCreateYours?: () => void;
}

export function RevealPlayer({
  data,
  showFooter = true,
  onEvent,
  onCreateYours,
}: RevealPlayerProps) {
  const validatedData = useMemo(() => {
    try {
      return { ok: true as const, data: parseRevealSurpriseData(data) };
    } catch {
      return { ok: false as const, data: null };
    }
  }, [data]);

  if (!validatedData.ok) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-surface px-4 text-center text-ink">
        <div className="max-w-sm rounded-xl border border-danger-border bg-danger-surface p-6 text-sm text-danger-ink">
          <h1 className="text-lg font-semibold">Unable to play surprise</h1>
          <p className="mt-2">
            This surprise configuration is incomplete or invalid.
          </p>
        </div>
      </main>
    );
  }

  return (
    <RevealPlayerInner
      data={validatedData.data}
      showFooter={showFooter}
      onEvent={onEvent}
      onCreateYours={onCreateYours}
    />
  );
}

function RevealPlayerInner({
  data,
  showFooter,
  onEvent,
  onCreateYours,
}: Required<Pick<RevealPlayerProps, 'data' | 'showFooter'>> &
  Pick<RevealPlayerProps, 'onEvent' | 'onCreateYours'>) {
  const [state, dispatch] = useReducer(revealReducer, INITIAL_REVEAL_STATE);
  const [tapBursts, setTapBursts] = useState<TapBurst[]>([]);
  const [momentOpen, setMomentOpen] = useState(false);
  const [mysteryOpen, setMysteryOpen] = useState(false);
  const burstIdRef = useRef(0);
  const burstTimersRef = useRef<number[]>([]);
  const reducedMotion = useReducedMotion();
  const audio = useRevealAudio(data.audioUrl);
  const reportedCompletedRef = useRef(false);

  const skipGallery = data.photos.length === 0;
  const visibleSteps = useMemo(
    () => getVisibleSteps(skipGallery),
    [skipGallery],
  );
  const letterLines = useMemo(
    () => splitLetterLines(data.letterText),
    [data.letterText],
  );

  const { bg, accent, text } = data.templateConfig.palette;
  const onAccentText = useMemo(() => getAccessibleOnColor(accent), [accent]);
  const defaultMomentTheme =
    bg.toUpperCase() === '#2B1325' ? 'warm-rose' : 'midnight-gold';
  const recipientFirstName = data.recipientName.trim().split(/\s+/)[0];

  useEffect(() => {
    const timers = burstTimersRef.current;
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  useEffect(() => {
    if (state.step === 'final' && !reportedCompletedRef.current) {
      reportedCompletedRef.current = true;
      onEvent?.('reveal_completed');
    }
  }, [onEvent, state.step]);

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (reducedMotion) {
        return;
      }
      const id = ++burstIdRef.current;
      const burst: TapBurst = { id, x: event.clientX, y: event.clientY };
      setTapBursts((prev) => [...prev.slice(-2), burst]);
      const timer = window.setTimeout(() => {
        setTapBursts((prev) => prev.filter((item) => item.id !== id));
      }, 650);
      burstTimersRef.current.push(timer);
    },
    [reducedMotion],
  );

  const handleStart = useCallback(() => {
    // Unlock audio strictly inside the welcome "Start" click gesture.
    audio.unlockAndPlay();
    dispatch({ type: 'START', skipGallery });
  }, [audio, skipGallery]);

  const handleOpenGift = useCallback(() => {
    onEvent?.('gift_opened');
    dispatch({ type: 'ADVANCE', skipGallery });
  }, [onEvent, skipGallery]);

  const handleAdvance = useCallback(() => {
    dispatch({ type: 'ADVANCE', skipGallery });
  }, [skipGallery]);

  const handleSkipOpening = useCallback(() => {
    dispatch({ type: 'SKIP_OPENING', skipGallery });
  }, [skipGallery]);

  const handleReplay = useCallback(() => {
    reportedCompletedRef.current = false;
    setMomentOpen(false);
    audio.restart();
    dispatch({ type: 'REPLAY' });
  }, [audio]);

  const handleCreateYours = useCallback(() => {
    onEvent?.('create_yours_clicked');
    onCreateYours?.();
  }, [onCreateYours, onEvent]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        onPointerDown={handlePointerDown}
        className="relative flex min-h-dvh w-full flex-col overflow-x-hidden"
        style={{
          backgroundColor: bg,
          color: text,
          fontFamily: FONT_STACK,
        }}
      >
        <AmbientBackdrop accent={accent} reducedMotion={reducedMotion} />

        {/* Interactive tap-anywhere sparkle bursts */}
        {!reducedMotion && tapBursts.length > 0 ? (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
          >
            {tapBursts.map((burst) => (
              <div
                key={burst.id}
                className="absolute"
                style={{ left: burst.x, top: burst.y }}
              >
                {TAP_BURST_OFFSETS.map((offset, idx) => (
                  <motion.span
                    key={`${burst.id}-${idx}`}
                    className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                      backgroundColor: idx % 2 === 0 ? accent : '#ffffff',
                    }}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
                    animate={{
                      x: offset.x,
                      y: offset.y,
                      opacity: 0,
                      scale: 0.1,
                    }}
                    transition={{ duration: 0.58, ease: 'easeOut' }}
                  />
                ))}
              </div>
            ))}
          </div>
        ) : null}

        <RevealProgress
          visibleSteps={visibleSteps}
          currentStep={state.step}
          accent={accent}
          textColor={text}
          isMuted={audio.isMuted}
          hasAudioTrack={audio.hasTrack}
          onToggleMute={audio.toggleMute}
        />

        <main
          className="relative z-10 flex flex-1 flex-col items-center justify-center px-4"
          style={{
            paddingTop: 'max(4.5rem, calc(env(safe-area-inset-top) + 3.5rem))',
            paddingBottom:
              'max(2.5rem, calc(env(safe-area-inset-bottom) + 1.5rem))',
          }}
        >
          <AnimatePresence mode="wait">
            {state.step === 'welcome' ? (
              <WelcomeScene
                key="welcome"
                occasion={data.occasion}
                recipientName={data.recipientName}
                senderName={data.senderName}
                accent={accent}
                onAccentText={onAccentText}
                textColor={text}
                hasAudioTrack={audio.hasTrack}
                reducedMotion={reducedMotion}
                onStart={handleStart}
              />
            ) : null}

            {state.step === 'gift' ? (
              <GiftScene
                key="gift"
                recipientName={data.recipientName}
                accent={accent}
                textColor={text}
                giftbox={data.templateConfig.giftbox}
                reducedMotion={reducedMotion}
                onOpenGift={handleOpenGift}
              />
            ) : null}

            {state.step === 'opening' ? (
              <OpeningScene
                key="opening"
                accent={accent}
                textColor={text}
                ribbonColor={data.templateConfig.giftbox.ribbon}
                reducedMotion={reducedMotion}
                onComplete={handleAdvance}
                onSkip={handleSkipOpening}
              />
            ) : null}

            {state.step === 'gallery' ? (
              <GalleryScene
                key="gallery"
                photos={data.photos}
                photoIndex={state.photoIndex}
                photoDirection={state.photoDirection}
                accent={accent}
                onAccentText={onAccentText}
                textColor={text}
                reducedMotion={reducedMotion}
                onPrev={() => dispatch({ type: 'PREV_PHOTO' })}
                onNextPhoto={() =>
                  dispatch({
                    type: 'NEXT_PHOTO',
                    photoCount: data.photos.length,
                  })
                }
                onGoTo={(index) =>
                  dispatch({
                    type: 'GO_TO_PHOTO',
                    index,
                    photoCount: data.photos.length,
                  })
                }
                onContinue={handleAdvance}
              />
            ) : null}

            {state.step === 'letter' ? (
              <LetterScene
                key="letter"
                senderName={data.senderName}
                lines={letterLines}
                visibleLineCount={state.visibleLineCount}
                accent={accent}
                onAccentText={onAccentText}
                textColor={text}
                reducedMotion={reducedMotion}
                onRevealNextLine={() =>
                  dispatch({
                    type: 'REVEAL_NEXT_LINE',
                    lineCount: letterLines.length,
                  })
                }
                onRevealAllLines={() =>
                  dispatch({
                    type: 'REVEAL_ALL_LINES',
                    lineCount: letterLines.length,
                  })
                }
                onContinue={handleAdvance}
              />
            ) : null}

            {state.step === 'celebration' ? (
              <CelebrationScene
                key="celebration"
                occasion={data.occasion}
                recipientName={data.recipientName}
                accent={accent}
                onAccentText={onAccentText}
                textColor={text}
                durationMs={data.templateConfig.celebration.durationMs}
                candlesBlown={state.candlesBlown}
                reducedMotion={reducedMotion}
                onBlowCandles={() => dispatch({ type: 'BLOW_CANDLES' })}
                onContinue={handleAdvance}
              />
            ) : null}

            {state.step === 'final' ? (
              <FinalScene
                key="final"
                recipientName={data.recipientName}
                senderName={data.senderName}
                closingMessage={data.closingMessage}
                accent={accent}
                onAccentText={onAccentText}
                textColor={text}
                showFooter={showFooter}
                reducedMotion={reducedMotion}
                onReplay={handleReplay}
                onCreateYours={handleCreateYours}
                onOpenMoment={() => setMomentOpen(true)}
                onOpenMystery={() => setMysteryOpen(true)}
              />
            ) : null}
          </AnimatePresence>
        </main>

        <WishlyMomentModal
          open={momentOpen}
          occasion={data.occasion}
          defaultTheme={defaultMomentTheme}
          recipientFirstName={recipientFirstName}
          onClose={() => setMomentOpen(false)}
        />
        <MysteryCardModal
          open={mysteryOpen}
          defaultTheme={defaultMomentTheme}
          onClose={() => setMysteryOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
