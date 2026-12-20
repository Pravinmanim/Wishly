import { z } from 'zod';
import type { RevealSurpriseData, Step, TemplateConfig } from './types.ts';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const hexColorSchema = z
  .string()
  .trim()
  .regex(HEX_COLOR_REGEX, 'Color must be a 6-digit hex value (#RRGGBB).');

const safeAssetUrlSchema = z
  .string()
  .trim()
  .min(1, 'Asset URL must not be empty.')
  .refine((value) => {
    if (value.startsWith('/')) {
      return !value.startsWith('//') && !value.includes('\\');
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'blob:';
    } catch {
      return false;
    }
  }, 'Asset URL must be a relative path, HTTPS URL, or blob URL.');

const rawSceneEntrySchema = z.enum([
  'welcome',
  'giftbox',
  'gift',
  'opening',
  'gallery',
  'letter',
  'celebration',
  'final',
]);

/**
 * Reconciles Blueprint Section 4.2 template JSONB ("giftbox") with the
 * canonical 7-state Appendix A6 FSM ("gift" -> "opening").
 */
function normalizeScene(entries: ReadonlyArray<string>): Step[] {
  const normalized: Step[] = [];
  for (const entry of entries) {
    if (entry === 'giftbox') {
      if (!normalized.includes('gift')) normalized.push('gift');
      if (!normalized.includes('opening')) normalized.push('opening');
      continue;
    }
    const step = entry as Step;
    if (!normalized.includes(step)) {
      normalized.push(step);
    }
  }
  return normalized;
}

export const templateConfigSchema = z
  .object({
    palette: z.object({
      bg: hexColorSchema,
      accent: hexColorSchema,
      text: hexColorSchema,
    }),
    scene: z.array(rawSceneEntrySchema).min(1),
    giftbox: z.object({
      style: z.enum(['classic', 'elegant']).default('classic'),
      ribbon: hexColorSchema,
      openAnimation: z.literal('lid-pop').default('lid-pop'),
    }),
    celebration: z.object({
      type: z.literal('confetti').default('confetti'),
      durationMs: z.number().int().min(1000).max(10000).default(4000),
    }),
    fonts: z.object({
      heading: z.string().trim().min(1).max(60),
      body: z.string().trim().min(1).max(60),
    }),
  })
  .transform((value): TemplateConfig => ({
    ...value,
    scene: normalizeScene(value.scene),
  }));

export const revealPhotoSchema = z.object({
  id: z.string().trim().min(1).max(80),
  url: safeAssetUrlSchema,
  alt: z.string().trim().min(1).max(200),
  caption: z.string().trim().max(160).optional(),
});

export const revealSurpriseDataSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    occasion: z.enum(['birthday', 'anniversary']),
    recipientName: z.string().trim().min(1).max(80),
    senderName: z.string().trim().min(1).max(80),
    letterText: z.string().min(1).max(2000),
    closingMessage: z.string().trim().min(1).max(240),
    photos: z.array(revealPhotoSchema).max(5),
    templateConfig: templateConfigSchema,
    audioUrl: safeAssetUrlSchema.optional(),
  })
  .transform((value): RevealSurpriseData => value);

export function parseRevealSurpriseData(input: unknown): RevealSurpriseData {
  return revealSurpriseDataSchema.parse(input);
}
