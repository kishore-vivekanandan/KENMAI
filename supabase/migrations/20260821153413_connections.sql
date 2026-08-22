-- Relationships between people: one-way follows and mutual connections.
--
-- Discovery surfaces people you share an affiliation with; these tables let you act on
-- it. A follow is instant and directed. A connection is a mutual handshake — a
-- request the other person accepts, carrying a short first-touch note.

-- =====================================================================
-- follows — directed, instant, no approval
-- =====================================================================
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint follows_no_self check (follower_id <> followee_id)
);

comment on table public.follows is
  'Directed follow edges. Instant, no approval needed.';

-- "Who follows me" lookups.
create index follows_followee_id_idx on public.follows (followee_id);

-- =====================================================================
-- connection_requests — mutual, with a note and a status
-- =====================================================================
create table public.connection_requests (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending'
               check (status in ('pending', 'accepted', 'declined')),
  note         text,
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  constraint connection_requests_no_self check (requester_id <> addressee_id)
);

comment on table public.connection_requests is
  'Mutual connection requests between two people, with a first-touch note.';

-- At most one relationship per unordered pair, regardless of who asked first —
-- prevents both people sending each other a request.
create unique index connection_requests_unique_pair
  on public.connection_requests (
    least(requester_id, addressee_id),
    greatest(requester_id, addressee_id)
  );

create index connection_requests_requester_idx on public.connection_requests (requester_id);
create index connection_requests_addressee_idx on public.connection_requests (addressee_id);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.follows             enable row level security;
alter table public.connection_requests enable row level security;

-- follows: follower counts are public, so reads are open; you may only create
-- or remove your own follow edge.
create policy "Follows are viewable by everyone"
  on public.follows for select
  using (true);

create policy "Users can follow as themselves"
  on public.follows for insert
  with check ((select auth.uid()) = follower_id);

create policy "Users can unfollow their own follows"
  on public.follows for delete
  using ((select auth.uid()) = follower_id);

-- connection_requests: only the two parties can see a request.
create policy "Parties can view their connection requests"
  on public.connection_requests for select
  using (
    (select auth.uid()) in (requester_id, addressee_id)
  );

-- Only the requester can create a request, and only as themselves.
create policy "Users can send connection requests"
  on public.connection_requests for insert
  with check ((select auth.uid()) = requester_id);

-- The addressee accepts/declines; the requester may cancel. Two policies keep
-- each side's allowed transitions clear.
create policy "Addressee can respond to a request"
  on public.connection_requests for update
  using ((select auth.uid()) = addressee_id)
  with check ((select auth.uid()) = addressee_id);

create policy "Requester can update their own request"
  on public.connection_requests for update
  using ((select auth.uid()) = requester_id)
  with check ((select auth.uid()) = requester_id);

-- The requester may delete (cancel) a request.
create policy "Requester can delete their own request"
  on public.connection_requests for delete
  using ((select auth.uid()) = requester_id);
