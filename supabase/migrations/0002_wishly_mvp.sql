-- Wishly MVP migration (0002): catalogue, surprises, media, links, AI logs,
-- reports, analytics, premium interest, P1-P7 controls, views, private storage.
--
-- STATUS: FOR REVIEW ONLY — NOT EXECUTED AND NOT TESTED YET.
--
-- PREREQUISITE: Requires 0001_phase1_profiles.sql to be applied first.
-- P2 PREREQUISITE: Update /terms (apps/web/src/app/LegalPage.tsx) with the
--   60-day draft retention clause BEFORE enabling stale-draft deletion in
--   the scheduled expire-sweep Edge Function.
--
-- DESIGN NOTES:
-- - P1 uses a monotonic counter (app_settings.early_supporter_granted_count) so
--   account deletions never reopen an Early Supporter slot.
-- - All SECURITY DEFINER functions use SET search_path = '' and explicitly
--   REVOKE ALL FROM PUBLIC, anon, authenticated.
-- - All decision views use security_invoker = true and revoke client access.
-- - No auth.role() calls; all policies use explicit TO clauses and
--   (select auth.uid()).
-- - Note: existing profiles created before 0002 keep early_supporter_at = NULL
--   unless explicitly backfilled in a separately approved statement.

begin;

-- ============================================================
-- 1. Plan limits and single-row application settings (P1, P2, P3)
-- ============================================================

create table public.plan_limits (
  plan text primary key check (plan in ('free')),
  max_photos int not null check (max_photos >= 0),
  surprises_per_day int not null check (surprises_per_day >= 0),
  ai_per_day int not null check (ai_per_day >= 0),
  link_expiry_days int not null check (link_expiry_days > 0),
  show_footer boolean not null default true
);

alter table public.plan_limits enable row level security;

create policy plan_limits_select_authenticated
  on public.plan_limits
  for select
  to authenticated
  using (true);

revoke all on table public.plan_limits from public, anon, authenticated;
grant select on table public.plan_limits to authenticated;

insert into public.plan_limits (
  plan,
  max_photos,
  surprises_per_day,
  ai_per_day,
  link_expiry_days,
  show_footer
)
values ('free', 5, 10, 5, 30, true)
on conflict (plan) do nothing;

create table public.app_settings (
  id boolean primary key default true check (id),
  early_program_open boolean not null default true,
  early_program_cap int not null default 500 check (early_program_cap >= 0),
  early_supporter_granted_count int not null default 0
    check (early_supporter_granted_count >= 0),
  ai_global_daily_cap int
    check (ai_global_daily_cap is null or ai_global_daily_cap >= 0),
  ai_max_attempts_per_day int not null default 15
    check (ai_max_attempts_per_day >= 0),
  draft_retention_days int not null default 60
    check (draft_retention_days >= 7)
);

insert into public.app_settings default values
on conflict (id) do nothing;

alter table public.app_settings enable row level security; -- no policies (backend only)
revoke all on table public.app_settings from public, anon, authenticated;

-- ============================================================
-- 2. Extend public.profiles (additive; client UPDATE stays display_name only)
-- ============================================================

alter table public.profiles
  add column plan text not null default 'free' references public.plan_limits (plan),
  add column is_admin boolean not null default false,
  add column early_supporter_at timestamptz,
  add column is_internal boolean not null default false;

create index profiles_early_idx
  on public.profiles (early_supporter_at)
  where early_supporter_at is not null;

-- Keep least-privilege column grants from 0001 intact:
-- authenticated can SELECT only (id, display_name, created_at, updated_at)
-- and UPDATE only (display_name). my_usage() exposes early_supporter boolean.

-- ============================================================
-- 3. Monotonic daily surprise counter (C1 fix, P4)
-- ============================================================

create table public.usage_daily (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  surprises_created int not null default 0 check (surprises_created >= 0),
  primary key (user_id, day)
);

alter table public.usage_daily enable row level security; -- no policies (backend only)
revoke all on table public.usage_daily from public, anon, authenticated;

-- ============================================================
-- 4. Catalogue tables (public read of active rows only)
-- ============================================================

create table public.relationships (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(btrim(slug)) between 1 and 40),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.occasions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(btrim(slug)) between 1 and 40),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(btrim(slug)) between 1 and 40),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  config jsonb not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.music_tracks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(btrim(slug)) between 1 and 60),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  storage_path text not null unique check (char_length(btrim(storage_path)) between 1 and 240),
  licence_note text not null check (char_length(btrim(licence_note)) between 1 and 300),
  is_active boolean not null default true
);

