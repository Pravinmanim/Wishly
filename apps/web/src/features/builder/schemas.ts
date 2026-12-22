import { z } from 'zod';
import { templateConfigSchema } from '../reveal/schemas.ts';
import type {
  OccasionKind,
  RevealPhoto,
  RevealSurpriseData,
} from '../reveal/types.ts';

export const LANGUAGE_VALUES = ['en', 'ta', 'tanglish'] as const;
export type SurpriseLanguage = (typeof LANGUAGE_VALUES)[number];

export const SURPRISE_STATUS_VALUES = [
  'draft',
  'published',
  'unpublished',
  'expired',
  'disabled',
] as const;
export type SurpriseStatus = (typeof SURPRISE_STATUS_VALUES)[number];

export const ALLOWED_MEDIA_MIME_TYPES = ['image/webp', 'image/jpeg'] as const;
export type AllowedMediaMimeType = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];

export const MAX_MEDIA_SIZE_BYTES = 2 * 1024 * 1024;
export const TARGET_COMPRESSED_BYTES = 500 * 1024;
export const MAX_IMAGE_DIMENSION = 1600;

export const surpriseDetailsSchema = z.object({
  relationship_id: z.string().uuid('Please choose a relationship.'),
  occasion_id: z.string().uuid('Please choose an occasion.'),
  template_id: z.string().uuid('Please choose a theme.'),
  music_track_id: z.string().uuid().nullable(),
  recipient_name: z
    .string()
    .trim()
    .min(1, 'Recipient name is required.')
    .max(80, 'Recipient name must be 80 characters or fewer.'),
  sender_name: z
    .string()
    .trim()
    .min(1, 'Your name is required.')
    .max(80, 'Your name must be 80 characters or fewer.'),
  language: z.enum(LANGUAGE_VALUES),
});

export const surpriseContentSchema = z.object({
  letter_text: z.string().max(2000, 'Letter must be 2000 characters or fewer.'),
  closing_message: z
    .string()
    .max(240, 'Closing message must be 240 characters or fewer.'),
});

export const surpriseFormSchema = surpriseDetailsSchema.merge(
  surpriseContentSchema,
);

export type SurpriseFormValues = z.infer<typeof surpriseFormSchema>;

export const mediaMetadataSchema = z.object({
  alt_text: z.string().max(200, 'Alt text must be 200 characters or fewer.'),
  caption: z.string().max(160, 'Caption must be 160 characters or fewer.'),
  sort_order: z.number().int().min(0).max(4),
});

export const myUsageSchema = z.object({
  early_supporter: z.boolean(),
  max_photos: z.number().int().min(0),
  surprises_per_day: z.number().int().min(0),
  ai_per_day: z.number().int().min(0),
  link_expiry_days: z.number().int().positive(),
  show_footer: z.boolean(),
  surprises_left_today: z.number().int().min(0),
  ai_left_today: z.number().int().min(0),
  interested_features: z.array(z.string()),
});

export type MyUsage = z.infer<typeof myUsageSchema>;

const uuidSchema = z.string().uuid();

/**
 * Builds a strict 3-segment Storage path matching 0002_wishly_mvp.sql policies:
 * `${userId}/${surpriseId}/${photoId}.${ext}` with no traversal characters.
 */
export function buildStoragePath(
  userId: string,
  surpriseId: string,
  photoId: string,
  mimeType: AllowedMediaMimeType,
): string {
  const safeUserId = uuidSchema.parse(userId);
  const safeSurpriseId = uuidSchema.parse(surpriseId);
  const safePhotoId = uuidSchema.parse(photoId);
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `${safeUserId}/${safeSurpriseId}/${safePhotoId}.${ext}`;
}

export interface CatalogueOption {
  id: string;
  slug: string;
  label: string;
  sort_order: number;
}

export interface TemplateOption {
  id: string;
  slug: string;
  name: string;
  config: unknown;
  sort_order: number;
}

export interface MusicTrackOption {
  id: string;
  slug: string;
  title: string;
  storage_path: string;
}

export interface CataloguesData {
  relationships: CatalogueOption[];
  occasions: CatalogueOption[];
  templates: TemplateOption[];
  musicTracks: MusicTrackOption[];
}

export interface SurpriseSummary {
  id: string;
  recipient_name: string;
  sender_name: string;
  status: SurpriseStatus;
  occasion_id: string;
  template_id: string;
  relationship_id: string;
  music_track_id: string | null;
  language: SurpriseLanguage;
  letter_text: string;
  closing_message: string;
  published_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SurpriseMediaItem {
  id: string;
  surprise_id: string;
  storage_path: string;
  mime_type: AllowedMediaMimeType;
  size_bytes: number;
  alt_text: string;
  caption: string;
  sort_order: number;
  created_at: string;
  signedUrl: string | null;
}

export function normalizeSurpriseStatus(raw: string): SurpriseStatus {
  const parsed = z.enum(SURPRISE_STATUS_VALUES).safeParse(raw);
  return parsed.success ? parsed.data : 'draft';
}

export function normalizeLanguage(raw: string): SurpriseLanguage {
  const parsed = z.enum(LANGUAGE_VALUES).safeParse(raw);
  return parsed.success ? parsed.data : 'en';
}

export function mapBuilderToRevealData(params: {
  surpriseId: string;
  form: SurpriseFormValues;
  occasionSlug: string;
  templateConfig: unknown;
  photos: ReadonlyArray<RevealPhoto>;
}): RevealSurpriseData | null {
  const parsedConfig = templateConfigSchema.safeParse(params.templateConfig);
  if (!parsedConfig.success) {
    return null;
  }

  const occasion: OccasionKind =
    params.occasionSlug === 'anniversary' ? 'anniversary' : 'birthday';

  return {
    id: params.surpriseId || '00000000-0000-4000-8000-000000000001',
    occasion,
    recipientName: params.form.recipient_name.trim() || 'Friend',
    senderName: params.form.sender_name.trim() || 'You',
    letterText: params.form.letter_text,
    closingMessage: params.form.closing_message,
    photos: params.photos,
    templateConfig: parsedConfig.data,
  };
}
