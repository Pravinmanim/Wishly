import { z } from 'zod';

export interface ClientEnv {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

export interface ParseClientEnvOptions {
  isDev?: boolean;
}

const PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';

function isLocalhostHostname(hostname: string): boolean {
  return (
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
  );
}

function createClientEnvSchema(isDev: boolean) {
  return z.object({
    VITE_SUPABASE_URL: z
      .string({
        error: 'Missing VITE_SUPABASE_URL. Set it in apps/web/.env.local.',
      })
      .trim()
      .min(1, 'Missing VITE_SUPABASE_URL. Set it in apps/web/.env.local.')
      .pipe(
        z.url({
          error: 'VITE_SUPABASE_URL must be a valid URL.',
        }),
      )
      .refine((value) => {
        const parsed = new URL(value);
        return parsed.username === '' && parsed.password === '';
      }, 'VITE_SUPABASE_URL must not contain embedded credentials.')
      .refine((value) => {
        const parsed = new URL(value);
        return (
          !value.includes('?') &&
          !value.includes('#') &&
          parsed.search === '' &&
          parsed.hash === ''
        );
      }, 'VITE_SUPABASE_URL must not contain query strings or fragments.')
      .refine((value) => {
        const parsed = new URL(value);
        if (parsed.protocol === 'https:') {
          return true;
        }
        return (
          isDev &&
          parsed.protocol === 'http:' &&
          isLocalhostHostname(parsed.hostname)
        );
      }, 'VITE_SUPABASE_URL must use HTTPS (HTTP is allowed only for localhost, 127.0.0.1, or [::1] in development).'),
    VITE_SUPABASE_PUBLISHABLE_KEY: z
      .string({
        error:
          'Missing VITE_SUPABASE_PUBLISHABLE_KEY. Set it in apps/web/.env.local.',
      })
      .trim()
      .min(
        1,
        'Missing VITE_SUPABASE_PUBLISHABLE_KEY. Set it in apps/web/.env.local.',
      )
      .refine(
        (value) =>
          value.startsWith(PUBLISHABLE_KEY_PREFIX) &&
          value.slice(PUBLISHABLE_KEY_PREFIX.length).trim().length > 0,
        'VITE_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key (sb_publishable_...). Never use sb_secret_ or service_role keys in frontend code.',
      ),
  });
}

export function parseClientEnv(
  rawEnv: Readonly<Record<string, unknown>>,
  options?: ParseClientEnvOptions,
): ClientEnv {
  // Fail closed to production rules unless development mode is explicitly set.
  const isDev = options?.isDev ?? rawEnv.DEV === true;
  const result = createClientEnvSchema(isDev).safeParse({
    VITE_SUPABASE_URL: rawEnv.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: rawEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!result.success) {
    // Only emit static schema messages so no credential value is ever logged.
    const message = result.error.issues.map((issue) => issue.message).join(' ');
    throw new Error(message);
  }

  return {
    supabaseUrl: result.data.VITE_SUPABASE_URL,
    supabasePublishableKey: result.data.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
}
