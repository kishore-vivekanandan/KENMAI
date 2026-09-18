-- Vattam People Affiliation Gate Verification Script
--
-- Exercises public.vattam_people() to prove the hard affiliation gate
-- (migration 20260918150000): a Vattam member is only listed for a caller
-- when they share ≥1 organization with the caller. Members with no shared
-- affiliation are excluded (previously they were listed with
-- shared_count = 0, sorted last).
--
-- Run: psql "$DATABASE_URL" -f supabase/tests/verify_vattam_people_gate.sql
-- The wrapping transaction is rolled back at the end; nothing is persisted.

begin;

do $$
declare
  v_viewer uuid := gen_random_uuid();
  v_share  uuid := gen_random_uuid();  -- shares "Test Org" with the viewer
  v_other  uuid := gen_random_uuid();  -- shares NOTHING with the viewer
  v_org    uuid;
  v_other_org uuid;
  v_vattam uuid;
  v_rows   integer;
  v_seen   text[] := '{}';
begin
  insert into auth.users (id, email) values
    (v_viewer, 'vgate_viewer@test.invalid'),
    (v_share,  'vgate_share@test.invalid'),
    (v_other,  'vgate_other@test.invalid');
  insert into public.profiles (id, display_name) values
    (v_viewer, 'VGate Viewer'),
    (v_share,  'VGate Shares'),
    (v_other,  'VGate Stranger');

  v_org := public.find_or_create_organization('VGate Org ' || v_viewer::text, 'company');
  v_other_org := public.find_or_create_organization('VGate Other Org ' || v_viewer::text, 'company');

  insert into public.affiliations (profile_id, organization_id) values
    (v_viewer, v_org),
    (v_share, v_org),        -- shared with the viewer
    (v_other, v_other_org);  -- NOT shared

  insert into public.vattams (name, slug, emoji)
    values ('VGate Circle', 'vgate-circle-' || v_viewer::text, '🧪')
    returning id into v_vattam;

  insert into public.vattam_members (profile_id, vattam_id) values
    (v_viewer, v_vattam),
    (v_share, v_vattam),
    (v_other, v_vattam);

  select count(*) into v_rows from public.vattam_people(v_vattam, v_viewer::text);
  if v_rows <> 1 then
    raise exception 'gate failed: expected 1 row, got %', v_rows;
  end if;

  select array_agg(profile_id) into v_seen
    from public.vattam_people(v_vattam, v_viewer::text);
  if v_seen <> array[v_share::text] then
    raise exception 'gate failed: expected only the co-affiliated member, got %', v_seen;
  end if;

  -- The stranger (no shared affiliation with anyone in the circle) sees
  -- nobody in the same Vattam — the gate applies from every direction.
  select count(*) into v_rows from public.vattam_people(v_vattam, v_other::text);
  if v_rows <> 0 then
    raise exception 'gate failed (stranger view): expected 0 rows, got %', v_rows;
  end if;

  -- The viewer's own membership is never listed to them (unchanged behavior).
  select count(*) into v_rows from public.vattam_people(v_vattam, v_viewer::text)
   where profile_id = v_viewer::text;
  if v_rows <> 0 then
    raise exception 'gate failed: caller listed themselves';
  end if;

  raise notice 'OK: vattam_people hard affiliation gate verified';
end
$$;

rollback;
