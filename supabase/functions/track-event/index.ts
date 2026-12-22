import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { checkRateLimit, hashClientIp } from '../_shared/rateLimit.ts';
import {
  UUID_RE,
  hashTokenToPgBytea,
  isValidShareTokenFormat,
} from '../_shared/token.ts';

const ALLOWED_EVENTS = new Set([
  'landing_viewed',
  'gift_opened',
  'reveal_completed',
  'create_yours_clicked',
]);

const MAX_PROPERTIES_BYTES = 2048;

function sanitizeProperties(raw: unknown): Record<string, unknown> | null {
  if (raw === undefined || raw === null) {
    return {};
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  try {
    const serialized = JSON.stringify(raw);
    if (new TextEncoder().encode(serialized).length > MAX_PROPERTIES_BYTES) {
      return null;
    }
    return JSON.parse(serialized) as Record<string, unknown>;
  } catch {
    return null;
  }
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
  if (!checkRateLimit(`track:${ipHash}`, 60, 60_000)) {
    return jsonResponse({ error: 'RATE_LIMITED' }, 429, origin);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500, origin);
  }

  let body: {
    eventName?: unknown;
    anonId?: unknown;
    token?: unknown;
    properties?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'INVALID_BODY' }, 400, origin);
  }

  if (
    typeof body.eventName !== 'string' ||
    !ALLOWED_EVENTS.has(body.eventName)
  ) {
    return jsonResponse({ error: 'INVALID_EVENT' }, 400, origin);
  }

  const anonId =
    typeof body.anonId === 'string' && UUID_RE.test(body.anonId)
      ? body.anonId
      : null;

  if (anonId && !checkRateLimit(`track:anon:${anonId}`, 40, 60_000)) {
    return jsonResponse({ error: 'RATE_LIMITED' }, 429, origin);
  }

  const properties = sanitizeProperties(body.properties);
  if (!properties) {
    return jsonResponse({ error: 'INVALID_PROPERTIES' }, 400, origin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  let surpriseId: string | null = null;
  if (
    body.eventName !== 'landing_viewed' &&
    isValidShareTokenFormat(body.token)
  ) {
    const tokenHash = await hashTokenToPgBytea(body.token);
    const { data: linkRow } = await adminClient
      .from('surprise_links')
      .select('surprise_id')
      .eq('token_hash', tokenHash)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (linkRow?.surprise_id) {
      surpriseId = linkRow.surprise_id as string;
    }
  }

  const { error } = await adminClient.from('analytics_events').insert({
    event_name: body.eventName,
    anon_id: anonId,
    surprise_id: surpriseId,
    properties,
  });

  if (error) {
    return jsonResponse({ error: 'EVENT_STORE_FAILED' }, 500, origin);
  }

  return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
});
