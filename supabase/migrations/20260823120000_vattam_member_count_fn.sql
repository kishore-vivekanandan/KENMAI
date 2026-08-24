-- vattam_member_counts — aggregate member count per vattam in a single query,
-- used to annotate VattamCard tiles on the discovery browser page.
create function public.vattam_member_counts()
returns table (vattam_id uuid, member_count integer)
language sql
security invoker
set search_path = ''
as $$
  select vattam_id, count(*)::integer as member_count
  from public.vattam_members
  group by vattam_id;
$$;

grant execute on function public.vattam_member_counts() to authenticated;
