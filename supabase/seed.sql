-- Wishly MVP seed catalogue (idempotent)
--
-- STATUS: FOR REVIEW ONLY — NOT EXECUTED AND NOT TESTED YET.
-- Run ONLY after 0001_phase1_profiles.sql and 0002_wishly_mvp.sql are applied.
--
-- Approved MVP scope:
-- - Plan: free (5 photos, 10 surprises/day, 5 AI/day, 30-day links, footer ON)
-- - Relationships (3): friend, sister, brother
-- - Occasions (2): birthday, anniversary
-- - Templates (2): Midnight Gold (#1B1035), Warm Rose (#2B1325)
-- - Music tracks: intentionally empty until verified royalty-free tracks with
--   licence notes are added.

begin;

insert into public.plan_limits (
  plan,
  max_photos,
  surprises_per_day,
  ai_per_day,
  link_expiry_days,
  show_footer
)
values ('free', 5, 10, 5, 30, true)
on conflict (plan) do update
set max_photos = excluded.max_photos,
    surprises_per_day = excluded.surprises_per_day,
    ai_per_day = excluded.ai_per_day,
    link_expiry_days = excluded.link_expiry_days,
    show_footer = excluded.show_footer;

insert into public.relationships (slug, label, sort_order, is_active)
values
  ('friend', 'Friend', 1, true),
  ('sister', 'Sister', 2, true),
  ('brother', 'Brother', 3, true)
on conflict (slug) do update
set label = excluded.label,
    sort_order = excluded.sort_order,
    is_active = excluded.is_active;

insert into public.occasions (slug, label, sort_order, is_active)
values
  ('birthday', 'Birthday', 1, true),
  ('anniversary', 'Anniversary', 2, true)
on conflict (slug) do update
set label = excluded.label,
    sort_order = excluded.sort_order,
    is_active = excluded.is_active;

insert into public.templates (slug, name, config, sort_order, is_active)
values
  (
    'midnight-gold',
    'Midnight Gold',
    '{
      "palette": { "bg": "#1B1035", "accent": "#FFB84D", "text": "#FFFFFF" },
      "scene": ["welcome", "giftbox", "gallery", "letter", "celebration", "final"],
      "giftbox": { "style": "classic", "ribbon": "#FFB84D", "openAnimation": "lid-pop" },
      "celebration": { "type": "confetti", "durationMs": 4000 },
      "fonts": { "heading": "Poppins", "body": "Inter" }
    }'::jsonb,
    1,
    true
  ),
  (
    'warm-rose',
    'Warm Rose',
    '{
      "palette": { "bg": "#2B1325", "accent": "#FF8FAB", "text": "#FFF8F3" },
      "scene": ["welcome", "giftbox", "gallery", "letter", "celebration", "final"],
      "giftbox": { "style": "elegant", "ribbon": "#FF8FAB", "openAnimation": "lid-pop" },
      "celebration": { "type": "confetti", "durationMs": 4000 },
      "fonts": { "heading": "Poppins", "body": "Inter" }
    }'::jsonb,
    2,
    true
  )
on conflict (slug) do update
set name = excluded.name,
    config = excluded.config,
    sort_order = excluded.sort_order,
    is_active = excluded.is_active;

commit;
