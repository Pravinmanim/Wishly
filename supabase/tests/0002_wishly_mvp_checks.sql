-- Wishly MVP database verification checks (18+ checks) for 0002_wishly_mvp.sql
--
-- STATUS: FOR REVIEW ONLY — NOT EXECUTED AND NOT TESTED YET.
--
-- Run manually ONLY AFTER 0001_phase1_profiles.sql, 0002_wishly_mvp.sql, and
-- supabase/seed.sql have been reviewed, approved, and applied on wishly-dev.
-- Entire script runs inside BEGIN; ... ROLLBACK; so no test data persists.
--
-- LIMITATION NOTE: True concurrent race tests (e.g. 2 simultaneous signups at
-- the last Early Supporter slot or 2 simultaneous global AI cap requests)
-- require two separate concurrent psql sessions and cannot be simulated inside
-- a single serial transaction.

begin;

-- Setup synthetic users and verify seed catalogue (checks 0 & setup)
do $$
declare
  v_user_a constant uuid := '10000000-0000-4000-8000-000000000001';
  v_user_b constant uuid := '10000000-0000-4000-8000-000000000002';
  v_user_int constant uuid := '10000000-0000-4000-8000-000000000003';
begin
  if (select count(*) from public.relationships where is_active) < 3 then
    raise exception 'FAIL: expected 3 active relationships from seed.sql';
  end if;
  if (select count(*) from public.occasions where is_active) < 2 then
    raise exception 'FAIL: expected 2 active occasions from seed.sql';
  end if;
  if (select count(*) from public.templates where is_active) < 2 then
    raise exception 'FAIL: expected 2 active templates from seed.sql';
  end if;

  update public.app_settings
  set early_program_open = true,
      early_program_cap = 2,
      early_supporter_granted_count = 0,
      ai_global_daily_cap = null,
      ai_max_attempts_per_day = 15,
      draft_retention_days = 60
  where id = true;

  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'test-a@example.invalid', '{}'::jsonb, '{"full_name":"Test A"}'::jsonb, now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'test-b@example.invalid', '{}'::jsonb, '{"full_name":"Test B"}'::jsonb, now(), now()),
    (v_user_int, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'test-int@example.invalid', '{}'::jsonb, '{"full_name":"Internal Test"}'::jsonb, now(), now());

  update public.profiles set is_internal = true where id = v_user_int;

  -- Check 12 (serial part): cap=2 grants first 2, blocks 3rd, and deletion never reopens slot
  if (select early_supporter_at is not null from public.profiles where id = v_user_a) is not true then
    raise exception 'FAIL (12): user A should be early supporter';
  end if;
  if (select early_supporter_at is not null from public.profiles where id = v_user_b) is not true then
    raise exception 'FAIL (12): user B should be early supporter';
  end if;
  if (select early_supporter_at is not null from public.profiles where id = v_user_int) is true then
    raise exception 'FAIL (12): user 3 exceeded early_program_cap=2';
  end if;

  delete from auth.users where id = v_user_b;
  if (select early_supporter_granted_count from public.app_settings where id = true) <> 2 then
    raise exception 'FAIL (12): monotonic counter changed after deleting user B';
  end if;

  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'test-b@example.invalid', '{}'::jsonb, '{"full_name":"Test B"}'::jsonb, now(), now());
  if (select early_supporter_at is not null from public.profiles where id = v_user_b) is true then
    raise exception 'FAIL (12): deletion reopened an early supporter slot';
  end if;

  -- Closed program stops grants
  update public.app_settings set early_program_open = false, early_program_cap = 100 where id = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('10000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'test-closed@example.invalid', '{}'::jsonb, '{"full_name":"Closed"}'::jsonb, now(), now());
  if (select early_supporter_at is not null from public.profiles where id = '10000000-0000-4000-8000-000000000004') is true then
    raise exception 'FAIL (12): closed early program still granted flag';
  end if;
end $$;

-- Checks 1, 2, 15, 16: anon & authenticated lockdown, column grants, usage_daily/app_settings/views locked
set local role anon;
do $$
begin
  begin perform 1 from public.usage_daily; raise exception 'FAIL (16): anon read usage_daily'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.app_settings; raise exception 'FAIL (16): anon read app_settings'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.surprise_links; raise exception 'FAIL (5): anon read surprise_links'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.reports; raise exception 'FAIL (8): anon read reports'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.analytics_events; raise exception 'FAIL (9): anon read analytics_events'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.v_external_funnel; raise exception 'FAIL (13): anon read v_external_funnel'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.v_catalogue_usage; raise exception 'FAIL (13): anon read v_catalogue_usage'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.v_monetisation_checkpoint; raise exception 'FAIL (13): anon read v_monetisation_checkpoint'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.v_weekly_usage; raise exception 'FAIL (13): anon read v_weekly_usage'; exception when insufficient_privilege then null; end;
  begin perform public.expire_old_surprises(); raise exception 'FAIL: anon called expire_old_surprises'; exception when insufficient_privilege then null; end;
  begin perform public.stale_surprises(); raise exception 'FAIL: anon called stale_surprises'; exception when insufficient_privilege then null; end;
  begin perform public.my_usage(); raise exception 'FAIL: anon called my_usage'; exception when insufficient_privilege then null; end;
end $$;
reset role;

-- User A creates drafts, tests photo limit (5), path spoofing, delete-recreate loop (11), premium keys (14), column grants (15)
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  v_user_a constant uuid := '10000000-0000-4000-8000-000000000001';
  v_rel uuid;
  v_occ uuid;
  v_tpl uuid;
  v_sid uuid;
  v_i int;
  v_usage jsonb;
begin
  select id into v_rel from public.relationships where slug = 'friend';
  select id into v_occ from public.occasions where slug = 'birthday';
  select id into v_tpl from public.templates where slug = 'midnight-gold';

  -- Check 15 & 16: cannot update privileged columns or read backend tables/views
  begin update public.profiles set plan = 'free' where id = v_user_a; raise exception 'FAIL (15): updated plan'; exception when insufficient_privilege then null; end;
  begin update public.profiles set is_admin = true where id = v_user_a; raise exception 'FAIL (15): updated is_admin'; exception when insufficient_privilege then null; end;
  begin update public.profiles set is_internal = true where id = v_user_a; raise exception 'FAIL (15): updated is_internal'; exception when insufficient_privilege then null; end;
  begin update public.profiles set early_supporter_at = now() where id = v_user_a; raise exception 'FAIL (15): updated early_supporter_at'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.usage_daily; raise exception 'FAIL (16): user read usage_daily'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.app_settings; raise exception 'FAIL (16): user read app_settings'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.v_external_funnel; raise exception 'FAIL: user read v_external_funnel'; exception when insufficient_privilege then null; end;
  begin perform public.expire_old_surprises(); raise exception 'FAIL: user called expire_old_surprises'; exception when insufficient_privilege then null; end;
  begin perform public.stale_surprises(); raise exception 'FAIL: user called stale_surprises'; exception when insufficient_privilege then null; end;

  -- Check 11: create + delete loop cannot exceed 10/IST day
  for v_i in 1..10 loop
    insert into public.surprises (relationship_id, occasion_id, template_id, recipient_name, sender_name)
    values (v_rel, v_occ, v_tpl, 'Priya', 'Arjun')
    returning id into v_sid;
    if v_i < 10 then
      delete from public.surprises where id = v_sid;
    end if;
  end loop;

  begin
    insert into public.surprises (relationship_id, occasion_id, template_id, recipient_name, sender_name)
    values (v_rel, v_occ, v_tpl, 'Priya 11', 'Arjun');
    raise exception 'FAIL (11): 11th surprise creation bypassed monotonic counter';
  exception when raise_exception then
    if sqlerrm <> 'LIMIT_SURPRISES_PER_DAY' then
      raise exception 'FAIL (11): unexpected error %', sqlerrm;
    end if;
  end;

  -- Cannot directly edit status/expiry
  begin update public.surprises set status = 'published' where id = v_sid; raise exception 'FAIL (2): updated status directly'; exception when insufficient_privilege then null; end;
  begin update public.surprises set expires_at = now() + interval '365 days' where id = v_sid; raise exception 'FAIL (2): updated expires_at directly'; exception when insufficient_privilege then null; end;

  -- Check 4: 5-photo limit + path spoofing rejection
  for v_i in 1..5 loop
    insert into public.surprise_media (surprise_id, storage_path, mime_type, size_bytes, sort_order)
    values (v_sid, v_user_a::text || '/' || v_sid::text || '/p' || v_i || '.webp', 'image/webp', 1024, v_i - 1);
  end loop;

  begin
    insert into public.surprise_media (surprise_id, storage_path, mime_type, size_bytes, sort_order)
    values (v_sid, v_user_a::text || '/' || v_sid::text || '/p6.webp', 'image/webp', 1024, 4);
    raise exception 'FAIL (4): 6th photo bypassed limit';
  exception when raise_exception then
    if sqlerrm <> 'LIMIT_PHOTOS_PER_SURPRISE' then
      raise exception 'FAIL (4): unexpected error %', sqlerrm;
    end if;
  end;

  begin
    insert into public.surprise_media (surprise_id, storage_path, mime_type, size_bytes, sort_order)
    values (v_sid, 'other/' || v_sid::text || '/../bad.webp', 'image/webp', 1024, 0);
    raise exception 'FAIL (4): spoofed storage_path accepted';
  exception when raise_exception then
    if sqlerrm <> 'MEDIA_OWNER_MISMATCH' then
      raise exception 'FAIL (4): unexpected error %', sqlerrm;
    end if;
  end;

  begin
    insert into public.surprise_media (surprise_id, storage_path, mime_type, size_bytes, sort_order)
    values (v_sid, v_user_a::text || '/' || v_sid::text || '/bad\file.webp', 'image/webp', 1024, 0);
    raise exception 'FAIL (4): backslash storage_path accepted';
  exception when raise_exception then
    if sqlerrm <> 'MEDIA_OWNER_MISMATCH' then
      raise exception 'FAIL (4): unexpected error %', sqlerrm;
    end if;
  end;

  begin
    insert into public.surprise_media (surprise_id, storage_path, mime_type, size_bytes, sort_order)
    values (v_sid, v_user_a::text || '/' || v_sid::text || '/%2E%2Ebad.webp', 'image/webp', 1024, 0);
    raise exception 'FAIL (4): encoded-dot storage_path accepted';
  exception when raise_exception then
    if sqlerrm <> 'MEDIA_OWNER_MISMATCH' then
      raise exception 'FAIL (4): unexpected error %', sqlerrm;
    end if;
  end;

  -- Check 14: reject 'video'/'other'; accept valid key once (deduped on repeat)
  begin
    perform public.record_premium_interest('video', 'test');
    raise exception 'FAIL (14): video accepted';
  exception when raise_exception then
    if sqlerrm <> 'INVALID_FEATURE_KEY' then
      raise exception 'FAIL (14): unexpected error %', sqlerrm;
    end if;
  end;

  begin
    perform public.record_premium_interest('other', 'test');
    raise exception 'FAIL (14): other accepted';
  exception when raise_exception then
    if sqlerrm <> 'INVALID_FEATURE_KEY' then
      raise exception 'FAIL (14): unexpected error %', sqlerrm;
    end if;
  end;
  perform public.record_premium_interest('more_photos', 'photo_step');
  perform public.record_premium_interest('more_photos', 'photo_step');

  v_usage := public.my_usage();
  if (v_usage->>'surprises_left_today')::int <> 0 then
    raise exception 'FAIL: expected surprises_left_today=0, got %', v_usage->>'surprises_left_today';
  end if;
  if jsonb_array_length(v_usage->'interested_features') <> 1 then
    raise exception 'FAIL (14): expected 1 interested_features entry, got %', v_usage->'interested_features';
  end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);

