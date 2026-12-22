# Wishly Launch & Deployment Checklist

Use this checklist before deploying Wishly to production.

## 1. Database & RLS (`wishly-dev` / Production)
- [ ] Apply `supabase/migrations/0001_phase1_profiles.sql` and `supabase/migrations/0002_wishly_mvp.sql` in order.
- [ ] Run `supabase/tests/0001_phase1_profiles_rls_check.sql` and `supabase/tests/0002_wishly_mvp_security_check.sql` (confirm all PASS notices and zero leftover test rows).
- [ ] Verify `surprise-media` bucket is private (`public = false`) with 2 MB file size limit and image/audio MIME restrictions.
- [ ] Flag internal/test accounts (`UPDATE public.profiles SET is_internal = true WHERE id = ...`) so decision views exclude test traffic.

## 2. Supabase Edge Functions & Secrets
Deploy all 6 Edge Functions from `supabase/functions/`:
- [ ] `publish-surprise` (`verify_jwt = true`)
- [ ] `generate-wish` (`verify_jwt = true`)
- [ ] `public-surprise` (`verify_jwt = false`)
- [ ] `track-event` (`verify_jwt = false`)
- [ ] `report-surprise` (`verify_jwt = false`)
- [ ] `expire-sweep` (`verify_jwt = false`, protected by `EXPIRE_SWEEP_SECRET`)

Configure Supabase Edge Function secrets (NEVER expose in frontend or Git):
- [ ] `SUPABASE_SERVICE_ROLE_KEY`
- [ ] `AI_API_KEY` (and `AI_MODEL` / `AI_API_BASE_URL` if non-default)
- [ ] `ALLOWED_ORIGIN` (exact production web origin, e.g. `https://wishly.vercel.app`)
- [ ] `EXPIRE_SWEEP_SECRET` (random 32+ byte secret for hourly cron)

Schedule `expire-sweep`:
- [ ] Configure hourly cron calling `expire-sweep` with `x-cron-secret: <EXPIRE_SWEEP_SECRET>`.

## 3. Frontend & Vercel Configuration
- [ ] Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...` only) in Vercel Environment Variables.
- [ ] Add production domain and callback URL (`/auth/callback`) to Google Cloud OAuth and Supabase Auth Redirect URLs.
- [ ] Verify `apps/web/vercel.json` security headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`).
- [ ] Verify `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test:run`, `npm run test:e2e`, and `npm run build` pass with 0 errors.

## 4. Launch Smoke Tests (Real Devices)
- [ ] Test Google login -> create surprise -> upload photo -> AI wish -> publish -> open `/s/:token` in incognito.
- [ ] Test WhatsApp & Instagram Story card export on Android Chrome and iOS Safari.
- [ ] Test `"Report this surprise"` flow and verify row appears in `public.reports`.
- [ ] Test `unpublish` and confirm old `/s/:token` immediately returns `"Surprise unavailable"`.
