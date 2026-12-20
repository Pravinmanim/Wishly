-- Wishly Phase 1 DB verification checks for 0001_phase1_profiles.sql
--
-- STATUS: FOR REVIEW ONLY — NOT EXECUTED AND NOT TESTED YET.
--
-- Run manually in Supabase Dashboard -> SQL Editor on wishly-dev ONLY AFTER
-- 0001_phase1_profiles.sql has been reviewed, approved, and applied.
-- Everything executes inside a single transaction ending in ROLLBACK so no
-- synthetic test users or profile rows persist.

begin;

-- 1. Metadata checks: table, exact columns, RLS enabled, triggers present
do $$
declare
  v_col_count int;
  v_rls boolean;
  v_trig_count int;
begin
  select count(*) into v_col_count
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'profiles'
    and column_name in ('id', 'display_name', 'created_at', 'updated_at');

  if v_col_count <> 4 then
    raise exception 'FAIL: expected 4 columns on public.profiles, found %', v_col_count;
  end if;

  select count(*) into v_col_count
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'profiles';

  if v_col_count <> 4 then
    raise exception 'FAIL: unexpected extra columns on public.profiles (total %)', v_col_count;
  end if;

  select c.relrowsecurity into v_rls
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'profiles';

  if v_rls is not true then
    raise exception 'FAIL: RLS is not enabled on public.profiles';
  end if;

  select count(*) into v_trig_count
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  where not t.tgisinternal
    and (
      (n.nspname = 'public' and c.relname = 'profiles' and t.tgname = 'set_profiles_updated_at')
      or (n.nspname = 'auth' and c.relname = 'users' and t.tgname = 'on_auth_user_created')
    );

  if v_trig_count <> 2 then
    raise exception 'FAIL: expected 2 triggers, found %', v_trig_count;
  end if;

  raise notice 'PASS: metadata (columns, RLS, triggers)';
end $$;

-- 2. Signup trigger creates exactly 1 row per user with safe fallback (no email prefix)
do $$
declare
  v_user_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_user_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  v_user_c constant uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  v_name text;
  v_cnt int;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'alice@example.invalid', '{}'::jsonb, '{"full_name":"Alice Test"}'::jsonb, now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'secretprefix@example.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_user_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'spaces@example.invalid', '{}'::jsonb, '{"full_name":"    "}'::jsonb, now(), now());

  select count(*) into v_cnt from public.profiles where id in (v_user_a, v_user_b, v_user_c);
  if v_cnt <> 3 then
    raise exception 'FAIL: expected 3 profile rows from trigger, found %', v_cnt;
  end if;

  select display_name into v_name from public.profiles where id = v_user_a;
  if v_name <> 'Alice Test' then
    raise exception 'FAIL: expected Alice Test for user A, got %', v_name;
  end if;

  select display_name into v_name from public.profiles where id = v_user_b;
  if v_name <> 'Wishly user' then
    raise exception 'FAIL: expected Wishly user fallback for user B, got %', v_name;
  end if;

  select display_name into v_name from public.profiles where id = v_user_c;
  if v_name <> 'Wishly user' then
    raise exception 'FAIL: expected Wishly user fallback for whitespace name, got %', v_name;
  end if;

  raise notice 'PASS: signup trigger creates rows with safe display_name fallback';
end $$;

-- 3. anon role: zero table access and zero direct trigger-function EXECUTE
set local role anon;
do $$
begin
  begin
    perform 1 from public.profiles;
    raise exception 'FAIL: anon SELECT unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon SELECT denied (42501)';
  end;

  begin
    insert into public.profiles (id, display_name)
    values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Anon');
    raise exception 'FAIL: anon INSERT unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon INSERT denied (42501)';
  end;

  begin
    update public.profiles set display_name = 'Anon';
    raise exception 'FAIL: anon UPDATE unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon UPDATE denied (42501)';
  end;

  begin
    delete from public.profiles;
    raise exception 'FAIL: anon DELETE unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon DELETE denied (42501)';
  end;

  begin
    perform public.handle_new_user();
    raise exception 'FAIL: anon EXECUTE handle_new_user unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon EXECUTE handle_new_user denied (42501)';
  end;

  begin
    perform public.set_updated_at();
    raise exception 'FAIL: anon EXECUTE set_updated_at unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: anon EXECUTE set_updated_at denied (42501)';
  end;
