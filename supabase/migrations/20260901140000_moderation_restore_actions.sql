-- Allow restore actions in the audit log. Removing content and lifting a
-- suspension are already reversible in the data model; these action types let
-- the un-remove / (existing) unsuspend paths be recorded like every other
-- moderator action. user_unsuspended already existed; add the two content ones.

alter table public.moderation_actions
  drop constraint moderation_actions_action_check;

alter table public.moderation_actions
  add constraint moderation_actions_action_check check (action in (
    'report_reviewed', 'report_actioned', 'report_dismissed',
    'post_removed', 'comment_removed', 'post_restored', 'comment_restored',
    'user_suspended', 'user_unsuspended',
    'invite_added', 'invite_removed'));
