-- Content layer: posts, comments, reactions, and a feed scoped to the
-- shared-past graph.
--
-- Kaenmai's feed isn't a global firehose: you see posts from yourself and from
-- people you share an affiliation with. Content flows along the same
-- shared-past graph that powers discovery.

-- =====================================================================
-- posts — text-only for V1
-- =====================================================================
create table public.posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now(),
  constraint posts_body_not_empty check (length(trim(body)) > 0)
);

comment on table public.posts is 'Text posts authored by a profile.';

create index posts_author_id_idx on public.posts (author_id);
create index posts_created_at_idx on public.posts (created_at desc);

-- =====================================================================
-- comments — replies to a post
-- =====================================================================
create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now(),
  constraint comments_body_not_empty check (length(trim(body)) > 0)
);

comment on table public.comments is 'Replies to a post.';

create index comments_post_id_idx on public.comments (post_id);

-- =====================================================================
-- reactions — one per person per post, typed
-- =====================================================================
create table public.reactions (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  kind       text not null
             check (kind in ('like', 'celebrate', 'insightful', 'support')),
  created_at timestamptz not null default now(),
  -- One reaction per person per post; changing kind is an upsert on this pair.
  unique (profile_id, post_id)
);

comment on table public.reactions is
  'A typed reaction (like/celebrate/insightful/support); one per person per post.';

create index reactions_post_id_idx on public.reactions (post_id);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.posts     enable row level security;
alter table public.comments  enable row level security;
alter table public.reactions enable row level security;

-- Reads are public; feed scoping is done in the feed() query, not RLS, so a
-- post is still viewable directly (e.g. from a profile) later.
create policy "Posts are viewable by everyone"
  on public.posts for select using (true);
create policy "Users can create their own posts"
  on public.posts for insert with check ((select auth.uid()) = author_id);
create policy "Users can update their own posts"
  on public.posts for update using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);
create policy "Users can delete their own posts"
  on public.posts for delete using ((select auth.uid()) = author_id);

create policy "Comments are viewable by everyone"
  on public.comments for select using (true);
create policy "Users can create their own comments"
  on public.comments for insert with check ((select auth.uid()) = author_id);
create policy "Users can delete their own comments"
  on public.comments for delete using ((select auth.uid()) = author_id);

create policy "Reactions are viewable by everyone"
  on public.reactions for select using (true);
create policy "Users can create their own reactions"
  on public.reactions for insert with check ((select auth.uid()) = profile_id);
create policy "Users can update their own reactions"
  on public.reactions for update using ((select auth.uid()) = profile_id)
  with check ((select auth.uid()) = profile_id);
create policy "Users can delete their own reactions"
  on public.reactions for delete using ((select auth.uid()) = profile_id);

-- =====================================================================
-- feed — posts from you, people you follow, and your connections
-- =====================================================================
-- The affiliation is the *permission* to connect/follow (enforced in the
-- discovery UI), NOT the feed filter. The feed is your deliberate graph: your
-- own posts, people you follow (one-way), and accepted mutual connections.
create function public.feed()
returns table (
  id             uuid,
  author_id      uuid,
  author_name    text,
  author_avatar  text,
  body           text,
  created_at     timestamptz,
  comment_count  integer,
  reaction_count integer,
  my_reaction    text
)
language sql
security invoker
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as uid
  ),
  feed_authors as (
    -- myself
    select uid as author_id from me
    union
    -- people I follow (one-way)
    select f.followee_id
    from public.follows f
    where f.follower_id = (select uid from me)
    union
    -- accepted mutual connections (either side of the request)
    select case
             when cr.requester_id = (select uid from me) then cr.addressee_id
             else cr.requester_id
           end
    from public.connection_requests cr
    where cr.status = 'accepted'
      and (select uid from me) in (cr.requester_id, cr.addressee_id)
  )
  select
    p.id,
    p.author_id,
    pr.display_name,
    pr.avatar_url,
    p.body,
    p.created_at,
    (select count(*)::integer from public.comments c where c.post_id = p.id),
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    (select r.kind from public.reactions r
       where r.post_id = p.id and r.profile_id = (select uid from me))
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where p.author_id in (select author_id from feed_authors)
  order by p.created_at desc
  limit 100;
$$;

comment on function public.feed() is
  'Posts by the current user, people they follow, and accepted connections — '
  'newest first, with comment/reaction counts and the current user''s reaction.';

grant execute on function public.feed() to authenticated;
