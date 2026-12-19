import { describe, expect, it } from 'vitest';
import { parseClientEnv } from './env.ts';

const VALID_PUBLISHABLE_KEY = 'sb_publishable_test_example_key';

describe('parseClientEnv', () => {
  it('accepts a valid HTTPS Supabase URL and sb_publishable_ key', () => {
    const result = parseClientEnv({
      VITE_SUPABASE_URL: 'https://example-project.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
    });

    expect(result).toEqual({
      supabaseUrl: 'https://example-project.supabase.co',
      supabasePublishableKey: VALID_PUBLISHABLE_KEY,
    });
  });

  it('allows HTTP localhost URLs (including IPv6 [::1]) in development', () => {
    for (const devUrl of [
      'http://localhost:54321',
      'http://127.0.0.1:54321',
      'http://[::1]:54321',
    ]) {
      const result = parseClientEnv(
        {
          VITE_SUPABASE_URL: devUrl,
          VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
        },
        { isDev: true },
      );
      expect(result.supabaseUrl).toBe(devUrl);
    }

    const fromRawDevFlag = parseClientEnv({
      DEV: true,
      VITE_SUPABASE_URL: 'http://[::1]:54321',
      VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
    });
    expect(fromRawDevFlag.supabaseUrl).toBe('http://[::1]:54321');
  });

  it('rejects HTTP localhost URLs in production and when mode is omitted', () => {
    for (const devUrl of [
      'http://localhost:54321',
      'http://127.0.0.1:54321',
      'http://[::1]:54321',
    ]) {
      expect(() =>
        parseClientEnv(
          {
            VITE_SUPABASE_URL: devUrl,
            VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
          },
          { isDev: false },
        ),
      ).toThrow(/\[::1\]/);

      expect(() =>
        parseClientEnv({
          VITE_SUPABASE_URL: devUrl,
          VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
        }),
      ).toThrow(/HTTPS/i);
    }
  });

  it('rejects URLs with embedded credentials, query strings, or fragments', () => {
    const credentialedUrl = 'https://user:pass@example-project.supabase.co';
    let credentialError = '';
    try {
      parseClientEnv({
        VITE_SUPABASE_URL: credentialedUrl,
        VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
      });
    } catch (error) {
      credentialError = error instanceof Error ? error.message : String(error);
    }
    expect(credentialError).toMatch(/credentials/i);
    expect(credentialError).not.toContain('pass');
    expect(credentialError).not.toContain(credentialedUrl);

    for (const badUrl of [
      'https://example-project.supabase.co?foo=bar',
      'https://example-project.supabase.co?',
      'https://example-project.supabase.co#section',
      'https://example-project.supabase.co#',
    ]) {
      expect(() =>
        parseClientEnv({
          VITE_SUPABASE_URL: badUrl,
          VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
        }),
      ).toThrow(/query strings or fragments/i);
    }
  });

  it('rejects non-HTTPS non-local Supabase URLs', () => {
    expect(() =>
      parseClientEnv(
        {
          VITE_SUPABASE_URL: 'http://example-project.supabase.co',
          VITE_SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE_KEY,
        },
        { isDev: true },
      ),
    ).toThrow(/HTTPS/i);
  });

  it('rejects a publishable key containing only the prefix', () => {
    expect(() =>
      parseClientEnv({
        VITE_SUPABASE_URL: 'https://example-project.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_',
      }),
    ).toThrow(/sb_publishable_/);

    expect(() =>
      parseClientEnv({
        VITE_SUPABASE_URL: 'https://example-project.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_   ',
      }),
    ).toThrow(/sb_publishable_/);
  });

  it('throws with variable names when required env vars are missing', () => {
    expect(() => parseClientEnv({})).toThrow(/VITE_SUPABASE_URL/);
    expect(() => parseClientEnv({})).toThrow(/VITE_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('rejects non-publishable keys without echoing the supplied value', () => {
    const disallowedValue = `sb_${'secret'}_must_not_leak_in_errors`;

    let caughtMessage = '';
    try {
      parseClientEnv({
        VITE_SUPABASE_URL: 'https://example-project.supabase.co',
        VITE_SUPABASE_PUBLISHABLE_KEY: disallowedValue,
      });
    } catch (error) {
      caughtMessage = error instanceof Error ? error.message : String(error);
    }

    expect(caughtMessage).toMatch(/VITE_SUPABASE_PUBLISHABLE_KEY/);
    expect(caughtMessage).toMatch(/sb_publishable_/);
    expect(caughtMessage).not.toContain(disallowedValue);
  });
});
