-- Add post_mention to the notifications type check constraint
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
    'post_mention'
  ));
