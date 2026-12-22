import { z } from 'zod';
import { SHARE_THEME_KEYS } from './types.ts';

const FORBIDDEN_SECRET_PATTERNS = [
  /surprise-media/i,
  /\/storage\/v1\/object\/sign\//i,
  /[?&]token=/i,
  /\bsb_secret_/i,
  /\bsb_publishable_/i,
];

function noSensitiveLeak(fieldName: string) {
  return z
    .string()
    .refine(
      (val) => !FORBIDDEN_SECRET_PATTERNS.some((re) => re.test(val)),
      `${fieldName} cannot contain private media paths or tokens.`,
    );
}

const safeHeadline = (max: number) =>
  noSensitiveLeak('Headline')
    .transform((s) => s.trim())
    .pipe(z.string().min(1, 'Headline is required.').max(max));

const safeOptionalShort = (max: number) =>
  noSensitiveLeak('Text')
    .transform((s) => s.trim())
    .pipe(z.string().max(max))
    .optional();

export const shareThemeSchema = z.enum(SHARE_THEME_KEYS);

export const momentCardSpecSchema = z.object({
  kind: z.literal('moment'),
  theme: shareThemeSchema,
  occasion: z.enum(['birthday', 'anniversary']),
  headline: safeHeadline(80),
  message: noSensitiveLeak('Message')
    .transform((s) => s.trim())
    .pipe(z.string().min(1, 'Message is required.').max(180)),
  recipientFirstName: safeOptionalShort(40),
});

export const mysteryCardSpecSchema = z.object({
  kind: z.literal('mystery'),
  theme: shareThemeSchema,
  headline: safeHeadline(90),
  prompt: noSensitiveLeak('Prompt')
    .transform((s) => s.trim())
    .pipe(z.string().min(1, 'Prompt is required.').max(80)),
  hint: safeOptionalShort(80),
});

export const countdownCardSpecSchema = z.object({
  kind: z.literal('countdown'),
  theme: shareThemeSchema,
  daysLeft: z.number().int().min(0).max(366),
  headline: safeHeadline(80),
  subtext: noSensitiveLeak('Subtext')
    .transform((s) => s.trim())
    .pipe(z.string().min(1, 'Subtext is required.').max(140)),
  celebrantLabel: safeOptionalShort(40),
});

export const senderStoryCardSpecSchema = z.object({
  kind: z.literal('sender-story'),
  theme: shareThemeSchema,
  occasion: z.enum(['birthday', 'anniversary']),
  headline: safeHeadline(80),
  message: noSensitiveLeak('Message')
    .transform((s) => s.trim())
    .pipe(z.string().min(1, 'Message is required.').max(180)),
  signature: noSensitiveLeak('Signature')
    .transform((s) => s.trim())
    .pipe(z.string().min(1, 'Signature is required.').max(60)),
  hasPhoto: z.boolean(),
});

export const shareCardSpecSchema = z.discriminatedUnion('kind', [
  momentCardSpecSchema,
  mysteryCardSpecSchema,
  countdownCardSpecSchema,
  senderStoryCardSpecSchema,
]);

/**
 * Validates an optional public link attached during share/copy actions.
 * Rejects private storage/signed URLs and non-HTTP(S) schemes.
 */
export const safePublicShareUrlSchema = z
  .string()
  .trim()
  .url('Share URL must be valid.')
  .refine((raw) => {
    try {
      const parsed = new URL(raw);
      return (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        !FORBIDDEN_SECRET_PATTERNS.some((re) => re.test(raw))
      );
    } catch {
      return false;
    }
  }, 'Share URL must be a safe HTTP(S) link without private storage tokens.');
