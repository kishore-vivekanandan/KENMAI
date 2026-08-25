-- Split notification marking: bell marks everything except direct_message;
-- opening a conversation marks only that conversation's message notifications.

drop function if exists public.mark_notifications_read(text);

create function public.mark_notifications_read(p_user_id text, p_exclude_type text default null)
returns void
language sql security invoker set search_path = ''
as $$
  update public.notifications
  set read_at = now()
  where recipient_id = p_user_id
    and read_at is null
    and (p_exclude_type is null or type <> p_exclude_type);
$$;

grant execute on function public.mark_notifications_read(text, text) to authenticated;

-- Mark all unread direct_message notifications for a specific conversation
create function public.mark_conversation_read(p_user_id text, p_conversation_id uuid)
returns void
language sql security invoker set search_path = ''
as $$
  update public.notifications n
  set read_at = now()
  from public.messages m
  where n.entity_id   = m.id
    and m.conversation_id = p_conversation_id
    and n.recipient_id    = p_user_id
    and n.type            = 'direct_message'
    and n.read_at         is null;
$$;

grant execute on function public.mark_conversation_read(text, uuid) to authenticated;
