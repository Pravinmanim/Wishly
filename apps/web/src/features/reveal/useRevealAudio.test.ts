import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRevealAudio } from './useRevealAudio.ts';

class FakeAudio {
  preload = '';
  loop = false;
  muted = false;
  src = '';
  currentTime = 0;
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();
  listeners = new Map<string, Array<() => void>>();

  addEventListener(event: string, cb: () => void) {
    const list = this.listeners.get(event) ?? [];
    list.push(cb);
    this.listeners.set(event, list);
  }

  removeEventListener(event: string, cb: () => void) {
    const list = this.listeners.get(event) ?? [];
    this.listeners.set(
      event,
      list.filter((item) => item !== cb),
    );
  }

  emitError() {
    for (const cb of this.listeners.get('error') ?? []) {
      cb();
    }
  }
}

describe('useRevealAudio', () => {
  let instances: FakeAudio[] = [];

  beforeEach(() => {
    instances = [];
    vi.stubGlobal(
      'Audio',
      class extends FakeAudio {
        constructor() {
          super();
          instances.push(this);
        }
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('never autoplays before unlockAndPlay and toggles mute cleanly', () => {
    const { result } = renderHook(() => useRevealAudio('/audio/sample.mp3'));

    expect(instances).toHaveLength(1);
    expect(instances[0].preload).toBe('none');
    expect(instances[0].play).not.toHaveBeenCalled();

    act(() => {
      result.current.unlockAndPlay();
    });
    expect(instances[0].play).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.toggleMute();
    });
    expect(result.current.isMuted).toBe(true);
    expect(instances[0].pause).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.toggleMute();
    });
    expect(result.current.isMuted).toBe(false);
    expect(instances[0].play).toHaveBeenCalledTimes(2);
  });

  it('handles rejected playback and audio errors silently', async () => {
    const { result } = renderHook(() => useRevealAudio('/audio/broken.mp3'));
    instances[0].play.mockRejectedValueOnce(new Error('NotAllowedError'));

    await act(async () => {
      result.current.unlockAndPlay();
    });
    expect(result.current.hasError).toBe(true);

    act(() => {
      instances[0].emitError();
    });
    expect(result.current.hasError).toBe(true);
  });

  it('works cleanly when no audio track is configured', () => {
    const { result } = renderHook(() => useRevealAudio(undefined));
    expect(result.current.hasTrack).toBe(false);
    expect(instances).toHaveLength(0);

    act(() => {
      result.current.unlockAndPlay();
      result.current.toggleMute();
      result.current.restart();
    });
    expect(result.current.isMuted).toBe(true);
  });
});
