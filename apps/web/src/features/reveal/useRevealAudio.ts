import { useCallback, useEffect, useRef, useState } from 'react';

export interface RevealAudioController {
  isMuted: boolean;
  hasTrack: boolean;
  hasError: boolean;
  unlockAndPlay: () => void;
  toggleMute: () => void;
  restart: () => void;
}

/**
 * Manages optional surprise background music using a real HTMLAudioElement.
 * Playback starts strictly from an explicit user gesture (welcome "Start" button).
 * Missing files, blocked autoplay, or playback errors fail silently so the
 * recipient experience is never interrupted.
 */
export function useRevealAudio(audioUrl?: string): RevealAudioController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const unlockedRef = useRef(false);
  const mutedRef = useRef(false);

  const [isMuted, setIsMuted] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    unlockedRef.current = false;

    if (!audioUrl || typeof Audio === 'undefined') {
      audioRef.current = null;
      return;
    }

    const audio = new Audio();
    audio.preload = 'none';
    audio.loop = true;
    audio.muted = mutedRef.current;
    audio.src = audioUrl;

    const handleError = () => {
      setHasError(true);
    };

    audio.addEventListener('error', handleError);
    audioRef.current = audio;

    return () => {
      audio.removeEventListener('error', handleError);
      audio.pause();
      audioRef.current = null;
    };
  }, [audioUrl]);

  const tryPlay = useCallback((audio: HTMLAudioElement) => {
    try {
      const result = audio.play();
      if (result && typeof result.catch === 'function') {
        void result.catch(() => {
          // Autoplay or decode failure must fail silently.
          setHasError(true);
        });
      }
    } catch {
      setHasError(true);
    }
  }, []);

  const unlockAndPlay = useCallback(() => {
    unlockedRef.current = true;
    const audio = audioRef.current;
    if (!audio || mutedRef.current) {
      return;
    }
    setHasError(false);
    tryPlay(audio);
  }, [tryPlay]);

  const toggleMute = useCallback(() => {
    const nextMuted = !mutedRef.current;
    mutedRef.current = nextMuted;
    setIsMuted(nextMuted);

    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    audio.muted = nextMuted;
    if (nextMuted) {
      audio.pause();
    } else if (unlockedRef.current) {
      setHasError(false);
      tryPlay(audio);
    }
  }, [tryPlay]);

  const restart = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    try {
      audio.currentTime = 0;
    } catch {
      // Ignore seek errors on unloaded/broken media.
    }

    if (unlockedRef.current && !mutedRef.current) {
      setHasError(false);
      tryPlay(audio);
    }
  }, [tryPlay]);

  return {
    isMuted,
    hasTrack: Boolean(audioUrl),
    hasError,
    unlockAndPlay,
    toggleMute,
    restart,
  };
}