alter table public.relationships enable row level security;
alter table public.occasions enable row level security;
alter table public.templates enable row level security;
alter table public.music_tracks enable row level security;

create policy relationships_select_active
  on public.relationships
  for select
  to anon, authenticated
  using (is_active = true);

create policy occasions_select_active
  on public.occasions
  for select
  to anon, authenticated
  using (is_active = true);

create policy templates_select_active
  on public.templates
  for select
  to anon, authenticated
  using (is_active = true);

create policy music_tracks_select_active
  on public.music_tracks
  for select
  to anon, authenticated
  using (is_active = true);

revoke all on table public.relationships from public, anon, authenticated;
revoke all on table public.occasions from public, anon, authenticated;
revoke all on table public.templates from public, anon, authenticated;
revoke all on table public.music_tracks from public, anon, authenticated;

grant select (id, slug, label, sort_order, is_active) on table public.relationships to anon, authenticated;
grant select (id, slug, label, sort_order, is_active) on table public.occasions to anon, authenticated;
grant select (id, slug, name, config, sort_order, is_active) on table public.templates to anon, authenticated;
grant select (id, slug, title, storage_path, is_active) on table public.music_tracks to anon, authenticated;

-- ============================================================
-- 5. Core domain tables
-- ============================================================

create table public.surprises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  relationship_id uuid not null references public.relationships (id),
  occasion_id uuid not null references public.occasions (id),
  template_id uuid not null references public.templates (id),
  music_track_id uuid references public.music_tracks (id),
  recipient_name text not null check (char_length(btrim(recipient_name)) between 1 and 80),
  sender_name text not null check (char_length(btrim(sender_name)) between 1 and 80),
  language text not null default 'en' check (language in ('ta', 'en', 'tanglish')),
  letter_text text not null default '' check (char_length(letter_text) <= 2000),
  closing_message text not null default '' check (char_length(closing_message) <= 240),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'unpublished', 'expired', 'disabled')),
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index surprises_owner_created_idx
  on public.surprises (owner_id, created_at desc, id desc);
create index surprises_relationship_idx on public.surprises (relationship_id);
create index surprises_occasion_idx on public.surprises (occasion_id);
create index surprises_template_idx on public.surprises (template_id);
create index surprises_music_track_idx on public.surprises (music_track_id);
create index surprises_expires_idx
  on public.surprises (expires_at)
  where status = 'published';
create index surprises_stale_idx
  on public.surprises (status, updated_at)
  where status in ('draft', 'unpublished');

create trigger set_surprises_updated_at
  before update on public.surprises
  for each row
  execute function public.set_updated_at();

alter table public.surprises enable row level security;

create policy surprises_select_own
  on public.surprises
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy surprises_insert_own
  on public.surprises
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and status = 'draft'
    and published_at is null
    and expires_at is null
  );

create policy surprises_update_own
  on public.surprises
  for update
  to authenticated
  using ((select auth.uid()) = owner_id and status <> 'disabled')
  with check ((select auth.uid()) = owner_id and status <> 'disabled');

create policy surprises_delete_own
  on public.surprises
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id and status in ('draft', 'unpublished'));

revoke all on table public.surprises from public, anon, authenticated;
grant select on table public.surprises to authenticated;
grant insert (
  relationship_id,
  occasion_id,
  template_id,
  music_track_id,
  recipient_name,
  sender_name,
  language,
  letter_text,
  closing_message
) on table public.surprises to authenticated;
grant update (
  relationship_id,
  occasion_id,
  template_id,
  music_track_id,
  recipient_name,
  sender_name,
  language,
  letter_text,
  closing_message
) on table public.surprises to authenticated;
grant delete on table public.surprises to authenticated;

create table public.surprise_media (
  id uuid primary key default gen_random_uuid(),
  surprise_id uuid not null references public.surprises (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  storage_path text not null unique check (char_length(btrim(storage_path)) between 1 and 300),
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg')),
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 2097152),
  alt_text text not null default '' check (char_length(alt_text) <= 200),
  caption text not null default '' check (char_length(caption) <= 160),
  sort_order int not null default 0 check (sort_order between 0 and 4),
  created_at timestamptz not null default now()
);

create index surprise_media_surprise_idx
  on public.surprise_media (surprise_id, sort_order, created_at);
create index surprise_media_owner_idx on public.surprise_media (owner_id);

alter table public.surprise_media enable row level security;

