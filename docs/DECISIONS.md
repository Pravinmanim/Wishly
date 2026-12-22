# Wishly Architecture & Security Decisions

1. **React SPA + Vite + Supabase + Edge Functions**
   - Smallest moving parts for an animation-rich reveal player while keeping secrets, AI calls, token hashing, and signed URL generation in Deno Edge Functions.
2. **Publishable Key Only in Browser (`VITE_SUPABASE_PUBLISHABLE_KEY`)**
   - Browser never receives `service_role`, `sb_secret_`, or `AI_API_KEY`. All sensitive tables (`usage_daily`, `app_settings`, `reports`, `analytics_events`) have RLS enabled with zero client policies.
3. **Opaque 256-bit Share Tokens + SHA-256 Storage**
   - `publish-surprise` generates 32 random bytes (base64url) and stores only its SHA-256 hash in `public.surprise_links`. A database leak does not expose active share links.
4. **Non-Decrementing Daily Quotas (`usage_daily`)**
   - Deleting drafts does not reset the 10 surprises/day counter, preventing delete-and-recreate quota bypasses.
5. **Client-Side WebP Compression + Private Storage + Short-Lived Signed URLs**
   - Photos are resized to max 1280 px WebP in the browser, uploaded to `{user_id}/{surprise_id}/{uuid}.webp` with `upsert: false`, and served to recipients via 30-minute signed URLs.
6. **"Free During Launch" Policy & Early Supporter Flag**
   - Public copy never promises "free forever" or "unlimited". Early Supporter status is stamped atomically at signup (`early_supporter_at`) for the first 500 users while keeping launch limits uniform.
7. **Privacy-Conscious Viral Sharing**
   - `WishlyMomentModal`, `SenderStoryModal`, `MysteryCardModal`, and `CountdownCardModal` render 1080×1920 PNG cards locally on Canvas 2D without exposing private storage URLs, tokens, or unapproved personal data.
