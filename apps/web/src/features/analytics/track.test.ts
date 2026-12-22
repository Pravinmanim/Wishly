import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { trackEvent } from './track.ts';

describe('trackEvent', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test_key_123');
    window.localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('posts allow-listed event payload to track-event edge function', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock;

    await trackEvent('landing_viewed', { properties: { source: 'home' } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://example.supabase.co/functions/v1/track-event');
    expect(init.method).toBe('POST');
    const parsedBody = JSON.parse(String(init.body)) as {
      eventName: string;
      anonId: string;
      properties: Record<string, string>;
    };
    expect(parsedBody.eventName).toBe('landing_viewed');
    expect(parsedBody.anonId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(parsedBody.properties).toEqual({ source: 'home' });
  });

  it('never throws when fetch fails', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network down'));

    await expect(trackEvent('gift_opened')).resolves.toBeUndefined();
  });
});
