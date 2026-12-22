import { describe, expect, it } from 'vitest';
import {
  type TextMeasurer,
  segmentGraphemes,
  wrapTextLines,
} from './textWrap.ts';

const charWidthMeasurer: TextMeasurer = {
  measureText: (text: string) => ({
    width: segmentGraphemes(text).length * 10,
  }),
};

describe('textWrap', () => {
  it('preserves Tamil combining clusters in both Intl.Segmenter and fallback', () => {
    const tamil = 'தமிழ்';
    expect(segmentGraphemes(tamil, true)).toEqual(['த', 'மி', 'ழ்']);
    expect(segmentGraphemes(tamil, false)).toEqual(['த', 'மி', 'ழ்']);

    const birthday = 'பிறந்தநாள்';
    expect(segmentGraphemes(birthday, false)).toEqual([
      'பி',
      'ற',
      'ந்',
      'த',
      'நா',
      'ள்',
    ]);
  });

  it('preserves emoji sequences and combining marks in fallback mode', () => {
    expect(segmentGraphemes('👩‍👧‍👦🎉', false)).toEqual(['👩‍👧‍👦', '🎉']);
    expect(segmentGraphemes('cafe\u0301', false)).toEqual([
      'c',
      'a',
      'f',
      'e\u0301',
    ]);
  });

  it('wraps Tamil, English, and Tanglish safely within maxWidth and maxLines', () => {
    const lines = wrapTextLines({
      text: 'இனிய பிறந்தநாள் வாழ்த்துகள்! Romba happy birthday to you!',
      maxWidth: 120,
      maxLines: 3,
      measurer: charWidthMeasurer,
    });

    expect(lines.length).toBeLessThanOrEqual(3);
    for (const line of lines) {
      expect(charWidthMeasurer.measureText(line).width).toBeLessThanOrEqual(
        120,
      );
    }
    expect(lines[lines.length - 1].endsWith('…')).toBe(true);
  });

  it('breaks unbroken long words on grapheme boundaries without splitting Tamil clusters', () => {
    const lines = wrapTextLines({
      text: 'பிறந்தநாள்வாழ்த்துகள்',
      maxWidth: 50,
      maxLines: 4,
      measurer: charWidthMeasurer,
    });

    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(charWidthMeasurer.measureText(line).width).toBeLessThanOrEqual(50);
    }
  });
});
