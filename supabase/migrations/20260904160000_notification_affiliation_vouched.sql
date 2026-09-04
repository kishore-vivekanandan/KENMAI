-- Affiliation trust slice 3: the affiliation_vouched notification.
-- Fired when a member confirms an affiliation claim ("Ravi confirmed you were
-- both at SAP" — plan section 4.4). A direct interaction *about you*, so it
-- maps to the `interactions` notification-pref category (src/lib/notification-
-- prefs.ts) — delivery-gated like the others; no trigger change.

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
    'affiliation_vouched'
  ));
