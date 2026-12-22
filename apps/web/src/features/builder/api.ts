import { z } from 'zod';
import { parseClientEnv } from '../../lib/env.ts';
import { supabase, supabaseConfigError } from '../../lib/supabase.ts';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  type AllowedMediaMimeType,
  type CataloguesData,
  type MyUsage,
  type SurpriseFormValues,
  type SurpriseMediaItem,
  type SurpriseSummary,
  mediaMetadataSchema,
  myUsageSchema,
  normalizeLanguage,
  normalizeSurpriseStatus,
  surpriseFormSchema,
} from './schemas.ts';

function requireClient() {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ?? 'Supabase client is not configured.',
    );
  }
  return supabase;
}

function mapDatabaseError(error: { message: string; code?: string }): Error {
  if (error.message.includes('LIMIT_SURPRISES_PER_DAY')) {
    return new Error(
      'You have reached today’s surprise creation limit. Come back tomorrow to create more.',
    );
  }
  if (error.message.includes('LIMIT_PHOTOS_PER_SURPRISE')) {
    return new Error('Photo limit reached for this surprise.');
  }
  if (error.message.includes('MEDIA_OWNER_MISMATCH')) {
    return new Error('Invalid photo upload path or surprise ownership.');
  }
  if (error.message.includes('NOT_AUTHENTICATED')) {
    return new Error('Please sign in again to continue.');
  }
  return new Error(error.message);
}

