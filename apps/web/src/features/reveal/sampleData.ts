import { parseRevealSurpriseData } from './schemas.ts';
import type { RevealSurpriseData } from './types.ts';

export type SampleKey = 'birthday' | 'tanglish-no-photos' | 'tamil-birthday';

export interface SamplePreset {
  key: SampleKey;
  label: string;
  data: RevealSurpriseData;
}

const SAMPLE_LIST: SamplePreset[] = [
  {
    key: 'birthday',
    label: 'Birthday (English · 3 photos)',
    data: parseRevealSurpriseData({
      id: 'demo-birthday-en',
      occasion: 'birthday',
      recipientName: 'Priya',
      senderName: 'Arjun',
      letterText: [
        'Happy Birthday, Priya!',
        '',
        'Thank you for bringing laughter to every ordinary evening and calm to every busy week.',
        'From late-night filter coffee talks to spontaneous sunset walks, every little memory still makes me smile.',
        '',
        'May this new year bring you bold adventures, peaceful mornings, and moments that feel just like magic.',
        'Always cheering for you.',
      ].join('\n'),
      closingMessage: 'Wishing you the brightest year ahead, Priya.',
      photos: [
        {
          id: 'demo-p1',
          url: '/demo/memory-1.svg',
          alt: 'Illustrated sunset hills postcard',
          caption: 'Golden-hour walks that turned into our favorite tradition.',
        },
        {
          id: 'demo-p2',
          url: '/demo/memory-2.svg',
          alt: 'Illustrated evening coffee cups by a warm window',
          caption: 'Two cups of coffee and hours of effortless laughter.',
        },
        {
          id: 'demo-p3',
          url: '/demo/memory-3.svg',
          alt: 'Illustrated lantern night sky over calm water',
          caption: 'Here is to a hundred more wishes under starry skies.',
        },
      ],
      templateConfig: {
        palette: {
          bg: '#1B1035',
          accent: '#FFB84D',
          text: '#FFFFFF',
        },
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
        celebration: {
          type: 'confetti',
          durationMs: 4000,
        },
        fonts: {
          heading: 'Poppins',
          body: 'Inter',
        },
      },
    }),
  },
  {
    key: 'tanglish-no-photos',
    label: 'Anniversary (Tanglish · 0 photos)',
    data: parseRevealSurpriseData({
      id: 'demo-anniversary-tanglish',
      occasion: 'anniversary',
      recipientName: 'Kavya',
      senderName: 'Karthik',
      letterText: [
        'Happy Anniversary da, Kavya!',
        '',
        'Oru chinna vaarthai la solla mudiyadha alavu happiness ne koduthuruka.',
        'Busy days-la kooda oru message podhum, ellame light aagidum.',
        '',
        'Innum neraya coffee breaks, silly fights, and peaceful evenings serndhu paapom.',
        'Romba thanks for being my safest home.',
      ].join('\n'),
      closingMessage: 'Still my favorite person, every single day.',
      photos: [],
      templateConfig: {
        palette: {
          bg: '#2B1325',
          accent: '#FF8FAB',
          text: '#FFF8F3',
        },
        scene: [
          'welcome',
          'giftbox',
          'gallery',
          'letter',
          'celebration',
          'final',
        ],
        giftbox: {
          style: 'elegant',
          ribbon: '#FF8FAB',
          openAnimation: 'lid-pop',
        },
        celebration: {
          type: 'confetti',
          durationMs: 4000,
        },
        fonts: {
          heading: 'Poppins',
          body: 'Inter',
        },
      },
    }),
  },
  {
    key: 'tamil-birthday',
    label: 'Birthday (தமிழ் · 2 photos)',
    data: parseRevealSurpriseData({
      id: 'demo-birthday-ta',
      occasion: 'birthday',
      recipientName: 'மீனா',
      senderName: 'பிரவீன்',
      letterText: [
        'இனிய பிறந்தநாள் வாழ்த்துகள், மீனா!',
        '',
        'எல்லா நாள்களையும் அன்பாலும் சிரிப்பாலும் நிறைக்கிற உனக்கு என் இதயம் கனிந்த வாழ்த்துகள்.',
        'சின்னச் சின்ன சந்தோஷங்களையே பெரிய நினைவுகளாக மாற்றும் உன் குணம் எப்போதும் அப்படியே இருக்கட்டும்.',
        '',
        'இந்த புதிய ஆண்டு உனக்கு அமைதி, ஆரோக்கியம், அளவில்லாத மகிழ்ச்சியை கொண்டு வரட்டும்!',
      ].join('\n'),
      closingMessage: 'என்றும் அன்புடன், உன் நலம் விரும்பும் நண்பன்.',
      photos: [
        {
          id: 'demo-ta-1',
          url: '/demo/memory-1.svg',
          alt: 'மாலை நேர மலைக்காட்சி சித்திரம்',
          caption: 'மறக்க முடியாத மாலை நேர உரையாடல்கள்.',
        },
        {
          id: 'demo-ta-2',
          url: '/demo/memory-3.svg',
          alt: 'விளக்குகள் ஒளிரும் நட்சத்திர இரவு சித்திரம்',
          caption: 'உன் எல்லா கனவுகளும் நனவாகட்டும்!',
        },
      ],
      templateConfig: {
        palette: {
          bg: '#0F2922',
          accent: '#F4C95D',
          text: '#F8FAF9',
        },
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
          ribbon: '#F4C95D',
          openAnimation: 'lid-pop',
        },
        celebration: {
          type: 'confetti',
          durationMs: 4000,
        },
        fonts: {
          heading: 'Poppins',
          body: 'Inter',
        },
      },
    }),
  },
];

export const SAMPLE_PRESETS: ReadonlyArray<SamplePreset> = SAMPLE_LIST;

const SAMPLE_MAP = new Map<string, SamplePreset>(
  SAMPLE_LIST.map((preset) => [preset.key, preset]),
);

export function getSamplePreset(key: string | null | undefined): SamplePreset {
  if (key && SAMPLE_MAP.has(key)) {
    return SAMPLE_MAP.get(key)!;
  }
  return SAMPLE_LIST[0];
}
