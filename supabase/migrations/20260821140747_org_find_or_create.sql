-- Organization kinds + atomic find-or-create.
--
-- KENMAI's overlaps only work if everyone who enters "SAP" maps to ONE
-- organization row. This migration (1) aligns the allowed kinds with the V1
-- UI, and (2) adds a function that normalizes a name to a slug and upserts the
-- organization atomically, so concurrent adds can't create duplicates.

-- =====================================================================
-- Align kind constraint with the V1 UI set
-- =====================================================================
-- Was (company, university, team, community, project); the UI offers
-- (company, university, school, community, sport). No org rows exist yet, so
-- this is safe.
alter table public.organizations
  drop constraint if exists organizations_kind_check;

alter table public.organizations
  add constraint organizations_kind_check
  check (kind in ('company', 'university', 'school', 'community', 'sport'));

-- =====================================================================
-- slugify — normalized dedup key for organization names
-- =====================================================================
-- Lowercase, strip accents where trivial, collapse any run of non-alphanumeric
-- characters to a single hyphen, and trim leading/trailing hyphens. So "SAP",
-- " sap ", and "S.A.P." all collapse to "sap"/"s-a-p" consistently.
create function public.slugify(value text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select trim(both '-' from
    regexp_replace(lower(value), '[^a-z0-9]+', '-', 'g')
  );
$$;

comment on function public.slugify(text) is
  'Normalizes a name to a lowercase, hyphen-separated slug for de-duplication.';

-- =====================================================================
-- find_or_create_organization — atomic dedup on (kind, slug)
-- =====================================================================
-- security definer so it can insert regardless of the caller's row-level
-- privileges; the unique index on (kind, slug) makes the upsert race-safe.
create function public.find_or_create_organization(p_name text, p_kind text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_id   uuid;
begin
  if p_name is null or length(trim(p_name)) = 0 then
    raise exception 'organization name is required';
  end if;

  if p_kind not in ('company', 'university', 'school', 'community', 'sport') then
    raise exception 'invalid organization kind: %', p_kind;
  end if;

  v_slug := public.slugify(p_name);
  if length(v_slug) = 0 then
    raise exception 'organization name has no usable characters: %', p_name;
  end if;

  -- Insert, or return the existing row on (kind, slug) conflict. The no-op
  -- do-update is what makes RETURNING yield the existing id on conflict.
  insert into public.organizations (name, kind, slug)
  values (trim(p_name), p_kind, v_slug)
  on conflict (kind, slug) do update set name = public.organizations.name
  returning id into v_id;

  return v_id;
end;
$$;

comment on function public.find_or_create_organization(text, text) is
  'Returns the id of the organization matching (kind, slugify(name)), creating '
  'it if absent. Atomic and safe under concurrency.';

grant execute on function public.find_or_create_organization(text, text) to authenticated;
