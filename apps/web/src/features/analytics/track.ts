import { parseClientEnv } from '../../lib/env.ts';
import { getOrCreateAnonId } from '../reveal/publicApi.ts';

export type TrackableEventName =
  | 'landing_viewed'
  | 'gift_opened'
  | 'reveal_completed'
  | 'create_yours_clicked';

export interface TrackEventOptions {
  token?: string;
  properties?: Record<string, string | number | boolean>;
}

/**
 * Best-effort, privacy-conscious funnel event tracker.
 * Never throws or blocks user interactions, and never sends PII or IP addresses.
 */
export async function trackEvent(
  eventName: TrackableEventName,
  options: TrackEventOptions = {},
): Promise<void> {
  try {
    const env = parseClientEnv(import.meta.env);
    const anonId = getOrCreateAnonId();

    await fetch(`${env.supabaseUrl}/functions/v1/track-event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.supabasePublishableKey,
      },
      body: JSON.stringify({
        eventName,
        anonId,
        token: options.token,
        properties: options.properties ?? {},
      }),
      keepalive: true,
    });
  } catch {
    // Analytics must never interrupt the user experience.
  }
}
