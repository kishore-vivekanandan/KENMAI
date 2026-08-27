-- Fix mark_post_notifications_read to also clear comment notifications.
--
-- post_comment notifications store the COMMENT id in entity_id (not the post
-- id), so the original `entity_id = p_post_id` clause never matched them — a
-- comment notification's badge wouldn't clear when its post was opened. Match
-- post-typed notifications by entity_id directly, and comment-typed ones by
-- joining through comments to the post.

create or replace function public.mark_post_notifications_read(p_user_id text, p_post_id uuid)
returns void
language sql security invoker set search_path = ''
as $$
  update public.notifications n
  set read_at = now()
  where n.recipient_id = p_user_id
    and n.read_at      is null
    and n.type in ('post_reaction', 'post_comment', 'post_mention')
    and (
      -- reactions and top-level mentions store the post id directly
      n.entity_id = p_post_id
      -- comments (and mentions inside comments) store the comment id
      or n.entity_id in (
        select c.id from public.comments c where c.post_id = p_post_id
      )
    );
$$;
