-- Update get_or_create_conversation to accept an optional p_admin_id.
-- When p_admin_id is supplied and either party matches it, the connection
-- check is bypassed — any user can message the admin for support/feedback.
create or replace function public.get_or_create_conversation(
  p_user_id  text,
  p_other_id text,
  p_admin_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid;
  v_is_admin boolean;
begin
  if p_user_id = p_other_id then
    raise exception 'cannot_message_yourself';
  end if;

  -- Bypass connection requirement when either party is the admin
  v_is_admin := (
    p_admin_id is not null
    and (p_user_id = p_admin_id or p_other_id = p_admin_id)
  );

  if not v_is_admin then
    if not exists (
      select 1 from public.connection_requests
      where status = 'accepted'
        and ((requester_id = p_user_id and addressee_id = p_other_id)
          or (requester_id = p_other_id and addressee_id = p_user_id))
    ) then
      raise exception 'not_connected';
    end if;
  end if;

  insert into public.conversations (participant_a, participant_b)
    values (p_user_id, p_other_id)
    on conflict (least(participant_a, participant_b), greatest(participant_a, participant_b))
    do nothing
    returning id into v_id;

  if v_id is null then
    select id into v_id from public.conversations
    where least(participant_a, participant_b)  = least(p_user_id, p_other_id)
      and greatest(participant_a, participant_b) = greatest(p_user_id, p_other_id);
  end if;

  return v_id;
end;
$$;
