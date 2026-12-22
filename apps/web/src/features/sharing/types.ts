export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1920;

export const SHARE_THEME_KEYS = ['midnight-gold', 'warm-rose'] as const;
export type ShareThemeKey = (typeof SHARE_THEME_KEYS)[number];

export interface ShareThemePalette {
  key: ShareThemeKey;
  label: string;
  bg: string;
  bgSecondary: string;
  accent: string;
  onAccent: string;
  text: string;
  mutedText: string;
  cardSurface: string;
  cardBorder: string;
}

export const SHARE_THEMES: Record<ShareThemeKey, ShareThemePalette> = {
  'midnight-gold': {
    key: 'midnight-gold',
    label: 'Midnight Gold',
    bg: '#1B1035',
    bgSecondary: '#110924',
    accent: '#FFB84D',
    onAccent: '#0F172A',
    text: '#FFFFFF',
    mutedText: 'rgba(255, 255, 255, 0.78)',
    cardSurface: 'rgba(255, 255, 255, 0.08)',
    cardBorder: 'rgba(255, 184, 77, 0.42)',
  },
  'warm-rose': {
    key: 'warm-rose',
    label: 'Warm Rose',
    bg: '#2B1325',
    bgSecondary: '#1A0A16',
    accent: '#FF8FAB',
    onAccent: '#0F172A',
    text: '#FFF8F3',
    mutedText: 'rgba(255, 248, 243, 0.78)',
    cardSurface: 'rgba(255, 255, 255, 0.08)',
    cardBorder: 'rgba(255, 143, 171, 0.42)',
  },
};

export type ShareOccasion = 'birthday' | 'anniversary';

export interface MomentCardSpec {
  kind: 'moment';
  theme: ShareThemeKey;
  occasion: ShareOccasion;
  headline: string;
  message: string;
  recipientFirstName?: string;
}

export interface MysteryCardSpec {
  kind: 'mystery';
  theme: ShareThemeKey;
  headline: string;
  prompt: string;
  hint?: string;
}

export interface CountdownCardSpec {
  kind: 'countdown';
  theme: ShareThemeKey;
  daysLeft: number;
  headline: string;
  subtext: string;
  celebrantLabel?: string;
}

export interface SenderStoryCardSpec {
  kind: 'sender-story';
  theme: ShareThemeKey;
  occasion: ShareOccasion;
  headline: string;
  message: string;
  signature: string;
  hasPhoto: boolean;
}

export type ShareCardSpec =
  MomentCardSpec | MysteryCardSpec | CountdownCardSpec | SenderStoryCardSpec;

export const MOMENT_MESSAGE_PRESETS = [
  'A beautiful surprise made my day special! ❤️',
  'Someone made my day unforgettable!',
  'Grateful for the sweetest surprise today!',
  'என் நாளை அழகாக்கிய இனிய சர்ப்ரைஸ்! ❤️',
] as const;

export type ShareActionOutcome =
  | { status: 'share_sheet_opened' }
  | { status: 'cancelled' }
  | { status: 'downloaded' }
  | { status: 'copied' }
  | { status: 'whatsapp_opened' }
  | { status: 'unsupported'; message: string };
