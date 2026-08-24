-- Replace feed() to include vattam tag fields on each post.
-- Must drop first because the return type changes (new columns added).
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
  vattam_id      uuid,
  vattam_name    text,
  vattam_emoji   text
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
    v.id,
    v.name,
    v.emoji
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  left join public.vattams v on v.id = p.vattam_id
  where p.author_id in (select uid from graph)
  order by p.created_at desc
  limit 100;
$$;
