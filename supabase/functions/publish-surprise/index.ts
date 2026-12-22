import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import {
  UUID_RE,
  generateShareToken,
  hashTokenToPgBytea,
} from '../_shared/token.ts';

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405, origin);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey =
    Deno.env.get('SUPABASE_ANON_KEY') ??
    Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500, origin);
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'NOT_AUTHENTICATED' }, 401, origin);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'NOT_AUTHENTICATED' }, 401, origin);
  }

  let body: { surpriseId?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'INVALID_JSON' }, 400, origin);
  }

  if (typeof body.surpriseId !== 'string' || !UUID_RE.test(body.surpriseId)) {
    return jsonResponse({ error: 'INVALID_SURPRISE_ID' }, 400, origin);
  }

  const surpriseId = body.surpriseId;
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: surprise, error: lookupError } = await adminClient
    .from('surprises')
    .select('id, owner_id, status, letter_text')
    .eq('id', surpriseId)
    .maybeSingle();

  if (lookupError) {
    return jsonResponse({ error: 'LOOKUP_FAILED' }, 500, origin);
  }

  if (!surprise || surprise.owner_id !== user.id) {
    return jsonResponse({ error: 'NOT_FOUND' }, 404, origin);
  }

  if (surprise.status === 'disabled') {
    return jsonResponse(
      { error: 'SURPRISE_DISABLED', message: 'Disabled surprises cannot be published.' },
      409,
      origin,
    );
  }

  if (!surprise.letter_text || surprise.letter_text.trim().length === 0) {
    return jsonResponse(
      {
        error: 'LETTER_REQUIRED',
        message: 'Please write a heartfelt letter before publishing.',
      },
      400,
      origin,
    );
  }

  const token = generateShareToken();
  const tokenHash = await hashTokenToPgBytea(token);

  const { data: published, error: publishError } = await adminClient.rpc(
    'publish_surprise',
    {
      p_owner_id: user.id,
      p_surprise_id: surpriseId,
      p_token_hash: tokenHash,
    },
  );

  if (publishError || !published) {
    return jsonResponse({ error: 'PUBLISH_FAILED' }, 500, origin);
  }

  return jsonResponse(
    {
      surpriseId: published.surprise_id,
      token,
      sharePath: `/s/${token}`,
      expiresAt: published.expires_at,
    },
    200,
    origin,
  );
});
