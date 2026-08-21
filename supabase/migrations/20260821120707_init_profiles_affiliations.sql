-- KENMAI foundational schema: profiles, organizations, affiliations.
--
-- The affiliation is KENMAI's core primitive: it records that a person
-- belonged to an organization for some period. Overlapping affiliations
-- between two people are the "shared past" that seeds a new connection.
--
-- Deferred to later migrations: connections, posts, comments, reactions,
-- communities, memberships, messages, notifications.

-- =====================================================================
-- profiles — 1:1 with auth.users
-- =====================================================================
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  headline     text,
  avatar_url   text,
  location     text,
  bio          text,
  is_verified  boolean     not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.profiles is
  'Public profile for each authenticated user; 1:1 with auth.users.';

-- =====================================================================
-- organizations — canonical, de-duplicated affiliation targets
-- =====================================================================
-- Everyone who types "SAP" must map to one row, or overlaps cannot be
-- computed. `slug` is the normalized key used for de-duplication.
create table public.organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  kind       text not null
             check (kind in ('company', 'university', 'team', 'community', 'project')),
  slug       text not null,
  created_at timestamptz not null default now()
);

comment on table public.organizations is
  'Canonical entities users affiliate with. De-duplicated by (kind, slug).';

-- One organization per (kind, slug): "SAP" the company is distinct from
-- "SAP" a hypothetical community, but two "SAP" companies collapse to one.
create unique index organizations_kind_slug_key
  on public.organizations (kind, slug);

-- =====================================================================
-- affiliations — the core primitive
-- =====================================================================
create table public.affiliations (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid not null references public.profiles (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  role            text,
  started_on      date,
  ended_on        date,   -- null = current affiliation
  created_at      timestamptz not null default now(),

  -- An end date, if present, cannot precede the start date.
  constraint affiliations_dates_ordered
    check (ended_on is null or started_on is null or ended_on >= started_on)
);

comment on table public.affiliations is
  'A person''s past or present belonging to an organization. Overlaps between '
  'two people''s affiliations are KENMAI''s "shared past".';

-- Prevent duplicate rows for the same stint. role and started_on are
-- coalesced so rows with nulls still de-duplicate deterministically.
create unique index affiliations_unique_stint
  on public.affiliations (
    profile_id,
    organization_id,
    coalesce(role, ''),
    coalesce(started_on, 'epoch'::date)
  );

-- The overlap query joins affiliations to each other on organization_id;
-- profile lookups drive "my affiliations".
create index affiliations_profile_id_idx on public.affiliations (profile_id);
create index affiliations_organization_id_idx on public.affiliations (organization_id);

-- =====================================================================
-- Auto-create a profile row when a user signs up
-- =====================================================================
-- security definer so it can insert into public.profiles regardless of the
-- signing-up user's privileges; empty search_path per Supabase guidance to
-- avoid search-path injection.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =====================================================================
-- Keep profiles.updated_at fresh
-- =====================================================================
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles      enable row level security;
alter table public.organizations enable row level security;
alter table public.affiliations  enable row level security;

-- profiles: world-readable, self-writable.
create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- organizations: world-readable; any authenticated user may add one (they
-- are shared, canonical entities). No update/delete policy in V1 — orgs are
-- append-only from the client's perspective.
create policy "Organizations are viewable by everyone"
  on public.organizations for select
  using (true);

create policy "Authenticated users can create organizations"
  on public.organizations for insert
  to authenticated
  with check (true);

-- affiliations: world-readable (overlaps must be visible to power
-- suggestions), but a user may only write their own.
create policy "Affiliations are viewable by everyone"
  on public.affiliations for select
  using (true);

create policy "Users can insert their own affiliations"
  on public.affiliations for insert
  with check ((select auth.uid()) = profile_id);

create policy "Users can update their own affiliations"
  on public.affiliations for update
  using ((select auth.uid()) = profile_id)
  with check ((select auth.uid()) = profile_id);

create policy "Users can delete their own affiliations"
  on public.affiliations for delete
  using ((select auth.uid()) = profile_id);

-- =====================================================================
-- shared_affiliations — the "you and Ravi both worked at SAP" query
-- =====================================================================
-- Returns organizations the current user and `target` were both affiliated
-- with, plus whether their date ranges actually overlapped in time.
-- security invoker so the caller's RLS (select on affiliations) applies.
create function public.shared_affiliations(target uuid)
returns table (
  organization_id    uuid,
  organization_name  text,
  organization_kind  text,
  overlapped_in_time boolean
)
language sql
security invoker
set search_path = ''
as $$
  select
    o.id,
    o.name,
    o.kind,
    -- Ranges overlap when each starts on or before the other ends. Null
    -- bounds are treated as open (started long ago / still ongoing).
    (coalesce(mine.started_on, '-infinity'::date) <= coalesce(theirs.ended_on, 'infinity'::date)
     and coalesce(theirs.started_on, '-infinity'::date) <= coalesce(mine.ended_on, 'infinity'::date))
      as overlapped_in_time
  from public.affiliations mine
  join public.affiliations theirs
    on theirs.organization_id = mine.organization_id
  join public.organizations o
    on o.id = mine.organization_id
  where mine.profile_id = (select auth.uid())
    and theirs.profile_id = target;
$$;

comment on function public.shared_affiliations(uuid) is
  'Organizations shared between the current user and target, with a flag for '
  'whether their affiliation date ranges overlapped in time.';
