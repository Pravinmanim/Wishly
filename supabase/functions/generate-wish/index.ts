import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { UUID_RE } from '../_shared/token.ts';
import {
  AI_STYLES,
  type AiLanguage,
  type AiWishStyle,
  buildWishPrompts,
  parseAiWishResponse,
} from './prompt.ts';

const VALID_LANGUAGES = new Set<AiLanguage>(['en', 'ta', 'tanglish']);
const VALID_STYLES = new Set<AiWishStyle>(AI_STYLES);
const VALID_RELATIONSHIPS = new Set(['friend', 'sister', 'brother']);
const VALID_OCCASIONS = new Set(['birthday', 'anniversary']);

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
  const aiApiKey = Deno.env.get('AI_API_KEY');
  const aiModel = Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini';
  const aiBaseUrl =
    Deno.env.get('AI_API_BASE_URL') ?? 'https://api.openai.com/v1';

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

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'INVALID_JSON' }, 400, origin);
  }

  const relationshipSlug = body.relationshipSlug;
  const occasionSlug = body.occasionSlug;
  const language = body.language;
  const style = body.style;
  const recipientName = body.recipientName;
  const senderName = body.senderName;
  const memoryHint = body.memoryHint;
  const surpriseId = body.surpriseId;

  if (
    typeof relationshipSlug !== 'string' ||
    !VALID_RELATIONSHIPS.has(relationshipSlug) ||
    typeof occasionSlug !== 'string' ||
    !VALID_OCCASIONS.has(occasionSlug) ||
    typeof language !== 'string' ||
    !VALID_LANGUAGES.has(language as AiLanguage) ||
    typeof style !== 'string' ||
    !VALID_STYLES.has(style as AiWishStyle) ||
    typeof recipientName !== 'string' ||
    recipientName.trim().length === 0 ||
    recipientName.trim().length > 80 ||
    typeof senderName !== 'string' ||
    senderName.trim().length === 0 ||
    senderName.trim().length > 80
  ) {
    return jsonResponse({ error: 'INVALID_INPUT' }, 400, origin);
  }

  const validSurpriseId =
    typeof surpriseId === 'string' && UUID_RE.test(surpriseId)
      ? surpriseId
      : null;

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // Insert pending row first so enforce_ai_limit() enforces per-user & global caps.
  const { data: genRow, error: insertError } = await adminClient
    .from('ai_generations')
    .insert({
      user_id: user.id,
      surprise_id: validSurpriseId,
      language,
      style,
      status: 'pending',
    })
    .select('id')
    .single();

  if (insertError) {
    if (insertError.message.includes('AI_PAUSED')) {
      return jsonResponse(
        {
          error: 'AI_PAUSED',
          message:
            'AI wish generation is temporarily paused. You can still write your own letter.',
        },
        503,
        origin,
      );
    }
    if (insertError.message.includes('LIMIT_AI_PER_DAY')) {
      return jsonResponse(
        {
          error: 'LIMIT_AI_PER_DAY',
          message:
            'You have reached today’s AI wish limit (5 per day). You can still write your own letter.',
        },
        429,
        origin,
      );
    }
    return jsonResponse({ error: 'AI_RESERVATION_FAILED' }, 500, origin);
  }

  await adminClient.from('analytics_events').insert({
    event_name: 'ai_generation_requested',
    user_id: user.id,
    surprise_id: validSurpriseId,
    properties: { language, style },
  });

  if (!aiApiKey) {
    await adminClient
      .from('ai_generations')
      .update({ status: 'failed' })
      .eq('id', genRow.id);
    return jsonResponse(
      {
        error: 'AI_UNAVAILABLE',
        message: 'AI wish generation is not configured yet.',
      },
      503,
      origin,
    );
  }

  const { systemPrompt, userPrompt } = buildWishPrompts({
    relationshipSlug: relationshipSlug as 'friend' | 'sister' | 'brother',
    occasionSlug: occasionSlug as 'birthday' | 'anniversary',
    language: language as AiLanguage,
    style: style as AiWishStyle,
    recipientName,
    senderName,
    memoryHint: typeof memoryHint === 'string' ? memoryHint : undefined,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const aiRes = await fetch(`${aiBaseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiApiKey}`,
      },
      body: JSON.stringify({
        model: aiModel,
        temperature: 0.8,
        max_tokens: 550,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!aiRes.ok) {
      throw new Error(`AI provider returned ${aiRes.status}`);
    }

    const aiJson = (await aiRes.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const rawContent = aiJson.choices?.[0]?.message?.content ?? '';
    const wish = parseAiWishResponse(rawContent);

    await adminClient
      .from('ai_generations')
      .update({
        status: 'success',
        input_tokens: aiJson.usage?.prompt_tokens ?? null,
        output_tokens: aiJson.usage?.completion_tokens ?? null,
        model: aiJson.model ?? aiModel,
      })
      .eq('id', genRow.id);

    return jsonResponse(wish, 200, origin);
  } catch {
    await adminClient
      .from('ai_generations')
      .update({ status: 'failed' })
      .eq('id', genRow.id);

    await adminClient.from('analytics_events').insert({
      event_name: 'ai_generation_failed',
      user_id: user.id,
      surprise_id: validSurpriseId,
      properties: { language, style },
    });

    return jsonResponse(
      {
        error: 'AI_FAILED',
        message:
          'Could not generate a wish right now. You can write your own or try again.',
      },
      502,
      origin,
    );
  } finally {
    clearTimeout(timeout);
  }
});