export async function fetchCatalogues(): Promise<CataloguesData> {
  const client = requireClient();

  const [relRes, occRes, tplRes, musicRes] = await Promise.all([
    client
      .from('relationships')
      .select('id, slug, label, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    client
      .from('occasions')
      .select('id, slug, label, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    client
      .from('templates')
      .select('id, slug, name, config, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    // Explicit column projection only: licence_note is excluded from client SELECT grants.
    client
      .from('music_tracks')
      .select('id, slug, title, storage_path')
      .eq('is_active', true)
      .order('title', { ascending: true }),
  ]);

  if (relRes.error) throw mapDatabaseError(relRes.error);
  if (occRes.error) throw mapDatabaseError(occRes.error);
  if (tplRes.error) throw mapDatabaseError(tplRes.error);
  if (musicRes.error) throw mapDatabaseError(musicRes.error);

  return {
    relationships: relRes.data ?? [],
    occasions: occRes.data ?? [],
    templates: tplRes.data ?? [],
    musicTracks: musicRes.data ?? [],
  };
}

export async function fetchMyUsage(): Promise<MyUsage> {
  const client = requireClient();
  const { data, error } = await client.rpc('my_usage');
  if (error) {
    throw mapDatabaseError(error);
  }
  return myUsageSchema.parse(data);
}

export async function fetchMySurprises(): Promise<SurpriseSummary[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('surprises')
    .select(
      'id, recipient_name, sender_name, status, occasion_id, template_id, relationship_id, music_track_id, language, letter_text, closing_message, published_at, expires_at, created_at, updated_at',
    )
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  if (error) {
    throw mapDatabaseError(error);
  }

  return (data ?? []).map((row) => ({
    ...row,
    status: normalizeSurpriseStatus(row.status),
    language: normalizeLanguage(row.language),
  }));
}

export async function createSignedMediaUrls(
  paths: ReadonlyArray<string>,
): Promise<Record<string, string>> {
  if (paths.length === 0) {
    return {};
  }
  const client = requireClient();
  const { data, error } = await client.storage
    .from('surprise-media')
    .createSignedUrls([...paths], 3600);

  if (error) {
    throw new Error(error.message);
  }

  const map: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      map[item.path] = item.signedUrl;
    }
  }
  return map;
}

export async function fetchSurpriseWithMedia(surpriseId: string): Promise<{
  surprise: SurpriseSummary;
  media: SurpriseMediaItem[];
}> {
  const client = requireClient();

  const [surpriseRes, mediaRes] = await Promise.all([
    client
      .from('surprises')
      .select(
        'id, recipient_name, sender_name, status, occasion_id, template_id, relationship_id, music_track_id, language, letter_text, closing_message, published_at, expires_at, created_at, updated_at',
      )
      .eq('id', surpriseId)
      .maybeSingle(),
    client
      .from('surprise_media')
      .select(
        'id, surprise_id, storage_path, mime_type, size_bytes, alt_text, caption, sort_order, created_at',
      )
      .eq('surprise_id', surpriseId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);

  if (surpriseRes.error) throw mapDatabaseError(surpriseRes.error);
  if (!surpriseRes.data) {
    throw new Error('Surprise not found.');
  }
  if (mediaRes.error) throw mapDatabaseError(mediaRes.error);

  const rawMedia = mediaRes.data ?? [];
  const signedMap = await createSignedMediaUrls(
    rawMedia.map((m) => m.storage_path),
  );

  const media: SurpriseMediaItem[] = rawMedia.map((row) => {
    const mimeType: AllowedMediaMimeType = ALLOWED_MEDIA_MIME_TYPES.includes(
      row.mime_type as AllowedMediaMimeType,
    )
      ? (row.mime_type as AllowedMediaMimeType)
      : 'image/jpeg';

    return {
      ...row,
      mime_type: mimeType,
      signedUrl: signedMap[row.storage_path] ?? null,
    };
  });

  return {
    surprise: {
      ...surpriseRes.data,
      status: normalizeSurpriseStatus(surpriseRes.data.status),
      language: normalizeLanguage(surpriseRes.data.language),
    },
    media,
  };
}

/**
 * Inserts a new draft row with only the 9 column-level granted fields.
 * Never sends owner_id, status, published_at, or expires_at.
 */
export async function createSurpriseDraft(
  values: SurpriseFormValues,
): Promise<SurpriseSummary> {
  const client = requireClient();
  const parsed = surpriseFormSchema.parse(values);

  const { data, error } = await client
    .from('surprises')
    .insert({
      relationship_id: parsed.relationship_id,
      occasion_id: parsed.occasion_id,
      template_id: parsed.template_id,
      music_track_id: parsed.music_track_id,
      recipient_name: parsed.recipient_name,
      sender_name: parsed.sender_name,
      language: parsed.language,
      letter_text: parsed.letter_text,
      closing_message: parsed.closing_message,
    })
    .select(
      'id, recipient_name, sender_name, status, occasion_id, template_id, relationship_id, music_track_id, language, letter_text, closing_message, published_at, expires_at, created_at, updated_at',
    )
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  return {
    ...data,
    status: normalizeSurpriseStatus(data.status),
    language: normalizeLanguage(data.language),
  };
}

/**
 * Updates only the 9 column-level granted content fields on an existing surprise.
 */
export async function updateSurpriseDraft(
  surpriseId: string,
  values: SurpriseFormValues,
): Promise<SurpriseSummary> {
  const client = requireClient();
  const parsed = surpriseFormSchema.parse(values);

  const { data, error } = await client
    .from('surprises')
    .update({
      relationship_id: parsed.relationship_id,
      occasion_id: parsed.occasion_id,
      template_id: parsed.template_id,
      music_track_id: parsed.music_track_id,
      recipient_name: parsed.recipient_name,
      sender_name: parsed.sender_name,
      language: parsed.language,
      letter_text: parsed.letter_text,
      closing_message: parsed.closing_message,
    })
    .eq('id', surpriseId)
    .select(
      'id, recipient_name, sender_name, status, occasion_id, template_id, relationship_id, music_track_id, language, letter_text, closing_message, published_at, expires_at, created_at, updated_at',
    )
    .maybeSingle();

  if (error) {
    throw mapDatabaseError(error);
  }
  if (!data) {
    throw new Error('This surprise can no longer be edited.');
  }

  return {
    ...data,
    status: normalizeSurpriseStatus(data.status),
    language: normalizeLanguage(data.language),
  };
}

/**
 * Deletes a draft or unpublished surprise:
 * 1) Verifies permitted status ('draft' | 'unpublished'),
 * 2) Removes private Storage objects FIRST,
 * 3) Deletes the database row (cascading surprise_media).
 */
export async function deleteSurprise(surpriseId: string): Promise<void> {
  const client = requireClient();

  const { data: target, error: targetError } = await client
    .from('surprises')
    .select('id, status')
    .eq('id', surpriseId)
    .maybeSingle();

  if (targetError) throw mapDatabaseError(targetError);
  if (!target) throw new Error('Surprise not found.');
  if (target.status !== 'draft' && target.status !== 'unpublished') {
    throw new Error('Only draft or unpublished surprises can be deleted.');
  }

  const { data: mediaRows, error: mediaError } = await client
    .from('surprise_media')
    .select('storage_path')
    .eq('surprise_id', surpriseId);

  if (mediaError) throw mapDatabaseError(mediaError);

  const paths = (mediaRows ?? []).map((row) => row.storage_path);
  if (paths.length > 0) {
    const { error: storageError } = await client.storage
      .from('surprise-media')
      .remove(paths);
    if (storageError) {
      throw new Error(
        `Could not remove uploaded photos before deleting: ${storageError.message}`,
      );
    }
  }

  const { error: deleteError } = await client
    .from('surprises')
    .delete()
    .eq('id', surpriseId);

  if (deleteError) {
    throw mapDatabaseError(deleteError);
  }
}

export async function uploadToPrivateStorage(params: {
  storagePath: string;
  blob: Blob;
  mimeType: AllowedMediaMimeType;
}): Promise<void> {
  const client = requireClient();
  const { error } = await client.storage
    .from('surprise-media')
    .upload(params.storagePath, params.blob, {
      contentType: params.mimeType,
      upsert: false,
    });

  if (error) {
    throw new Error(error.message);
  }
}

export async function insertSurpriseMedia(params: {
  surpriseId: string;
  storagePath: string;
  mimeType: AllowedMediaMimeType;
  sizeBytes: number;
  altText: string;
  caption: string;
  sortOrder: number;
}): Promise<SurpriseMediaItem> {
  const client = requireClient();
  const meta = mediaMetadataSchema.parse({
    alt_text: params.altText,
    caption: params.caption,
    sort_order: params.sortOrder,
  });

  // Never send owner_id: Postgres defaults owner_id to auth.uid().
  const { data, error } = await client
    .from('surprise_media')
    .insert({
      surprise_id: params.surpriseId,
      storage_path: params.storagePath,
      mime_type: params.mimeType,
      size_bytes: params.sizeBytes,
      alt_text: meta.alt_text,
      caption: meta.caption,
      sort_order: meta.sort_order,
    })
    .select(
      'id, surprise_id, storage_path, mime_type, size_bytes, alt_text, caption, sort_order, created_at',
    )
    .single();

  if (error) {
    throw mapDatabaseError(error);
  }

  const signedMap = await createSignedMediaUrls([data.storage_path]);

  return {
    ...data,
    mime_type: params.mimeType,
    signedUrl: signedMap[data.storage_path] ?? null,
  };
}

export async function updateSurpriseMedia(
  mediaId: string,
  values: { alt_text: string; caption: string; sort_order: number },
): Promise<void> {
  const client = requireClient();
  const parsed = mediaMetadataSchema.parse(values);

  const { error } = await client
    .from('surprise_media')
    .update({
      alt_text: parsed.alt_text,
      caption: parsed.caption,
      sort_order: parsed.sort_order,
    })
    .eq('id', mediaId);

  if (error) {
    throw mapDatabaseError(error);
  }
}

export async function deleteSurpriseMedia(
  mediaId: string,
  storagePath: string,
): Promise<void> {
  const client = requireClient();

  const { error: storageError } = await client.storage
    .from('surprise-media')
    .remove([storagePath]);

  if (storageError) {
    throw new Error(`Could not delete photo file: ${storageError.message}`);
  }

  const { error: dbError } = await client
    .from('surprise_media')
    .delete()
    .eq('id', mediaId);

  if (dbError) {
    throw mapDatabaseError(dbError);
  }
}

export interface PublishedSurpriseLink {
  surpriseId: string;
  token: string;
  sharePath: string;
  expiresAt: string;
}

const publishResponseSchema = z.object({
  surpriseId: z.string().uuid(),
  token: z.string().min(1),
  sharePath: z.string().startsWith('/s/'),
  expiresAt: z.string().min(1),
});

export async function publishSurprise(
  surpriseId: string,
): Promise<PublishedSurpriseLink> {
  const client = requireClient();
  const env = parseClientEnv(import.meta.env);

  const {
    data: { session },
    error: sessionError,
  } = await client.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error('Please sign in again to publish.');
  }

  const response = await fetch(
    `${env.supabaseUrl}/functions/v1/publish-surprise`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.supabasePublishableKey,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ surpriseId }),
    },
  );

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
  };

  if (!response.ok) {
    if (payload.error === 'LETTER_REQUIRED') {
      throw new Error(
        payload.message ?? 'Please write a heartfelt letter before publishing.',
      );
    }
    if (payload.error === 'SURPRISE_DISABLED') {
      throw new Error('Disabled surprises cannot be published.');
    }
    throw new Error(payload.message ?? 'Could not publish surprise.');
  }

  return publishResponseSchema.parse(payload);
}

