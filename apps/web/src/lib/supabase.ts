import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types.ts';
import { parseClientEnv } from './env.ts';

let client: SupabaseClient<Database> | null = null;
let configError: string | null = null;

try {
  const env = parseClientEnv(import.meta.env);
  client = createClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
    auth: {
      flowType: 'pkce',
      // Keep false so AuthCallbackPage performs exactly one manual
      // exchangeCodeForSession(code) call without competing auto-exchange.
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
} catch (error) {
  configError =
    error instanceof Error
      ? error.message
      : 'Supabase client configuration is incomplete.';
}

export const supabase = client;
export const supabaseConfigError = configError;
