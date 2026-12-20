export type Step =
  | 'welcome'
  | 'gift'
  | 'opening'
  | 'gallery'
  | 'letter'
  | 'celebration'
  | 'final';

export type OccasionKind = 'birthday' | 'anniversary';

export type RevealEventName =
  'gift_opened' | 'reveal_completed' | 'create_yours_clicked';

export interface TemplatePalette {
  bg: string;
  accent: string;
  text: string;
}

export interface TemplateGiftboxConfig {
  style: 'classic' | 'elegant';
  ribbon: string;
  openAnimation: 'lid-pop';
}

export interface TemplateCelebrationConfig {
  type: 'confetti';
  durationMs: number;
}

export interface TemplateFontsConfig {
  heading: string;
  body: string;
}

export interface TemplateConfig {
  palette: TemplatePalette;
  scene: ReadonlyArray<Step>;
  giftbox: TemplateGiftboxConfig;
  celebration: TemplateCelebrationConfig;
  fonts: TemplateFontsConfig;
}

export interface RevealPhoto {
  id: string;
  url: string;
  alt: string;
  caption?: string;
}

export interface RevealSurpriseData {
  id: string;
  occasion: OccasionKind;
  recipientName: string;
  senderName: string;
  letterText: string;
  closingMessage: string;
  photos: ReadonlyArray<RevealPhoto>;
  templateConfig: TemplateConfig;
  audioUrl?: string;
}

export interface RevealState {
  step: Step;
  photoIndex: number;
  photoDirection: 1 | -1;
  visibleLineCount: number;
  candlesBlown: boolean;
}

export type RevealAction =
  | { type: 'START'; skipGallery: boolean }
  | { type: 'ADVANCE'; skipGallery: boolean }
  | { type: 'SKIP_OPENING'; skipGallery: boolean }
  | { type: 'PREV_PHOTO' }
  | { type: 'NEXT_PHOTO'; photoCount: number }
  | { type: 'GO_TO_PHOTO'; index: number; photoCount: number }
  | { type: 'REVEAL_NEXT_LINE'; lineCount: number }
  | { type: 'REVEAL_ALL_LINES'; lineCount: number }
  | { type: 'BLOW_CANDLES' }
  | { type: 'REPLAY' };
