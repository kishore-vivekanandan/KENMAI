-- Admin content moderation: soft-delete for posts/comments + account suspension.
--
-- Soft-delete (not hard-delete) so removal is reversible (appeal groundwork) and
-- the row stays addressable for the moderation_actions audit trail. This is
-- distinct from the author's own deletePost/deleteComment, which stay HARD
-- deletes (GDPR erasure — a different concept, left untouched).

alter table public.posts
  add column removed_at     timestamptz,
  add column removed_by     text references public.profiles(id) on delete set null,
  add column removed_reason text;

alter table public.comments
  add column removed_at     timestamptz,
  add column removed_by     text references public.profiles(id) on delete set null,
  add column removed_reason text;

-- Partial indexes: only removed rows are indexed (the common read path filters
-- `removed_at is null`, which Postgres serves fine without an index; these help
-- the rare "list removed content" admin queries).
create index posts_removed_idx    on public.posts    (removed_at) where removed_at is not null;
create index comments_removed_idx on public.comments (removed_at) where removed_at is not null;

-- Suspension: a third account_status. Existing feed/discovery/vattam RPCs filter
-- `account_status = 'active'`, so suspended authors are excluded automatically —
-- no RPC change needed for those. (search_posts is handled separately; see the
-- feed_exclude_removed migration.) Constraint name verified against the live
-- schema: profiles_account_status_check.
alter table public.profiles drop constraint profiles_account_status_check;
alter table public.profiles add constraint profiles_account_status_check
  check (account_status in ('active', 'deletion_pending', 'suspended'));
