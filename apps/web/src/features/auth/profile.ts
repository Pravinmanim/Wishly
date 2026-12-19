import { z } from 'zod';
import { supabase } from '../../lib/supabase.ts';
import type { ProfileState } from './types.ts';

const userProfileSchema = z.object({
  id: z.uuid(),
  display_name: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

function isMissingRelationError(code: string | undefined): boolean {
  // 42P01 = PostgreSQL undefined_table; PGRST205 = PostgREST table not found in schema cache.
  return code === '42P01' || code === 'PGRST205';
}

/**
 * Reads only the authenticated user's own profile row via RLS.
 * Profile creation happens exclusively in the PostgreSQL auth trigger
 * (planned in a separate approved migration), never from the browser.
 */
export async function fetchOwnProfile(userId: string): Promise<ProfileState> {
  if (!supabase) {
    return {
      status: 'pending_db',
      profile: null,
      message:
        'Supabase is not configured yet. Profile loading is waiting for local environment setup.',
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    if (isMissingRelationError(error.code)) {
      return {
        status: 'pending_db',
        profile: null,
        message:
          'Profile setup is pending. The profiles database migration has not been applied on wishly-dev yet.',
      };
    }

    return {
      status: 'error',
      profile: null,
      message:
        'Unable to load your profile right now. Please refresh and try again.',
    };
  }

  if (!data) {
    return {
      status: 'missing',
      profile: null,
      message:
        'Your profile record has not been created yet. Once the database signup trigger is applied, sign out and sign back in to finish setup.',
    };
  }

  const parsed = userProfileSchema.safeParse(data);
  if (!parsed.success) {
    return {
      status: 'error',
      profile: null,
      message: 'Received an unexpected profile format. Please try again later.',
    };
  }

  if (parsed.data.id !== userId) {
    return {
      status: 'error',
      profile: null,
      message:
        'Unable to verify your profile right now. Please try again later.',
    };
  }

  return {
    status: 'loaded',
    profile: parsed.data,
    message: null,
  };
}