export async function unpublishSurprise(surpriseId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('unpublish_surprise', {
    p_surprise_id: surpriseId,
  });
  if (error) {
    throw mapDatabaseError(error);
  }
}

export type AiWishStyle = 'warm' | 'playful' | 'poetic' | 'short';

export interface GenerateWishInput {
  surpriseId?: string;
  relationshipSlug: string;
  occasionSlug: string;
  language: 'en' | 'ta' | 'tanglish';
  style: AiWishStyle;
  recipientName: string;
  senderName: string;
  memoryHint?: string;
}

export interface GeneratedWishResult {
  letterText: string;
  closingMessage: string;
}

const generateWishResponseSchema = z.object({
  letterText: z.string().min(1).max(2000),
  closingMessage: z.string().max(240).default(''),
});

export async function generateWish(
  input: GenerateWishInput,
): Promise<GeneratedWishResult> {
  const client = requireClient();
  const env = parseClientEnv(import.meta.env);

  const {
    data: { session },
    error: sessionError,
  } = await client.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error('Please sign in again to use AI wish suggestions.');
  }

  const response = await fetch(
    `${env.supabaseUrl}/functions/v1/generate-wish`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.supabasePublishableKey,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(input),
    },
  );

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
  };

  if (!response.ok) {
    throw new Error(payload.message ?? 'Could not generate a wish right now.');
  }

  return generateWishResponseSchema.parse(payload);
}

export type PremiumFeatureKey =
  'premium_themes' | 'remove_footer' | 'more_photos' | 'longer_link';

export async function recordPremiumInterest(
  featureKey: PremiumFeatureKey,
  source: string,
): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('record_premium_interest', {
    p_feature_key: featureKey,
    p_source: source,
  });
  if (error) {
    throw mapDatabaseError(error);
  }
}

export async function recordMorePhotosInterest(): Promise<void> {
  return recordPremiumInterest('more_photos', 'photo_step');
}
