# Wishly Weekly Operations & Monitoring Log

Run this 20-minute check once a week after launch.

## Free-Tier Limits Reference (Verify against provider dashboards)
| Provider | Resource | Current Limit / Alert Threshold | Notes |
|---|---|---|---|
| Supabase | Database size & egress | Check Dashboard → Billing / Usage | 30-day link expiry + 60-day inactive draft cleanup control growth |
| Supabase | Storage (`surprise-media`) | Check Dashboard → Storage | Photos compressed to WebP <= 2 MB; max 5 per surprise |
| Supabase | Edge Function invocations | Check Dashboard → Edge Functions | Rate-limited per IP / `anon_id` |
| AI Provider | Daily spend / token quota | Set provider hard cap + `app_settings.global_ai_daily_cap` | Global circuit breaker returns `AI_PAUSED` (503) when reached |
| Vercel | Bandwidth & Hobby terms | Verify non-commercial rules before any monetization | Check Dashboard → Usage |

## Weekly SQL Decision Queries (Run in Supabase SQL Editor)
```sql
-- 1. External conversion funnel (excludes is_internal = true)
select * from public.v_external_funnel;

-- 2. Relationship, occasion, and template usage
select * from public.v_catalogue_usage order by surprises desc;

-- 3. Monetisation checkpoint summary
select * from public.v_monetisation_checkpoint;

-- 4. Weekly usage & AI token costs
select * from public.v_weekly_usage;

-- 5. Open abuse reports (review within 24h)
select id, surprise_id, reason, details, created_at
from public.reports
where status = 'open'
order by created_at asc;
```

## Monetisation Checkpoint Triggers (Section 18)
Review paid options only when **at least 20 external users** have published surprises and you have reviewed:
1. Creator-to-publisher conversion (`>= 30%` healthy target)
2. Recipient reveal completion (`>= 60%` healthy target) and `"Create yours"` CTR (`>= 5%` healthy target)
3. Top requested feature in `public.premium_interest` (`more_photos`, `longer_link`, `remove_footer`, `premium_themes`)
4. Weekly AI + Storage cost trend (`v_weekly_usage`)
