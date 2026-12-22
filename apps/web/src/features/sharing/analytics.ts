export const MOMENT_SHARE_EVENTS = [
  'moment_generated',
  'moment_downloaded',
  'share_sheet_opened',
  'share_link_copied',
  'mystery_card_generated',
  'countdown_card_generated',
] as const;

export const SENDER_STORY_EVENTS = [
  'story_preview_opened',
  'story_card_generated',
  'story_card_downloaded',
  'instagram_share_sheet_opened',
  'whatsapp_share_started',
  'surprise_link_copied',
] as const;

export type MomentShareEventName = (typeof MOMENT_SHARE_EVENTS)[number];
export type SenderStoryEventName = (typeof SENDER_STORY_EVENTS)[number];
export type ShareEventName = MomentShareEventName | SenderStoryEventName;

/**
 * Records non-PII client-side viral sharing events.
 * Server persistence to public.analytics_events is deferred until the
 * Phase 6 track-event Edge Function and schema allow-list update.
 */
export function recordShareEvent(eventName: ShareEventName): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(
    new CustomEvent('wishly:share-event', {
      detail: { eventName },
    }),
  );
}
