-- Wishly Phase 1 migration: public.profiles, timestamps, signup trigger, RLS, least-privilege grants
--
-- STATUS: FOR REVIEW ONLY — NOT EXECUTED AND NOT TESTED YET.
--
-- PREREQUISITES BEFORE APPLYING ON wishly-dev:
-- 1. Run this read-only check first in SQL Editor (do NOT assume 0 or 1 row):
--      select table_schema, table_name
--      from information_schema.tables
--      where table_schema = 'public' and table_name = 'profiles';
--    - If 1 row is returned, inspect the existing table before running this file.
--    - If 0 rows are returned and this migration is approved, apply it.
-- 2. Any auth.users rows created BEFORE this migration will NOT receive a profile
--    automatically from the AFTER INSERT trigger. Either delete test users and
--    sign in again (recommended to verify the trigger) or approve a separate
--    one-time backfill statement.
--
-- SCOPE: Matches the current Phase 1 frontend query and types exactly:
--   - apps/web/src/features/auth/profile.ts
--   - apps/web/src/lib/database.types.ts
-- Deferred to 0002_wishly_mvp.sql (NOT included here):
--   - P1-P7 objects (app_settings, usage_daily, early_supporter_at, is_internal,
--     plan, is_admin, premium_interest, analytics_events, SQL views)
--   - MVP catalogue/surprise/media/links/AI/reports tables and seed.sql

begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Wishly user'
    check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
begin
  -- Prefer Google OIDC name metadata; never fall back to an email prefix
  -- to avoid exposing email identifiers if display_name is shown later.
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

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

alter table public.profiles enable row level security;

create policy profiles_select_own
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Explicitly lock down table and column privileges (least privilege).
-- No INSERT or DELETE policies/grants: inserts occur solely in handle_new_user()
-- and deletions cascade from auth.users.
revoke all on table public.profiles from public, anon, authenticated;
grant select (id, display_name, created_at, updated_at) on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

commit;

-- Refresh PostgREST schema cache after commit so GET /rest/v1/profiles resolves immediately.
notify pgrst, 'reload schema';
