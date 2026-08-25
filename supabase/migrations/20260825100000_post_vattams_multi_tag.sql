-- Replace single vattam_id on posts with a junction table supporting multiple tags.

-- 1. Junction table
create table public.post_vattams (
  post_id   uuid not null references public.posts   (id) on delete cascade,
  vattam_id uuid not null references public.vattams (id) on delete cascade,
  primary key (post_id, vattam_id)
);

create index post_vattams_vattam_id_idx on public.post_vattams (vattam_id);

alter table public.post_vattams enable row level security;

create policy "Post vattam tags are viewable by everyone"
  on public.post_vattams for select using (true);

create policy "Authors can tag their own posts"
  on public.post_vattams for insert to authenticated
  with check (
    exists (select 1 from public.posts where id = post_id and author_id = (select auth.uid())::text)
  );

create policy "Authors can remove tags from their own posts"
  on public.post_vattams for delete
  using (
    exists (select 1 from public.posts where id = post_id and author_id = (select auth.uid())::text)
  );

-- 2. Migrate existing single-tag data
insert into public.post_vattams (post_id, vattam_id)
select id, vattam_id from public.posts where vattam_id is not null;

-- 3. Drop old column
alter table public.posts drop column vattam_id;

-- 4. Replace feed() to return vattam tags as a json array
drop function if exists public.feed(text);

create function public.feed(p_user_id text)
returns table (
  id             uuid,
  author_id      text,
  author_name    text,
  author_avatar  text,
  body           text,
  created_at     timestamptz,
  comment_count  integer,
  reaction_count integer,
  my_reaction    text,
  vattam_tags    jsonb
)
language sql
security definer
set search_path = ''
as $$
  with graph as (
    select p_user_id as uid
    union select followee_id from public.follows where follower_id = p_user_id
    union select case when requester_id = p_user_id then addressee_id else requester_id end
    from public.connection_requests where status='accepted' and p_user_id in (requester_id, addressee_id)
  )
  select
    p.id, p.author_id, pr.display_name, pr.avatar_url, p.body, p.created_at,
    (select count(*)::integer from public.comments c where c.post_id = p.id),
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    (select r.kind from public.reactions r where r.post_id = p.id and r.profile_id = p_user_id limit 1),
    coalesce(
      (select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'emoji', v.emoji, 'slug', v.slug))
       from public.post_vattams pv
       join public.vattams v on v.id = pv.vattam_id
       where pv.post_id = p.id),
      '[]'::jsonb
    )
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where p.author_id in (select uid from graph)
  order by p.created_at desc
  limit 100;
$$;
