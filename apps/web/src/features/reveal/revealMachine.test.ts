import { describe, expect, it } from 'vitest';
import {
  INITIAL_REVEAL_STATE,
  advance,
  getVisibleSteps,
  revealReducer,
  splitLetterLines,
} from './revealMachine.ts';

describe('revealMachine', () => {
  it('follows the canonical 7-step A6 order when photos exist', () => {
    expect(advance('welcome', false)).toBe('gift');
    expect(advance('gift', false)).toBe('opening');
    expect(advance('opening', false)).toBe('gallery');
    expect(advance('gallery', false)).toBe('letter');
    expect(advance('letter', false)).toBe('celebration');
    expect(advance('celebration', false)).toBe('final');
    expect(advance('final', false)).toBe('final');
  });

  it('skips gallery when there are no photos', () => {
    expect(advance('opening', true)).toBe('letter');
    expect(getVisibleSteps(true)).not.toContain('gallery');
    expect(getVisibleSteps(false)).toContain('gallery');
  });

  it('ignores START outside welcome and SKIP_OPENING outside opening', () => {
    const atGift = revealReducer(INITIAL_REVEAL_STATE, {
      type: 'START',
      skipGallery: false,
    });
    expect(atGift.step).toBe('gift');

    expect(
      revealReducer(atGift, { type: 'START', skipGallery: false }).step,
    ).toBe('gift');
    expect(
      revealReducer(atGift, { type: 'SKIP_OPENING', skipGallery: false }).step,
    ).toBe('gift');
  });

  it('clamps gallery navigation and updates slide direction', () => {
    let state = revealReducer(INITIAL_REVEAL_STATE, {
      type: 'PREV_PHOTO',
    });
    expect(state.photoIndex).toBe(0);

    state = revealReducer(state, { type: 'NEXT_PHOTO', photoCount: 3 });
    expect(state.photoIndex).toBe(1);
    expect(state.photoDirection).toBe(1);

    state = revealReducer(state, {
      type: 'GO_TO_PHOTO',
      index: 0,
      photoCount: 3,
    });
    expect(state.photoIndex).toBe(0);
    expect(state.photoDirection).toBe(-1);

    state = revealReducer(state, {
      type: 'GO_TO_PHOTO',
      index: 99,
      photoCount: 3,
    });
    expect(state.photoIndex).toBe(0);
  });

  it('reveals letter lines progressively and resets cleanly on REPLAY', () => {
    let state = revealReducer(INITIAL_REVEAL_STATE, {
      type: 'REVEAL_NEXT_LINE',
      lineCount: 3,
    });
    expect(state.visibleLineCount).toBe(2);

    state = revealReducer(state, { type: 'REVEAL_ALL_LINES', lineCount: 3 });
    expect(state.visibleLineCount).toBe(3);

    state = revealReducer(state, { type: 'BLOW_CANDLES' });
    expect(state.candlesBlown).toBe(true);

    const replayed = revealReducer(state, { type: 'REPLAY' });
    expect(replayed).toEqual(INITIAL_REVEAL_STATE);
  });

  it('normalizes CRLF line endings when splitting letter text', () => {
    expect(splitLetterLines('Line 1\r\nLine 2\r\n\r\nLine 3\n')).toEqual([
      'Line 1',
      'Line 2',
      '',
      'Line 3',
    ]);
  });
});
