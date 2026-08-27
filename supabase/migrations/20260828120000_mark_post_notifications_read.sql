-- Mark a post's bell notifications read when the user opens that post.
--
-- Tapping a reaction/comment/mention push notification opens /feed/{postId}.
-- Viewing the post should clear those notifications (and the app-icon badge),
-- but must NOT touch unrelated notifications (e.g. a pending connection
-- request). This marks read only the caller's own unread notifications whose
-- entity_id is this post and whose type is a post-related bell type.

create function public.mark_post_notifications_read(p_user_id text, p_post_id uuid)
returns void
language sql security invoker set search_path = ''
as $$
  update public.notifications
  set read_at = now()
  where recipient_id = p_user_id
    and entity_id    = p_post_id
    and read_at      is null
    and type in ('post_reaction', 'post_comment', 'post_mention');
$$;

grant execute on function public.mark_post_notifications_read(text, uuid) to authenticated;
