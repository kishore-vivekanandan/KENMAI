-- Notification preferences + the network-effect ("someone from your past joined")
-- notification type.
--
-- Prefs are three booleans on profiles (1:1 with the user), all default true —
-- curated, non-spammy-by-construction categories. Enforced at DELIVERY: the bell
-- and push filter by these; notification rows are still created regardless, so
-- re-enabling a category restores its history.

alter table public.profiles
  add column notify_interactions boolean not null default true,
  add column notify_kalam        boolean not null default true,
  add column notify_network      boolean not null default true;

-- New type: someone the recipient shares an affiliation with just joined.
-- actor_id = the joiner; entity_id null (routed by actor, not entity).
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
    'affiliation_joined'
  ));