end $$;
reset role;

-- 4. authenticated role as User B: cross-account isolation (cannot read or update User A)
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  v_user_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_user_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  v_cnt int;
  v_rows int;
begin
  select count(*) into v_cnt from public.profiles where id = v_user_a;
  if v_cnt <> 0 then
    raise exception 'FAIL: User B could see User A profile (% rows)', v_cnt;
  end if;

  select count(*) into v_cnt from public.profiles where id = v_user_b;
  if v_cnt <> 1 then
    raise exception 'FAIL: User B could not see own profile (% rows)', v_cnt;
  end if;

  update public.profiles set display_name = 'Hacked' where id = v_user_a;
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'FAIL: User B updated User A profile (% rows)', v_rows;
  end if;

  raise notice 'PASS: cross-account SELECT and UPDATE blocked by RLS';
end $$;
reset role;

-- 5. authenticated role as User A: INSERT/DELETE/column UPDATE denied; display_name UPDATE allowed
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  v_user_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_old_updated_at timestamptz;
  v_new_updated_at timestamptz;
  v_new_name text;
begin
  begin
    insert into public.profiles (id, display_name)
    values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Direct Insert');
    raise exception 'FAIL: authenticated INSERT unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: authenticated INSERT denied (42501)';
  end;

  begin
    delete from public.profiles where id = v_user_a;
    raise exception 'FAIL: authenticated DELETE unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: authenticated DELETE denied (42501)';
  end;

  begin
    update public.profiles set id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' where id = v_user_a;
    raise exception 'FAIL: authenticated UPDATE(id) unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: authenticated UPDATE(id) denied (42501)';
  end;

  begin
    update public.profiles set created_at = '2000-01-01T00:00:00Z' where id = v_user_a;
    raise exception 'FAIL: authenticated UPDATE(created_at) unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: authenticated UPDATE(created_at) denied (42501)';
  end;

  begin
    update public.profiles set updated_at = '2000-01-01T00:00:00Z' where id = v_user_a;
    raise exception 'FAIL: authenticated UPDATE(updated_at) unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: authenticated UPDATE(updated_at) denied (42501)';
  end;

  begin
    perform public.handle_new_user();
    raise exception 'FAIL: authenticated EXECUTE handle_new_user unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: authenticated EXECUTE handle_new_user denied (42501)';
  end;

  begin
    perform public.set_updated_at();
    raise exception 'FAIL: authenticated EXECUTE set_updated_at unexpectedly succeeded';
  exception when insufficient_privilege then
    raise notice 'PASS: authenticated EXECUTE set_updated_at denied (42501)';
  end;

  begin
    update public.profiles set display_name = '   ' where id = v_user_a;
    raise exception 'FAIL: blank display_name unexpectedly passed CHECK';
  exception when check_violation then
    raise notice 'PASS: blank display_name rejected (23514)';
  end;

  select updated_at into v_old_updated_at from public.profiles where id = v_user_a;
  update public.profiles set display_name = 'Alice Updated' where id = v_user_a;
  select display_name, updated_at into v_new_name, v_new_updated_at
  from public.profiles where id = v_user_a;

  if v_new_name <> 'Alice Updated' then
    raise exception 'FAIL: own display_name update did not persist';
  end if;
  if v_new_updated_at < v_old_updated_at then
    raise exception 'FAIL: updated_at regressed after update';
  end if;

  raise notice 'PASS: own display_name UPDATE succeeded and updated_at trigger ran';
end $$;
reset role;

-- 6. Cascade delete from auth.users removes profile row
do $$
declare
  v_user_c constant uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  v_cnt int;
begin
  delete from auth.users where id = v_user_c;
  select count(*) into v_cnt from public.profiles where id = v_user_c;
  if v_cnt <> 0 then
    raise exception 'FAIL: profile row remained after deleting auth.users row';
  end if;

  raise notice 'PASS: ON DELETE CASCADE removes profile row';
end $$;

rollback;
