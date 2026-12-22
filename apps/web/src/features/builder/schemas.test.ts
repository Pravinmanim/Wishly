import { describe, expect, it } from 'vitest';
import {
  buildStoragePath,
  mapBuilderToRevealData,
  myUsageSchema,
  surpriseFormSchema,
} from './schemas.ts';

const UUID_1 = '10000000-0000-4000-8000-000000000001';
const UUID_2 = '20000000-0000-4000-8000-000000000002';
const UUID_3 = '30000000-0000-4000-8000-000000000003';

describe('builder schemas', () => {
  it('validates and trims surprise form values', () => {
    const parsed = surpriseFormSchema.parse({
      relationship_id: UUID_1,
      occasion_id: UUID_2,
      template_id: UUID_3,
      music_track_id: null,
      recipient_name: '  Priya  ',
      sender_name: '  Arjun ',
      language: 'tanglish',
      letter_text: 'Happy birthday!',
      closing_message: 'Best wishes!',
    });
    expect(parsed.recipient_name).toBe('Priya');
    expect(parsed.sender_name).toBe('Arjun');

    expect(() =>
      surpriseFormSchema.parse({
        relationship_id: UUID_1,
        occasion_id: UUID_2,
        template_id: UUID_3,
        music_track_id: null,
        recipient_name: '   ',
        sender_name: 'Arjun',
        language: 'en',
        letter_text: '',
        closing_message: '',
      }),
    ).toThrow();
  });

  it('builds strict 3-segment Storage paths and rejects non-UUIDs', () => {
    expect(buildStoragePath(UUID_1, UUID_2, UUID_3, 'image/webp')).toBe(
      `${UUID_1}/${UUID_2}/${UUID_3}.webp`,
    );
    expect(buildStoragePath(UUID_1, UUID_2, UUID_3, 'image/jpeg')).toBe(
      `${UUID_1}/${UUID_2}/${UUID_3}.jpg`,
    );
    expect(() =>
      buildStoragePath('../bad', UUID_2, UUID_3, 'image/webp'),
    ).toThrow();
  });

  it('parses my_usage() response and maps RevealPlayer preview data', () => {
    const usage = myUsageSchema.parse({
      early_supporter: true,
      max_photos: 5,
      surprises_per_day: 10,
      ai_per_day: 5,
      link_expiry_days: 30,
      show_footer: true,
      surprises_left_today: 9,
      ai_left_today: 5,
      interested_features: ['more_photos'],
    });
    expect(usage.early_supporter).toBe(true);

    const reveal = mapBuilderToRevealData({
      surpriseId: UUID_1,
      form: {
        relationship_id: UUID_1,
        occasion_id: UUID_2,
        template_id: UUID_3,
        music_track_id: null,
        recipient_name: 'Priya',
        sender_name: 'Arjun',
        language: 'en',
        letter_text: 'Line 1',
        closing_message: 'Cheers',
      },
      occasionSlug: 'anniversary',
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
      photos: [],
    });

    expect(reveal?.occasion).toBe('anniversary');
    expect(reveal?.recipientName).toBe('Priya');
  });
});
