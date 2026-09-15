-- Add the moderation notification types to the notifications type check.
--
-- content_removed / account_suspended were added to the NotificationType union
-- and are inserted by removePostAsAdmin / removeCommentAsAdmin / suspendUser
-- (src/features/admin/moderation-actions.ts), but the CHECK constraint was never
-- extended — so every such insert failed with a constraint violation and the
-- author/user silently never got notified (the insert error was unchecked).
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
    'kalam_match',
    'affiliation_joined',
    'affiliation_vouched',
    'content_removed',
    'account_suspended'
  ));
