import { describe, expect, it } from 'vitest';
import { safePublicShareUrlSchema, shareCardSpecSchema } from './schemas.ts';

describe('sharing schemas', () => {
  it('validates moment, mystery, and countdown specs', () => {
    expect(
      shareCardSpecSchema.parse({
        kind: 'moment',
        theme: 'midnight-gold',
        occasion: 'birthday',
        headline: ' A Magical Moment ',
        message: 'Someone made my day unforgettable!',
        recipientFirstName: 'Priya',
      }),
    ).toMatchObject({
      kind: 'moment',
      headline: 'A Magical Moment',
    });

    expect(
      shareCardSpecSchema.parse({
        kind: 'mystery',
        theme: 'warm-rose',
        headline: 'Someone made my day magical...',
        prompt: 'Can you guess who?',
      }).kind,
    ).toBe('mystery');

    expect(
      shareCardSpecSchema.parse({
        kind: 'countdown',
        theme: 'midnight-gold',
        daysLeft: 3,
        headline: 'Almost time to celebrate!',
        subtext: '3 days until the big day',
      }),
    ).toMatchObject({ kind: 'countdown', daysLeft: 3 });

    expect(
      shareCardSpecSchema.parse({
        kind: 'sender-story',
        theme: 'warm-rose',
        occasion: 'birthday',
        headline: 'இனிய பிறந்தநாள் Priya! ❤️',
        message: 'May your life always be filled with happiness.',
        signature: 'With Love, Pravin',
        hasPhoto: true,
      }),
    ).toMatchObject({ kind: 'sender-story', hasPhoto: true });
  });

  it('rejects private storage paths, signed URLs, and tokens in card text', () => {
    expect(() =>
      shareCardSpecSchema.parse({
        kind: 'moment',
        theme: 'midnight-gold',
        occasion: 'birthday',
        headline: 'Check this',
        message:
          'https://example.supabase.co/storage/v1/object/sign/surprise-media/a/b.webp?token=secret',
      }),
    ).toThrow();

    expect(() =>
      safePublicShareUrlSchema.parse(
        'https://example.supabase.co/storage/v1/object/sign/surprise-media/u/s/p.webp?token=abc',
      ),
    ).toThrow();

    expect(() =>
      safePublicShareUrlSchema.parse('javascript:alert(1)'),
    ).toThrow();

    expect(
      safePublicShareUrlSchema.parse('https://wishly.example/s/safe-public-id'),
    ).toBe('https://wishly.example/s/safe-public-id');
  });
});
