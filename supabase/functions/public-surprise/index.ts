import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { checkRateLimit, hashClientIp } from '../_shared/rateLimit.ts';
import {
  UUID_RE,
  hashTokenToPgBytea,
  isValidShareTokenFormat,
} from '../_shared/token.ts';

const SIGNED_URL_TTL_SECONDS = 1800;

interface RawPublicPhoto {
  id: string;
  storage_path: string;
  alt_text: string;
  caption: string;
  sort_order: number;
}

interface RawPublicSurprise {
  surprise_ref: string;
  occasion: string;
  recipient_name: string;
  sender_name: string;
  language: string;
  letter_text: string;
  closing_message: string;
  template_config: unknown;
  music_storage_path: string | null;
  show_footer: boolean;
  photos: RawPublicPhoto[];
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405, origin);
  }

  const ipHash = await hashClientIp(req);
  if (!checkRateLimit(`public:${ipHash}`, 40, 60_000)) {
    return jsonResponse({ error: 'RATE_LIMITED' }, 429, origin);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500, origin);
  }

  let body: { token?: unknown; anonId?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'SURPRISE_UNAVAILABLE' }, 404, origin);
  }

  if (!isValidShareTokenFormat(body.token)) {
    return jsonResponse({ error: 'SURPRISE_UNAVAILABLE' }, 404, origin);
  }

  const anonId =
    typeof body.anonId === 'string' && UUID_RE.test(body.anonId)
      ? body.anonId
      : null;

  const tokenHash = await hashTokenToPgBytea(body.token);
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data, error } = await adminClient.rpc('get_public_surprise', {
    p_token_hash: tokenHash,
    p_anon_id: anonId,
  });

  if (error || !data) {
    return jsonResponse({ error: 'SURPRISE_UNAVAILABLE' }, 404, origin);
  }

  const raw = data as RawPublicSurprise;
  const photoPaths = (raw.photos ?? []).map((p) => p.storage_path);
  const signedMap: Record<string, string> = {};

  if (photoPaths.length > 0) {
    const { data: signedUrls } = await adminClient.storage
      .from('surprise-media')
      .createSignedUrls(photoPaths, SIGNED_URL_TTL_SECONDS);

    for (const item of signedUrls ?? []) {
      if (item.path && item.signedUrl) {
        signedMap[item.path] = item.signedUrl;
      }
    }
  }

  let musicUrl: string | null = null;
  if (raw.music_storage_path) {
    const { data: signedMusic } = await adminClient.storage
      .from('surprise-media')
      .createSignedUrl(raw.music_storage_path, SIGNED_URL_TTL_SECONDS);
    musicUrl = signedMusic?.signedUrl ?? null;
  }

  // Strip all internal storage paths before returning to anonymous recipients.
  const photos = (raw.photos ?? [])
    .filter((p) => Boolean(signedMap[p.storage_path]))
    .map((p) => ({
      id: p.id,
      url: signedMap[p.storage_path],
      alt: p.alt_text,
      caption: p.caption,
    }));

  return jsonResponse(
    {
      surpriseRef: raw.surprise_ref,
      occasion: raw.occasion,
      recipientName: raw.recipient_name,
      senderName: raw.sender_name,
      language: raw.language,
      letterText: raw.letter_text,
      closingMessage: raw.closing_message,
      templateConfig: raw.template_config,
      musicUrl,
      showFooter: raw.show_footer,
      photos,
    },
    200,
    origin,
  );
});
