-- Account Recovery Merge Verification Script
-- Exercises public.merge_user_accounts() against a controlled fixture, checks
-- that the old account's data is reassigned and the old profile is gone, then
-- rolls everything back so nothing is persisted.
--
-- WARNING: dev / staging only. It writes to auth.users, profiles, posts, etc.
-- The wrapping transaction is rolled back at the end, but do NOT run against a
-- database you cannot afford to have a mistake on.
--
-- Run: psql "$DATABASE_URL" -f supabase/tests/verify_merge.sql

begin;

do $$
declare
  v_old_user_id uuid := gen_random_uuid();
  v_new_user_id uuid := gen_random_uuid();
  v_org_id      uuid := gen_random_uuid();
  v_post_count  int;
begin
  -- 1. Two users. profiles.id references auth.users(id), so seed both.
  insert into auth.users (id, email) values
    (v_old_user_id, 'old_user@test.invalid'),
    (v_new_user_id, 'new_user@test.invalid');
  insert into public.profiles (id, display_name) values
    (v_old_user_id, 'Old User'),
    (v_new_user_id, 'New User');

  -- 2. Give the OLD user some data.
  insert into public.organizations (id, name, kind, slug)
    values (v_org_id, 'Test Org', 'company', 'test-org-' || v_org_id);
  insert into public.affiliations (profile_id, organization_id)
    values (v_old_user_id, v_org_id);
  insert into public.posts (author_id, body)
    values (v_old_user_id, 'Old Post 1'), (v_old_user_id, 'Old Post 2');
  insert into public.comments (author_id, post_id, body)
    select v_old_user_id, id, 'Old Comment' from public.posts where author_id = v_old_user_id limit 1;
  -- A follow the two share a direction on (old follows new).
  insert into public.follows (follower_id, followee_id) values (v_old_user_id, v_new_user_id);

  -- 3. Merge.
  perform public.merge_user_accounts(v_old_user_id::text, v_new_user_id::text);

  -- 4. Verify posts moved to the new user.
  select count(*) into v_post_count from public.posts where author_id = v_new_user_id;
  if v_post_count <> 2 then
    raise exception 'Post merge failed: expected 2 posts on new user, got %', v_post_count;
  end if;

  -- Verify the old profile is gone.
  if exists (select 1 from public.profiles where id = v_old_user_id) then
    raise exception 'Merge failed: old profile still exists';
  end if;

  -- Verify the self-referential follow (old->new) was dropped, not repointed to
  -- a new->new self-follow (which the no-self constraint would reject anyway).
  if exists (select 1 from public.follows where follower_id = v_new_user_id and followee_id = v_new_user_id) then
    raise exception 'Merge failed: created a self-follow';
  end if;

  raise notice 'Merge verification successful!';
end $$;

rollback;