-- Check 1 (cross-account): User B cannot see or edit User A's surprise
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.surprises) <> 0 then
    raise exception 'FAIL (1): User B could see User A surprise';
  end if;
  if (select count(*) from public.surprise_media) <> 0 then
    raise exception 'FAIL (1): User B could see User A media';
  end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '', true);

-- Checks 5, 6, 9, 13, 14 (event count), 17 (global AI cap), 18 (stale cleanup)
do $$
declare
  v_user_a constant uuid := '10000000-0000-4000-8000-000000000001';
  v_user_b constant uuid := '10000000-0000-4000-8000-000000000002';
  v_user_int constant uuid := '10000000-0000-4000-8000-000000000003';
  v_rel uuid;
  v_occ uuid;
  v_tpl uuid;
  v_sid uuid;
  v_old_sid uuid;
  v_hash1 constant bytea := decode(repeat('11', 32), 'hex');
  v_hash2 constant bytea := decode(repeat('22', 32), 'hex');
  v_pub jsonb;
  v_stale_count int;
begin
  select id into v_sid from public.surprises where owner_id = v_user_a limit 1;
  select id into v_rel from public.relationships where slug = 'friend';
  select id into v_occ from public.occasions where slug = 'birthday';
  select id into v_tpl from public.templates where slug = 'midnight-gold';

  -- Check 14: duplicate vote logged only once in analytics_events
  if (select count(*) from public.analytics_events where user_id = v_user_a and event_name = 'premium_interest_clicked') <> 1 then
    raise exception 'FAIL (14): duplicate vote inflated analytics_events';
  end if;

  -- Check 5 & 6: publish revokes old token on republish; public payload omits owner_id/token_hash
  perform public.publish_surprise(v_user_a, v_sid, v_hash1);
  v_pub := public.get_public_surprise(v_hash1, '30000000-0000-4000-8000-000000000001'::uuid);
  if v_pub is null or v_pub ? 'owner_id' or v_pub ? 'token_hash' or v_pub ? 'email' then
    raise exception 'FAIL (6): unsafe or missing public payload';
  end if;
  if (v_pub->>'show_footer')::boolean is not true then
    raise exception 'FAIL: show_footer missing or false for free plan';
  end if;

  perform public.publish_surprise(v_user_a, v_sid, v_hash2);
  if public.get_public_surprise(v_hash1, null) is not null then
    raise exception 'FAIL (5): revoked link remained accessible after republish';
  end if;

  -- Check 9: analytics_events rejects forbidden event name and >2 KB properties
  begin
    insert into public.analytics_events (event_name) values ('hacked_event');
    raise exception 'FAIL (9): forbidden event_name accepted';
  exception when check_violation then null; end;

  begin
    insert into public.analytics_events (event_name, properties)
    values ('landing_viewed', jsonb_build_object('blob', repeat('x', 2100)));
    raise exception 'FAIL (9): oversized analytics properties accepted';
  exception when check_violation then null; end;

  -- Check 13: internal account excluded from decision views
  insert into public.surprises (owner_id, relationship_id, occasion_id, template_id, recipient_name, sender_name)
  values (v_user_int, v_rel, v_occ, v_tpl, 'Internal', 'Internal');
  if (select external_surprises_created from public.v_monetisation_checkpoint) <> 10 then
    raise exception 'FAIL (13): internal account leaked into v_monetisation_checkpoint';
  end if;
  if (select external_publishers from public.v_monetisation_checkpoint) <> 1 then
    raise exception 'FAIL (13): expected 1 distinct external publisher';
  end if;

  -- Check 17: global AI cap returns AI_PAUSED
  update public.app_settings set ai_global_daily_cap = 1 where id = true;
  insert into public.ai_generations (user_id, language, style, status, input_tokens, output_tokens, model)
  values (v_user_a, 'ta', 'warm', 'success', 120, 80, 'test-model');

  begin
    insert into public.ai_generations (user_id, language, style, status)
    values (v_user_b, 'en', 'warm', 'pending');
    raise exception 'FAIL (17): global AI cap did not trigger AI_PAUSED';
  exception when raise_exception then
    if sqlerrm <> 'AI_PAUSED' then
      raise exception 'FAIL (17): unexpected error %', sqlerrm;
    end if;
  end;

  -- Check 18: stale_surprises returns only old drafts/unpublished
  insert into public.surprises (owner_id, relationship_id, occasion_id, template_id, recipient_name, sender_name, status, updated_at)
  values (v_user_b, v_rel, v_occ, v_tpl, 'Old Draft', 'B', 'draft', now() - interval '61 days')
  returning id into v_old_sid;

  select count(*) into v_stale_count from public.stale_surprises() where surprise_id = v_old_sid;
  if v_stale_count <> 1 then
    raise exception 'FAIL (18): old draft missing from stale_surprises()';
  end if;
  if exists (select 1 from public.stale_surprises() where surprise_id = v_sid) then
    raise exception 'FAIL (18): published surprise appeared in stale_surprises()';
  end if;

  -- Check delete_stale_surprise_if_unchanged removes stale draft cleanly
  if public.delete_stale_surprise_if_unchanged(v_old_sid) is not true then
    raise exception 'FAIL (18): guarded stale delete returned false';
  end if;

  -- Check 19 setup: disabled surprise for User B with 1 media row (placed after Check 13)
  insert into public.surprises (owner_id, relationship_id, occasion_id, template_id, recipient_name, sender_name, status)
  values (v_user_b, v_rel, v_occ, v_tpl, 'Disabled Draft', 'B', 'draft')
  returning id into v_old_sid;
  insert into public.surprise_media (surprise_id, owner_id, storage_path, mime_type, size_bytes, sort_order)
  values (v_old_sid, v_user_b, v_user_b::text || '/' || v_old_sid::text || '/m1.webp', 'image/webp', 1024, 0);
  update public.surprises set status = 'disabled' where id = v_old_sid;
end $$;

-- Check 19: User B cannot insert, update, or delete surprise_media on a disabled surprise
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
do $$
declare
  v_user_b constant uuid := '10000000-0000-4000-8000-000000000002';
  v_disabled_sid uuid;
  v_rows int;
begin
  select id into v_disabled_sid
  from public.surprises
  where owner_id = v_user_b and status = 'disabled'
  limit 1;

  if v_disabled_sid is null then
    raise exception 'FAIL (19): disabled test surprise not found';
  end if;

  begin
    insert into public.surprise_media (surprise_id, storage_path, mime_type, size_bytes, sort_order)
    values (v_disabled_sid, v_user_b::text || '/' || v_disabled_sid::text || '/m2.webp', 'image/webp', 1024, 1);
    raise exception 'FAIL (19): inserted media onto disabled surprise';
  exception when insufficient_privilege then null;
  end;

  update public.surprise_media set caption = 'tampered' where surprise_id = v_disabled_sid;
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'FAIL (19): updated % media rows on disabled surprise', v_rows;
  end if;

  delete from public.surprise_media where surprise_id = v_disabled_sid;
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'FAIL (19): deleted % media rows on disabled surprise', v_rows;
  end if;
end $$;
reset role;

rollback;
