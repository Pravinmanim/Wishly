import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { checkRateLimit, hashClientIp } from '../_shared/rateLimit.ts';
import { hashTokenToPgBytea, isValidShareTokenFormat } from '../_shared/token.ts';

const VALID_REASONS = new Set([
  'harassment',
  'inappropriate',
  'spam',
  'privacy',
  'other',
]);

const MAX_DETAILS_LENGTH = 500;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405, origin);
  }

  const ipHash = await hashClientIp(req);
  if (!checkRateLimit(`report:${ipHash}`, 5, 60_000)) {
    return jsonResponse({ error: 'RATE_LIMITED' }, 429, origin);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500, origin);
  }

  let body: {
    token?: unknown;
    reason?: unknown;
    details?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'INVALID_BODY' }, 400, origin);
  }

  if (!isValidShareTokenFormat(body.token)) {
    return jsonResponse({ error: 'SURPRISE_UNAVAILABLE' }, 404, origin);
  }

  if (typeof body.reason !== 'string' || !VALID_REASONS.has(body.reason)) {
    return jsonResponse({ error: 'INVALID_REASON' }, 400, origin);
  }

  const rawDetails = typeof body.details === 'string' ? body.details.trim() : '';
  if (rawDetails.length > MAX_DETAILS_LENGTH) {
    return jsonResponse({ error: 'DETAILS_TOO_LONG' }, 400, origin);
  }

  const tokenHash = await hashTokenToPgBytea(body.token);
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: linkRow } = await adminClient
    .from('surprise_links')
    .select('surprise_id')
    .eq('token_hash', tokenHash)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (!linkRow?.surprise_id) {
    return jsonResponse({ error: 'SURPRISE_UNAVAILABLE' }, 404, origin);
  }

  const surpriseId = linkRow.surprise_id as string;

  const { error: reportError } = await adminClient.from('reports').insert({
    surprise_id: surpriseId,
    reason: body.reason,
    details: rawDetails,
  });

  if (reportError) {
    return jsonResponse({ error: 'REPORT_FAILED' }, 500, origin);
  }

  // Best-effort analytics logging; never fail the report if analytics insert fails.
  await adminClient.from('analytics_events').insert({
    event_name: 'report_submitted',
    surprise_id: surpriseId,
    properties: { reason: body.reason },
  });

  return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
});
