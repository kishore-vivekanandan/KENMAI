-- Affiliation trust slice 2: let the audit log record admin seeding of verified
-- roots. Seeding marks a member's affiliation T1 and grants can_vouch — the
-- bootstrap that gives a cluster its first anchored vouchers (plan section 3.4).
-- Recorded like every other moderator action; reversible (unseed).

alter table public.moderation_actions
  drop constraint moderation_actions_action_check;

alter table public.moderation_actions
  add constraint moderation_actions_action_check check (action in (
    'report_reviewed', 'report_actioned', 'report_dismissed',
    'post_removed', 'comment_removed', 'post_restored', 'comment_restored',
    'user_suspended', 'user_unsuspended',
    'invite_added', 'invite_removed',
    'affiliation_seeded', 'affiliation_unseeded'));
