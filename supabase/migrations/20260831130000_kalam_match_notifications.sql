-- Kalam match notifications: notify the right people when an Ask/Offer is posted.
--
-- 'kalam_match' notification type: someone posted an Ask you can help with, or an
-- Offer matching what you want to learn — from a person you share an affiliation
-- with. Same discipline as the Kalam feed: strictly affiliation-gated + reciprocal
-- intent, and capped (top N by shared-affiliation count) so it never becomes spam.

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check check (type in (
    'follow',
    'connection_request',
    'connection_accepted',
    'post_reaction',
    'post_comment',
    'direct_message',
    'post_mention',
    'kalam_match'
  ));

-- Returns the profile_ids to notify for a new Kalam post, best-matched first.
--   p_intent = 'ask'   → members who can help in this Vattam (mentorship
--                        availability or non-empty can_help_with)
--   p_intent = 'offer' → members who want to learn (here_to_learn / want_to_learn)
-- In all cases: must be an active member of the Vattam, share >= 1 affiliation
-- with the author, and not be the author. Ranked by shared-affiliation count,
-- limited to p_limit.
create function public.kalam_match_recipients(
  p_author_id text,
  p_vattam_id uuid,
  p_intent    text,
  p_limit     integer default 5
)
returns table (profile_id text)
language sql
security definer
set search_path = ''
as $$
  with candidates as (
    select vm.profile_id,
           (('mentorship' = any(vm.availability)) or coalesce(array_length(vm.can_help_with, 1), 0) > 0) as can_help,
           (vm.here_to_learn or length(trim(vm.want_to_learn)) > 0)                                       as wants_learn
    from public.vattam_members vm
    join public.profiles p on p.id = vm.profile_id and p.account_status = 'active'
    where vm.vattam_id = p_vattam_id
      and vm.profile_id <> p_author_id
  ),
  matched as (
    select profile_id from candidates
    where (p_intent = 'ask'   and can_help)
       or (p_intent = 'offer' and wants_learn)
  ),
  affiliated as (
    select m.profile_id,
           count(distinct mine.organization_id) as shared_count
    from matched m
    join public.affiliations theirs on theirs.profile_id = m.profile_id
    join public.affiliations mine
      on mine.organization_id = theirs.organization_id
     and mine.profile_id = p_author_id
    group by m.profile_id
    having count(distinct mine.organization_id) > 0
  )
  select profile_id
  from affiliated
  order by shared_count desc
  limit greatest(p_limit, 0);
$$;

grant execute on function public.kalam_match_recipients(text, uuid, text, integer) to authenticated;