create policy surprise_media_select_own
  on public.surprise_media
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy surprise_media_insert_own
  on public.surprise_media
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.surprises s
      where s.id = surprise_media.surprise_id
        and s.owner_id = (select auth.uid())
        and s.status <> 'disabled'
    )
  );

create policy surprise_media_update_own
  on public.surprise_media
  for update
  to authenticated
  using (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.surprises s
      where s.id = surprise_media.surprise_id
        and s.owner_id = (select auth.uid())
        and s.status <> 'disabled'
    )
  )
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.surprises s
      where s.id = surprise_media.surprise_id
        and s.owner_id = (select auth.uid())
        and s.status <> 'disabled'
    )
  );

create policy surprise_media_delete_own
  on public.surprise_media
  for delete
  to authenticated
  using (
    (select auth.uid()) = owner_id
    and exists (
      select 1
      from public.surprises s
      where s.id = surprise_media.surprise_id
        and s.owner_id = (select auth.uid())
        and s.status <> 'disabled'
    )
  );

revoke all on table public.surprise_media from public, anon, authenticated;
grant select on table public.surprise_media to authenticated;
grant insert (
  surprise_id,
  storage_path,
  mime_type,
  size_bytes,
  alt_text,
  caption,
  sort_order
) on table public.surprise_media to authenticated;
grant update (alt_text, caption, sort_order) on table public.surprise_media to authenticated;
grant delete on table public.surprise_media to authenticated;

create table public.surprise_links (
  id uuid primary key default gen_random_uuid(),
  surprise_id uuid not null references public.surprises (id) on delete cascade,
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index surprise_links_surprise_idx on public.surprise_links (surprise_id);
create unique index surprise_links_one_active_idx
  on public.surprise_links (surprise_id)
  where revoked_at is null;

alter table public.surprise_links enable row level security; -- no policies (backend only)
revoke all on table public.surprise_links from public, anon, authenticated;

create table public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  surprise_id uuid references public.surprises (id) on delete set null,
  language text not null check (language in ('ta', 'en', 'tanglish')),
  style text not null check (char_length(btrim(style)) between 1 and 40),
  status text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  input_tokens int check (input_tokens is null or input_tokens >= 0),
  output_tokens int check (output_tokens is null or output_tokens >= 0),
  model text check (model is null or char_length(model) <= 80),
  created_at timestamptz not null default now()
);

create index ai_generations_time_idx on public.ai_generations (created_at);
create index ai_generations_user_time_idx on public.ai_generations (user_id, created_at);
create index ai_generations_surprise_idx on public.ai_generations (surprise_id);

