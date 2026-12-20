import { describe, expect, it } from 'vitest';
import { parseRevealSurpriseData } from './schemas.ts';

function baseSurprise(overrides?: Record<string, unknown>) {
  return {
    id: 'test-1',
    occasion: 'birthday',
    recipientName: 'Priya',
    senderName: 'Arjun',
    letterText: 'Happy birthday!',
    closingMessage: 'Best wishes!',
    photos: [],
    templateConfig: {
      palette: { bg: '#1B1035', accent: '#FFB84D', text: '#FFFFFF' },
      scene: [
        'welcome',
        'giftbox',
        'gallery',
        'letter',
        'celebration',
        'final',
      ],
      giftbox: {
        style: 'classic',
        ribbon: '#FFB84D',
        openAnimation: 'lid-pop',
      },
      celebration: { type: 'confetti', durationMs: 4000 },
      fonts: { heading: 'Poppins', body: 'Inter' },
    },
    ...overrides,
  };
}

describe('parseRevealSurpriseData', () => {
  it('accepts Section 4.2 template JSONB and normalizes giftbox to gift + opening', () => {
    const parsed = parseRevealSurpriseData(baseSurprise());
    expect(parsed.templateConfig.scene).toEqual([
      'welcome',
      'gift',
      'opening',
      'gallery',
      'letter',
      'celebration',
      'final',
    ]);
  });

  it('rejects non-hex palette colors', () => {
    expect(() =>
      parseRevealSurpriseData(
        baseSurprise({
          templateConfig: {
            ...(baseSurprise().templateConfig as object),
            palette: {
              bg: 'url(javascript:alert(1))',
              accent: '#FFB84D',
              text: '#FFFFFF',
            },
          },
        }),
      ),
    ).toThrow();
  });

  it('rejects unsafe asset URL schemes and more than 5 photos', () => {
    expect(() =>
      parseRevealSurpriseData(
        baseSurprise({
          photos: [{ id: 'p1', url: 'javascript:alert(1)', alt: 'Bad photo' }],
        }),
      ),
    ).toThrow();

    expect(() =>
      parseRevealSurpriseData(
        baseSurprise({
          photos: [
            { id: 'p1', url: '//evil.example/a.jpg', alt: 'Protocol-relative' },
          ],
        }),
      ),
    ).toThrow();

    expect(() =>
      parseRevealSurpriseData(
        baseSurprise({
          audioUrl: 'data:text/html,<script>alert(1)</script>',
        }),
      ),
    ).toThrow();

    expect(() =>
      parseRevealSurpriseData(
        baseSurprise({
          photos: Array.from({ length: 6 }, (_, i) => ({
            id: `p${i}`,
            url: `/demo/memory-1.svg`,
            alt: `Photo ${i}`,
          })),
        }),
      ),
    ).toThrow();
  });
});
