import { z } from 'zod';
import { parseClientEnv } from '../../lib/env.ts';
import { parseRevealSurpriseData, templateConfigSchema } from './schemas.ts';
import type { RevealSurpriseData } from './types.ts';

const SHARE_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const ANON_ID_KEY = 'wishly.anon_id';

const publicPhotoSchema = z.object({
  id: z.string(),
  url: z.string(),
  alt: z.string().default(''),
  caption: z.string().default(''),
});

const publicSurpriseResponseSchema = z.object({
  surpriseRef: z.string(),
  occasion: z.enum(['birthday', 'anniversary']),
  recipientName: z.string(),
  senderName: z.string(),
  language: z.string().optional(),
  letterText: z.string(),
  closingMessage: z.string().default(''),
  templateConfig: templateConfigSchema,
  musicUrl: z.string().nullable().optional(),
  showFooter: z.boolean().default(true),
  photos: z.array(publicPhotoSchema).max(5).default([]),
});

export type PublicSurpriseResult =
  | { status: 'ok'; data: RevealSurpriseData; showFooter: boolean }
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

export function isValidShareToken(token: string | undefined): token is string {
  return typeof token === 'string' && SHARE_TOKEN_RE.test(token);
}

export function getOrCreateAnonId(): string | null {
  try {
    const existing = window.localStorage.getItem(ANON_ID_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) {
      return existing;
    }
    const created = crypto.randomUUID();
    window.localStorage.setItem(ANON_ID_KEY, created);
    return created;
  } catch {
    return null;
  }
}

export async function fetchPublicSurprise(
  token: string,
): Promise<PublicSurpriseResult> {
  if (!isValidShareToken(token)) {
    return { status: 'unavailable' };
  }

  let env: { supabaseUrl: string; supabasePublishableKey: string };
  try {
    env = parseClientEnv(import.meta.env);
  } catch {
    return {
      status: 'error',
      message: 'Application configuration is missing.',
    };
  }

  const anonId = getOrCreateAnonId();

  try {
    const response = await fetch(
      `${env.supabaseUrl}/functions/v1/public-surprise`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: env.supabasePublishableKey,
        },
        body: JSON.stringify({
          token,
          ...(anonId ? { anonId } : {}),
        }),
      },
    );

    if (response.status === 404) {
      return { status: 'unavailable' };
    }
    if (response.status === 429) {
      return {
        status: 'error',
        message: 'Too many requests right now. Please try again in a minute.',
      };
    }
    if (!response.ok) {
      return {
        status: 'error',
        message: 'Could not load this surprise right now.',
      };
    }

    const rawJson: unknown = await response.json();
    const parsed = publicSurpriseResponseSchema.parse(rawJson);

    const mapped = parseRevealSurpriseData({
      id: parsed.surpriseRef,
      occasion: parsed.occasion,
      recipientName: parsed.recipientName,
      senderName: parsed.senderName,
      letterText: parsed.letterText,
      closingMessage:
        parsed.closingMessage.trim() || 'Wishing you a magical day!',
      photos: parsed.photos.map((photo, idx) => ({
        id: photo.id,
        url: photo.url,
        alt: photo.alt.trim() || `Memory ${idx + 1}`,
        ...(photo.caption.trim() ? { caption: photo.caption.trim() } : {}),
      })),
      templateConfig: parsed.templateConfig,
      ...(parsed.musicUrl ? { audioUrl: parsed.musicUrl } : {}),
    });

    return {
      status: 'ok',
      data: mapped,
      showFooter: parsed.showFooter,
    };
  } catch {
    return {
      status: 'error',
      message: 'Could not load this surprise right now.',
    };
  }
}