alter table public.ai_generations enable row level security; -- no policies (backend only)
revoke all on table public.ai_generations from public, anon, authenticated;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  surprise_id uuid not null references public.surprises (id) on delete cascade,
  reason text not null check (reason in ('harassment', 'inappropriate', 'spam', 'privacy', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed', 'actioned')),
  created_at timestamptz not null default now()
);

create index reports_surprise_idx on public.reports (surprise_id);
create index reports_status_created_idx on public.reports (status, created_at);

alter table public.reports enable row level security; -- no policies (backend only)
revoke all on table public.reports from public, anon, authenticated;

create table public.analytics_events (
  id bigint generated always as identity primary key,
  event_name text not null check (event_name in (
    'landing_viewed',
    'signup',
    'early_supporter_granted',
    'surprise_created',
    'surprise_published',
    'surprise_unpublished',
    'ai_generation_requested',
    'ai_generation_failed',
    'link_opened',
    'gift_opened',
    'reveal_completed',
    'create_yours_clicked',
    'report_submitted',
    'premium_interest_clicked'
  )),
  user_id uuid references public.profiles (id) on delete set null,
  anon_id uuid,
  surprise_id uuid references public.surprises (id) on delete set null,
  properties jsonb not null default '{}'::jsonb
    check (octet_length(properties::text) <= 2048),
  created_at timestamptz not null default now()
);

create index analytics_events_name_time_idx on public.analytics_events (event_name, created_at);
create index analytics_events_user_idx on public.analytics_events (user_id);
create index analytics_events_surprise_idx on public.analytics_events (surprise_id);

alter table public.analytics_events enable row level security; -- no policies (backend only)
revoke all on table public.analytics_events from public, anon, authenticated;

create table public.premium_interest (
  user_id uuid not null references public.profiles (id) on delete cascade,
  feature_key text not null check (feature_key in (
    'premium_themes',
    'remove_footer',
    'more_photos',
    'longer_link'
  )),
  source text not null default '' check (char_length(source) <= 60),
  created_at timestamptz not null default now(),
  primary key (user_id, feature_key)
);

alter table public.premium_interest enable row level security;

create policy premium_interest_select_own
  on public.premium_interest
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.premium_interest from public, anon, authenticated;
grant select (user_id, feature_key, source, created_at) on table public.premium_interest to authenticated;

-- ============================================================
-- 6. Internal helpers (revoked from PUBLIC, anon, authenticated)
-- ============================================================

create function public.ist_day_start()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$
  select (pg_catalog.date_trunc('day', pg_catalog.now() at time zone 'Asia/Kolkata')
    at time zone 'Asia/Kolkata');
$$;

revoke all on function public.ist_day_start() from public, anon, authenticated;

create function public.limits_for(p_user_id uuid)
returns public.plan_limits
language sql
stable
security definer
set search_path = ''
as $$
  select l.*
  from public.profiles p
  join public.plan_limits l on l.plan = p.plan
  where p.id = p_user_id;
$$;

revoke all on function public.limits_for(uuid) from public, anon, authenticated;

-- ============================================================
-- 7. Hardened triggers (P1 monotonic cap, C1/P4, media, P3 AI cap)
-- ============================================================

-- Replaces 0001 handle_new_user() to add P1 monotonic Early Supporter counter
-- and signup / early_supporter_granted analytics events.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
  v_early boolean := false;
begin
  v_display_name := coalesce(
    nullif(
      pg_catalog.btrim(
        pg_catalog.left(
          coalesce(
            nullif(pg_catalog.btrim(new.raw_user_meta_data->>'full_name'), ''),
            nullif(pg_catalog.btrim(new.raw_user_meta_data->>'name'), '')
          ),
          80
        )
      ),
      ''
    ),
    'Wishly user'
  );

  insert into public.profiles (id, display_name)
  values (new.id, v_display_name)
  on conflict (id) do nothing;

  if not found then
    return new;
  end if;

  -- Monotonic cap counter guarded by row-level UPDATE lock on single-row app_settings.
  -- Account deletions never decrement early_supporter_granted_count.
  update public.app_settings
  set early_supporter_granted_count = early_supporter_granted_count + 1
  where id = true
    and early_program_open = true
    and early_supporter_granted_count < early_program_cap;

  v_early := found;

  if v_early then
    update public.profiles
    set early_supporter_at = pg_catalog.now()
    where id = new.id;
  end if;

  insert into public.analytics_events (event_name, user_id)
  values ('signup', new.id);

  if v_early then
    insert into public.analytics_events (event_name, user_id)
    values ('early_supporter_granted', new.id);
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create function public.enforce_surprise_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_lim int;
  v_used int;
begin
  -- Run ownership check BEFORE touching usage_daily so User B cannot probe
  -- or contend on User A's quota (BEFORE INSERT runs before RLS WITH CHECK).
  if v_caller is not null and new.owner_id is distinct from v_caller then
    raise exception 'OWNERSHIP_MISMATCH';
  end if;

  select surprises_per_day into v_lim
  from public.limits_for(new.owner_id);

  if v_lim is null then
    raise exception 'LIMIT_SURPRISES_PER_DAY';
  end if;

  insert into public.usage_daily (user_id, day, surprises_created)
  values (new.owner_id, (pg_catalog.now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (user_id, day)
  do update set surprises_created = public.usage_daily.surprises_created + 1
  returning surprises_created into v_used;

  if v_used > v_lim then
    raise exception 'LIMIT_SURPRISES_PER_DAY';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_surprise_limit() from public, anon, authenticated;

create trigger surprises_enforce_limit
  before insert on public.surprises
  for each row
  execute function public.enforce_surprise_limit();

create function public.log_surprise_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.analytics_events (event_name, user_id, surprise_id)
  values ('surprise_created', new.owner_id, new.id);
  return new;
end;
$$;

revoke all on function public.log_surprise_created() from public, anon, authenticated;

create trigger surprises_log_created
  after insert on public.surprises
  for each row
  execute function public.log_surprise_created();

create function public.enforce_photo_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_surprise_owner uuid;
  v_lim int;
  v_count int;
  v_expected_prefix text;
  v_parts text[];
begin
  if v_caller is not null and new.owner_id is distinct from v_caller then
    raise exception 'MEDIA_OWNER_MISMATCH';
  end if;

  select owner_id into v_surprise_owner
  from public.surprises
  where id = new.surprise_id;

  if v_surprise_owner is null or v_surprise_owner <> new.owner_id then
    raise exception 'MEDIA_OWNER_MISMATCH';
  end if;

  v_expected_prefix := new.owner_id::text || '/' || new.surprise_id::text || '/';
  v_parts := pg_catalog.string_to_array(new.storage_path, '/');

  if pg_catalog.strpos(new.storage_path, v_expected_prefix) <> 1
     or pg_catalog.strpos(new.storage_path, '..') > 0
     or pg_catalog.strpos(new.storage_path, '\') > 0
     or pg_catalog.strpos(pg_catalog.lower(new.storage_path), '%2e%2e') > 0
     or pg_catalog.array_length(v_parts, 1) <> 3
     or pg_catalog.btrim(v_parts[3]) = '' then
    raise exception 'MEDIA_OWNER_MISMATCH';
  end if;

  -- Serialize concurrent inserts for the same surprise (namespace 1002).
  perform pg_catalog.pg_advisory_xact_lock(1002, pg_catalog.hashtext(new.surprise_id::text));

  select max_photos into v_lim
  from public.limits_for(new.owner_id);

  select count(*) into v_count
  from public.surprise_media
  where surprise_id = new.surprise_id;

  if v_lim is null or v_count >= v_lim then
    raise exception 'LIMIT_PHOTOS_PER_SURPRISE';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_photo_limit() from public, anon, authenticated;

create trigger surprise_media_enforce_limit
  before insert on public.surprise_media
  for each row
  execute function public.enforce_photo_limit();

create function public.enforce_ai_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day_start timestamptz := public.ist_day_start();
  v_user_lim int;
  v_user_used int;
  v_user_attempts int;
  v_global_cap int;
  v_max_attempts int;
  v_global_used int;
begin
  -- Consistent lock order prevents deadlocks:
  -- 1) global AI cap lock (namespace 1003), 2) per-user lock (namespace 1004).
  perform pg_catalog.pg_advisory_xact_lock(1003, 1);
  perform pg_catalog.pg_advisory_xact_lock(1004, pg_catalog.hashtext(new.user_id::text));

  select ai_per_day into v_user_lim
  from public.limits_for(new.user_id);

  select ai_global_daily_cap, ai_max_attempts_per_day
  into v_global_cap, v_max_attempts
  from public.app_settings
  where id = true;

  if v_user_lim is null then
    raise exception 'LIMIT_AI_PER_DAY';
  end if;

  select
    count(*) filter (
      where status = 'success'
         or (status = 'pending' and created_at > pg_catalog.now() - interval '2 minutes')
    ),
    count(*)
  into v_user_used, v_user_attempts
  from public.ai_generations
  where user_id = new.user_id
    and created_at >= v_day_start;

  if v_user_used >= v_user_lim or (v_max_attempts is not null and v_user_attempts >= v_max_attempts) then
    raise exception 'LIMIT_AI_PER_DAY';
  end if;

  if v_global_cap is not null then
    select count(*) into v_global_used
    from public.ai_generations
    where created_at >= v_day_start
      and (
        status = 'success'
        or (status = 'pending' and created_at > pg_catalog.now() - interval '2 minutes')
      );

    if v_global_used >= v_global_cap then
      raise exception 'AI_PAUSED';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_ai_limit() from public, anon, authenticated;

create trigger ai_generations_enforce_limit
  before insert on public.ai_generations
  for each row
  execute function public.enforce_ai_limit();

-- ============================================================
-- 8. Controlled RPCs
-- ============================================================

-- P4: Read-only quota/status RPC for authenticated creators
create function public.my_usage()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select jsonb_build_object(
    'early_supporter', p.early_supporter_at is not null,
    'max_photos', l.max_photos,
    'surprises_per_day', l.surprises_per_day,
    'ai_per_day', l.ai_per_day,
    'link_expiry_days', l.link_expiry_days,
    'show_footer', l.show_footer,
    'surprises_left_today', greatest(l.surprises_per_day - coalesce(u.surprises_created, 0), 0),
    'ai_left_today', greatest(
      l.ai_per_day - (
        select count(*)
        from public.ai_generations g
        where g.user_id = p.id
          and g.created_at >= public.ist_day_start()
          and (
            g.status = 'success'
            or (g.status = 'pending' and g.created_at > pg_catalog.now() - interval '2 minutes')
          )
      ),
      0
    ),
    'interested_features', coalesce(
      (
        select jsonb_agg(pi.feature_key order by pi.feature_key)
        from public.premium_interest pi
        where pi.user_id = p.id
      ),
      '[]'::jsonb
    )
  )
  into v_result
  from public.profiles p
  join public.plan_limits l on l.plan = p.plan
  left join public.usage_daily u
    on u.user_id = p.id
   and u.day = (pg_catalog.now() at time zone 'Asia/Kolkata')::date
  where p.id = v_uid;

  if v_result is null then
    raise exception 'NOT_FOUND';
  end if;

  return v_result;
end;
$$;

revoke all on function public.my_usage() from public, anon, authenticated;
grant execute on function public.my_usage() to authenticated;

-- P6: Idempotent premium-interest vote (logs event only when a new vote is inserted)
create function public.record_premium_interest(p_feature_key text, p_source text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_source text := pg_catalog.left(coalesce(pg_catalog.btrim(p_source), ''), 60);
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if p_feature_key is null
     or p_feature_key not in ('premium_themes', 'remove_footer', 'more_photos', 'longer_link') then
    raise exception 'INVALID_FEATURE_KEY';
  end if;

  insert into public.premium_interest (user_id, feature_key, source)
  values (v_uid, p_feature_key, v_source)
  on conflict (user_id, feature_key) do nothing;

  if found then
    insert into public.analytics_events (event_name, user_id, properties)
    values (
      'premium_interest_clicked',
      v_uid,
      jsonb_build_object('feature', p_feature_key, 'source', v_source)
    );
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.record_premium_interest(text, text) from public, anon, authenticated;
grant execute on function public.record_premium_interest(text, text) to authenticated;

-- Publish surprise (service_role only — called by publish-surprise Edge Function)
create function public.publish_surprise(
  p_owner_id uuid,
  p_surprise_id uuid,
  p_token_hash bytea
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_expiry_days int;
  v_expires_at timestamptz;
begin
  if p_token_hash is null or pg_catalog.octet_length(p_token_hash) <> 32 then
    raise exception 'INVALID_TOKEN_HASH';
  end if;

  select s.status into v_status
  from public.surprises s
  where s.id = p_surprise_id
    and s.owner_id = p_owner_id
  for update;

  if v_status is null then
    raise exception 'NOT_FOUND';
  end if;

  if v_status = 'disabled' then
    raise exception 'SURPRISE_DISABLED';
  end if;

  select link_expiry_days into v_expiry_days
  from public.limits_for(p_owner_id);

  if v_expiry_days is null then
    raise exception 'NOT_FOUND';
  end if;

  update public.surprise_links
  set revoked_at = pg_catalog.now()
  where surprise_id = p_surprise_id
    and revoked_at is null;

  insert into public.surprise_links (surprise_id, token_hash)
  values (p_surprise_id, p_token_hash);

  v_expires_at := pg_catalog.now() + pg_catalog.make_interval(days => v_expiry_days);

  update public.surprises
  set status = 'published',
      published_at = pg_catalog.now(),
      expires_at = v_expires_at
  where id = p_surprise_id;

  insert into public.analytics_events (event_name, user_id, surprise_id)
  values ('surprise_published', p_owner_id, p_surprise_id);

  return jsonb_build_object(
    'surprise_id', p_surprise_id,
    'expires_at', v_expires_at
  );
end;
$$;

revoke all on function public.publish_surprise(uuid, uuid, bytea) from public, anon, authenticated;
grant execute on function public.publish_surprise(uuid, uuid, bytea) to service_role;

-- Unpublish surprise (authenticated owner only)
create function public.unpublish_surprise(p_surprise_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select status into v_status
  from public.surprises
  where id = p_surprise_id
    and owner_id = v_uid
  for update;

  if v_status is null then
    raise exception 'NOT_FOUND';
  end if;

  update public.surprise_links
  set revoked_at = pg_catalog.now()
  where surprise_id = p_surprise_id
    and revoked_at is null;

  update public.surprises
  set status = case when status = 'disabled' then 'disabled' else 'unpublished' end
  where id = p_surprise_id;

  if v_status = 'published' then
    insert into public.analytics_events (event_name, user_id, surprise_id)
    values ('surprise_unpublished', v_uid, p_surprise_id);
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.unpublish_surprise(uuid) from public, anon, authenticated;
grant execute on function public.unpublish_surprise(uuid) to authenticated;

-- Public surprise lookup (service_role only — returns safe fields only, logs link_opened with anon_id)
create function public.get_public_surprise(
  p_token_hash bytea,
  p_anon_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payload jsonb;
  v_surprise_id uuid;
begin
  if p_token_hash is null or pg_catalog.octet_length(p_token_hash) <> 32 then
    return null;
  end if;

  select
    s.id,
    jsonb_build_object(
      'surprise_ref', s.id,
      'occasion', o.slug,
      'recipient_name', s.recipient_name,
      'sender_name', s.sender_name,
      'language', s.language,
      'letter_text', s.letter_text,
      'closing_message', s.closing_message,
      'template_config', t.config,
      'music_storage_path', mt.storage_path,
      'show_footer', pl.show_footer,
      'photos', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', sm.id,
              'storage_path', sm.storage_path,
              'alt_text', sm.alt_text,
              'caption', sm.caption,
              'sort_order', sm.sort_order
            )
            order by sm.sort_order asc, sm.created_at asc
          )
          from public.surprise_media sm
          where sm.surprise_id = s.id
        ),
        '[]'::jsonb
      )
    )
  into v_surprise_id, v_payload
  from public.surprise_links sl
  join public.surprises s on s.id = sl.surprise_id
  join public.profiles p on p.id = s.owner_id
  join public.plan_limits pl on pl.plan = p.plan
  join public.occasions o on o.id = s.occasion_id
  join public.templates t on t.id = s.template_id
  left join public.music_tracks mt on mt.id = s.music_track_id and mt.is_active = true
  where sl.token_hash = p_token_hash
    and sl.revoked_at is null
    and s.status = 'published'
    and s.expires_at > pg_catalog.now();

  if v_surprise_id is null then
    return null;
  end if;

  insert into public.analytics_events (event_name, anon_id, surprise_id)
  values ('link_opened', p_anon_id, v_surprise_id);

  return v_payload;
end;
$$;

revoke all on function public.get_public_surprise(bytea, uuid) from public, anon, authenticated;
grant execute on function public.get_public_surprise(bytea, uuid) to service_role;

-- A7: Hourly expiry sweep (service_role only)
create function public.expire_old_surprises()
returns table (surprise_id uuid, storage_paths text[])
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with expired as (
    update public.surprises s
    set status = 'expired'
    where s.status = 'published'
      and s.expires_at <= pg_catalog.now()
    returning s.id
  ),
  revoked as (
    update public.surprise_links sl
    set revoked_at = pg_catalog.now()
    from expired e
    where sl.surprise_id = e.id
      and sl.revoked_at is null
  )
  select
    e.id as surprise_id,
    coalesce(
      (
        select array_agg(sm.storage_path order by sm.sort_order asc, sm.created_at asc)
        from public.surprise_media sm
        where sm.surprise_id = e.id
      ),
      '{}'::text[]
    ) as storage_paths
  from expired e;
end;
$$;

revoke all on function public.expire_old_surprises() from public, anon, authenticated;
grant execute on function public.expire_old_surprises() to service_role;

-- P2: Stale drafts / unpublished candidate list (service_role only)
-- Backend MUST delete storage files first, then call delete_stale_surprise_if_unchanged().
create function public.stale_surprises()
returns table (surprise_id uuid, storage_paths text[])
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id as surprise_id,
    coalesce(
      (
        select array_agg(sm.storage_path order by sm.sort_order asc, sm.created_at asc)
        from public.surprise_media sm
        where sm.surprise_id = s.id
      ),
      '{}'::text[]
    ) as storage_paths
  from public.surprises s
  where s.status in ('draft', 'unpublished')
    and s.updated_at < pg_catalog.now() - pg_catalog.make_interval(
      days => (select draft_retention_days from public.app_settings where id = true)
    );
$$;

revoke all on function public.stale_surprises() from public, anon, authenticated;
grant execute on function public.stale_surprises() to service_role;

-- P2: Guarded TOCTOU-safe delete after Storage objects are confirmed removed
create function public.delete_stale_surprise_if_unchanged(p_surprise_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted int;
begin
  delete from public.surprises s
  where s.id = p_surprise_id
    and s.status in ('draft', 'unpublished')
    and s.updated_at < pg_catalog.now() - pg_catalog.make_interval(
      days => (select draft_retention_days from public.app_settings where id = true)
    );

  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end;
$$;

revoke all on function public.delete_stale_surprise_if_unchanged(uuid) from public, anon, authenticated;
grant execute on function public.delete_stale_surprise_if_unchanged(uuid) to service_role;

-- ============================================================
-- 9. Read-only decision & monitoring views (P7 — backend / SQL editor only)
-- ============================================================

create view public.v_external_funnel with (security_invoker = true) as
select
  (select count(distinct anon_id)
   from public.analytics_events
   where event_name = 'landing_viewed') as landing_visitors,
  (select count(*)
   from public.profiles
   where not is_internal) as signups,
  (select count(distinct e.user_id)
   from public.analytics_events e
   join public.profiles p on p.id = e.user_id
   where e.event_name = 'surprise_created' and not p.is_internal) as creators,
  (select count(distinct e.user_id)
   from public.analytics_events e
   join public.profiles p on p.id = e.user_id
   where e.event_name = 'surprise_published' and not p.is_internal) as publishers;

create view public.v_catalogue_usage with (security_invoker = true) as
select
  r.slug as relationship,
  o.slug as occasion,
  t.slug as template,
  count(*) as surprises,
  count(*) filter (where s.published_at is not null) as published
from public.surprises s
join public.profiles p on p.id = s.owner_id and not p.is_internal
join public.relationships r on r.id = s.relationship_id
join public.occasions o on o.id = s.occasion_id
join public.templates t on t.id = s.template_id
group by 1, 2, 3;

create view public.v_monetisation_checkpoint with (security_invoker = true) as
select
  (select count(*)
   from public.analytics_events e
   join public.profiles p on p.id = e.user_id
   where e.event_name = 'surprise_created' and not p.is_internal) as external_surprises_created,
  (select count(*)
   from public.analytics_events e
   join public.profiles p on p.id = e.user_id
   where e.event_name = 'surprise_published' and not p.is_internal) as external_published,
  (select count(distinct e.user_id)
   from public.analytics_events e
   join public.profiles p on p.id = e.user_id
   where e.event_name = 'surprise_published' and not p.is_internal) as external_publishers,
  (select count(distinct pi.user_id)
   from public.premium_interest pi
   join public.profiles p on p.id = pi.user_id
   where not p.is_internal) as external_interest_users;

create view public.v_weekly_usage with (security_invoker = true) as
select
  (select count(*) from public.surprises
   where created_at > pg_catalog.now() - interval '7 days') as surprises_7d,
  (select count(*) from public.surprise_media
   where created_at > pg_catalog.now() - interval '7 days') as photos_7d,
  (select coalesce(sum(size_bytes), 0) from public.surprise_media) as storage_bytes_total,
  (select count(*) from public.ai_generations
   where status = 'success' and created_at > pg_catalog.now() - interval '7 days') as ai_success_7d,
  (select count(*) from public.ai_generations
   where status = 'failed' and created_at > pg_catalog.now() - interval '7 days') as ai_failed_7d,
  (select coalesce(sum(input_tokens), 0) from public.ai_generations
   where created_at > pg_catalog.now() - interval '7 days') as ai_in_tokens_7d,
  (select coalesce(sum(output_tokens), 0) from public.ai_generations
   where created_at > pg_catalog.now() - interval '7 days') as ai_out_tokens_7d,
  (select count(*) from public.reports where status = 'open') as open_reports;

revoke all on public.v_external_funnel from public, anon, authenticated;
revoke all on public.v_catalogue_usage from public, anon, authenticated;
revoke all on public.v_monetisation_checkpoint from public, anon, authenticated;
revoke all on public.v_weekly_usage from public, anon, authenticated;

-- ============================================================
-- 10. Private Storage bucket & policies (surprise-media)
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'surprise-media',
  'surprise-media',
  false,
  2097152,
  array['image/webp', 'image/jpeg']
)
on conflict (id) do update
set public = false,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/webp', 'image/jpeg'];

create policy surprise_media_storage_select_own
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'surprise-media'
    and pg_catalog.strpos(name, '..') = 0
    and pg_catalog.strpos(name, '\') = 0
    and pg_catalog.strpos(pg_catalog.lower(name), '%2e%2e') = 0
    and pg_catalog.array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy surprise_media_storage_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'surprise-media'
    and pg_catalog.strpos(name, '..') = 0
    and pg_catalog.strpos(name, '\') = 0
    and pg_catalog.strpos(pg_catalog.lower(name), '%2e%2e') = 0
    and pg_catalog.array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and case
      when (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then exists (
          select 1
          from public.surprises s
          where s.id = ((storage.foldername(name))[2])::uuid
            and s.owner_id = (select auth.uid())
            and s.status <> 'disabled'
        )
      else false
    end
  );

create policy surprise_media_storage_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'surprise-media'
    and pg_catalog.strpos(name, '..') = 0
    and pg_catalog.strpos(name, '\') = 0
    and pg_catalog.strpos(pg_catalog.lower(name), '%2e%2e') = 0
    and pg_catalog.array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and case
      when (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then not exists (
          select 1
          from public.surprises s
          where s.id = ((storage.foldername(name))[2])::uuid
            and s.status = 'disabled'
        )
      else false
    end
  );

commit;

notify pgrst, 'reload schema';
