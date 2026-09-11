-- Account recovery: merge one profile's data into another, then retire the old
-- account. Used by the admin recovery flow (src/app/admin/recovery) when a user
-- lost access to their OAuth login and an admin has verified their identity: the
-- old profile's history (posts, comments, connections, memberships, …) is moved
-- onto the new account the user can actually sign in to, and the orphaned old
-- profile + its Auth.js rows are deleted.
--
-- Why an RPC (not JS): the reassignment spans ~24 FK columns across 20 tables and
-- must be atomic — a partial merge would strand data or violate FKs. A single
-- SECURITY DEFINER function runs in one implicit transaction.
--
-- Conflict handling: 8 of those tables have unique constraints (a user can only
-- follow someone once, be in a vattam once, react to a post once, …). Blindly
-- repointing the old rows at the new id would collide with the new user's own
-- rows. Per the recovery design we DROP the colliding old row (the new account
-- keeps its own), then repoint the rest. Self-referential rows that the merge
-- would create (e.g. old follows new → follower = followee) are also dropped.
--
-- Callable by the service role only — deliberately NOT granted to anon /
-- authenticated (the admin action runs server-side under the service key).
--
-- Auth.js column casing is Prisma camelCase and must stay double-quoted
-- ("userId"). authjs_users.id = profiles.id (1:1).

drop function if exists public.merge_user_accounts(text, text);
-- A stray (uuid, uuid) overload existed on the live DB outside migration history
-- (untracked, security_definer off). Drop it so the signature is unambiguous —
-- PostgREST resolves overloads by arg type and our callers always pass text ids.
drop function if exists public.merge_user_accounts(uuid, uuid);

create function public.merge_user_accounts(
  p_old_user_id text,
  p_new_user_id text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_old_user_id = p_new_user_id then
    raise exception 'Old and new user IDs must be different.';
  end if;
  if not exists (select 1 from public.profiles where id = p_old_user_id) then
    raise exception 'Old profile % not found.', p_old_user_id;
  end if;
  if not exists (select 1 from public.profiles where id = p_new_user_id) then
    raise exception 'New profile % not found.', p_new_user_id;
  end if;

  -- ── Tables with UNIQUE constraints: drop colliding / self-referential old
  --    rows first, then repoint the survivors. ────────────────────────────────

  -- follows (PK follower_id,followee_id; no self)
  delete from public.follows f
  where f.follower_id = p_old_user_id
    and (f.followee_id = p_new_user_id                                   -- would self-reference
      or exists (select 1 from public.follows n
                 where n.follower_id = p_new_user_id and n.followee_id = f.followee_id));
  delete from public.follows f
  where f.followee_id = p_old_user_id
    and (f.follower_id = p_new_user_id
      or exists (select 1 from public.follows n
                 where n.followee_id = p_new_user_id and n.follower_id = f.follower_id));
  update public.follows set follower_id = p_new_user_id where follower_id = p_old_user_id;
  update public.follows set followee_id = p_new_user_id where followee_id = p_old_user_id;

  -- connection_requests (unique least/greatest(requester,addressee); no self)
  delete from public.connection_requests cr
  where (cr.requester_id = p_old_user_id or cr.addressee_id = p_old_user_id)
    and (
      -- would become a self-request after repointing
      (cr.requester_id in (p_old_user_id, p_new_user_id) and cr.addressee_id in (p_old_user_id, p_new_user_id))
      -- or the new user already has a request with the same counterparty
      or exists (
        select 1 from public.connection_requests n
        where least(
                case when n.requester_id = p_new_user_id then p_new_user_id else n.requester_id end,
                case when n.addressee_id = p_new_user_id then p_new_user_id else n.addressee_id end
              ) = least(
                case when cr.requester_id = p_old_user_id then p_new_user_id else cr.requester_id end,
                case when cr.addressee_id = p_old_user_id then p_new_user_id else cr.addressee_id end
              )
          and greatest(
                case when n.requester_id = p_new_user_id then p_new_user_id else n.requester_id end,
                case when n.addressee_id = p_new_user_id then p_new_user_id else n.addressee_id end
              ) = greatest(
                case when cr.requester_id = p_old_user_id then p_new_user_id else cr.requester_id end,
                case when cr.addressee_id = p_old_user_id then p_new_user_id else cr.addressee_id end
              )
          and n.id <> cr.id
      )
    );
  update public.connection_requests set requester_id = p_new_user_id where requester_id = p_old_user_id;
  update public.connection_requests set addressee_id = p_new_user_id where addressee_id = p_old_user_id;

  -- messages.sender_id — no uniqueness, repoint before merging conversations so
  -- messages follow their sender. (conversation_id is fixed up below.)
  update public.messages set sender_id = p_new_user_id where sender_id = p_old_user_id;

  -- conversations (unique least/greatest(a,b); no self). If the new user already
  -- has a conversation with the same counterparty, move the old conversation's
  -- messages into it, then drop the duplicate old conversation.
  update public.messages m
  set conversation_id = n.id
  from public.conversations old_c
  join public.conversations n
    on least(
         case when n.participant_a = p_new_user_id then p_new_user_id else n.participant_a end,
         case when n.participant_b = p_new_user_id then p_new_user_id else n.participant_b end
       ) = least(
         case when old_c.participant_a = p_old_user_id then p_new_user_id else old_c.participant_a end,
         case when old_c.participant_b = p_old_user_id then p_new_user_id else old_c.participant_b end
       )
   and greatest(
         case when n.participant_a = p_new_user_id then p_new_user_id else n.participant_a end,
         case when n.participant_b = p_new_user_id then p_new_user_id else n.participant_b end
       ) = greatest(
         case when old_c.participant_a = p_old_user_id then p_new_user_id else old_c.participant_a end,
         case when old_c.participant_b = p_old_user_id then p_new_user_id else old_c.participant_b end
       )
   and n.id <> old_c.id
  where m.conversation_id = old_c.id
    and (old_c.participant_a = p_old_user_id or old_c.participant_b = p_old_user_id);

  delete from public.conversations c
  where (c.participant_a = p_old_user_id or c.participant_b = p_old_user_id)
    and (
      (c.participant_a in (p_old_user_id, p_new_user_id) and c.participant_b in (p_old_user_id, p_new_user_id))
      or exists (
        select 1 from public.conversations n
        where least(
                case when n.participant_a = p_new_user_id then p_new_user_id else n.participant_a end,
                case when n.participant_b = p_new_user_id then p_new_user_id else n.participant_b end
              ) = least(
                case when c.participant_a = p_old_user_id then p_new_user_id else c.participant_a end,
                case when c.participant_b = p_old_user_id then p_new_user_id else c.participant_b end
              )
          and greatest(
                case when n.participant_a = p_new_user_id then p_new_user_id else n.participant_a end,
                case when n.participant_b = p_new_user_id then p_new_user_id else n.participant_b end
              ) = greatest(
                case when c.participant_a = p_old_user_id then p_new_user_id else c.participant_a end,
                case when c.participant_b = p_old_user_id then p_new_user_id else c.participant_b end
              )
          and n.id <> c.id
      )
    );
  update public.conversations set participant_a = p_new_user_id where participant_a = p_old_user_id;
  update public.conversations set participant_b = p_new_user_id where participant_b = p_old_user_id;

  -- reactions (unique profile_id,post_id)
  delete from public.reactions r
  where r.profile_id = p_old_user_id
    and exists (select 1 from public.reactions n
                where n.profile_id = p_new_user_id and n.post_id = r.post_id);
  update public.reactions set profile_id = p_new_user_id where profile_id = p_old_user_id;

  -- vattam_members (unique profile_id,vattam_id)
  delete from public.vattam_members vm
  where vm.profile_id = p_old_user_id
    and exists (select 1 from public.vattam_members n
                where n.profile_id = p_new_user_id and n.vattam_id = vm.vattam_id);
  update public.vattam_members set profile_id = p_new_user_id where profile_id = p_old_user_id;

  -- blocks (unique blocker_id,blocked_id; no self)
  delete from public.blocks b
  where b.blocker_id = p_old_user_id
    and (b.blocked_id = p_new_user_id
      or exists (select 1 from public.blocks n
                 where n.blocker_id = p_new_user_id and n.blocked_id = b.blocked_id));
  delete from public.blocks b
  where b.blocked_id = p_old_user_id
    and (b.blocker_id = p_new_user_id
      or exists (select 1 from public.blocks n
                 where n.blocked_id = p_new_user_id and n.blocker_id = b.blocker_id));
  update public.blocks set blocker_id = p_new_user_id where blocker_id = p_old_user_id;
  update public.blocks set blocked_id = p_new_user_id where blocked_id = p_old_user_id;

  -- reports (unique reporter_id,target_id)
  delete from public.reports r
  where r.reporter_id = p_old_user_id
    and exists (select 1 from public.reports n
                where n.reporter_id = p_new_user_id and n.target_id = r.target_id);
  update public.reports set reporter_id = p_new_user_id where reporter_id = p_old_user_id;

  -- affiliations (unique stint: profile_id,organization_id,coalesce(role,''),
  -- coalesce(started_on,'epoch')). Dropping a duplicate affiliation cascades to
  -- its vouches (subject_affiliation_id → affiliations.id on delete cascade) —
  -- acceptable, that vouch was on duplicate data. Repoint voucher_id first so
  -- the old user's outgoing vouches survive where they can.
  delete from public.affiliations a
  where a.profile_id = p_old_user_id
    and exists (
      select 1 from public.affiliations n
      where n.profile_id = p_new_user_id
        and n.organization_id = a.organization_id
        and coalesce(n.role, '') = coalesce(a.role, '')
        and coalesce(n.started_on, 'epoch'::date) = coalesce(a.started_on, 'epoch'::date)
    );
  update public.affiliations set profile_id = p_new_user_id where profile_id = p_old_user_id;

  -- vouches (unique voucher_id,subject_affiliation_id)
  delete from public.vouches v
  where v.voucher_id = p_old_user_id
    and exists (select 1 from public.vouches n
                where n.voucher_id = p_new_user_id and n.subject_affiliation_id = v.subject_affiliation_id);
  update public.vouches set voucher_id = p_new_user_id where voucher_id = p_old_user_id;

  -- profile_skills (PK profile_id, 1:1). Keep the new user's row if present;
  -- otherwise repoint the old one.
  delete from public.profile_skills where profile_id = p_old_user_id
    and exists (select 1 from public.profile_skills where profile_id = p_new_user_id);
  update public.profile_skills set profile_id = p_new_user_id where profile_id = p_old_user_id;

  -- push_subscriptions (unique endpoint)
  delete from public.push_subscriptions ps
  where ps.profile_id = p_old_user_id
    and exists (select 1 from public.push_subscriptions n
                where n.endpoint = ps.endpoint and n.profile_id = p_new_user_id);
  update public.push_subscriptions set profile_id = p_new_user_id where profile_id = p_old_user_id;

  -- ── Tables without conflicting uniqueness: plain repoint. ──────────────────
  update public.posts    set author_id  = p_new_user_id where author_id  = p_old_user_id;
  update public.posts    set removed_by = p_new_user_id where removed_by = p_old_user_id;
  update public.comments set author_id  = p_new_user_id where author_id  = p_old_user_id;
  update public.comments set removed_by = p_new_user_id where removed_by = p_old_user_id;
  update public.invites  set added_by   = p_new_user_id where added_by   = p_old_user_id;
  update public.moderation_actions set actor_id     = p_new_user_id where actor_id     = p_old_user_id;
  update public.notifications      set actor_id     = p_new_user_id where actor_id     = p_old_user_id;
  update public.notifications      set recipient_id = p_new_user_id where recipient_id = p_old_user_id;

  -- ── Retire the old account. ────────────────────────────────────────────────
  delete from public.authjs_sessions where "userId" = p_old_user_id;
  delete from public.authjs_accounts where "userId" = p_old_user_id;
  delete from public.authjs_users    where id = p_old_user_id;
  -- profiles.id → auth.users(id) on delete cascade; deleting the profile row and
  -- (separately) the authjs_users row fully removes the old identity.
  delete from public.profiles where id = p_old_user_id;

  return true;
end;
$$;

-- Callable by the service role only. Postgres grants EXECUTE to PUBLIC on new
-- functions by default; revoke it so anon / authenticated (the public anon key)
-- can never invoke this destructive merge. The server action runs under the
-- service-role key, which is unaffected by the PUBLIC revoke.
revoke all on function public.merge_user_accounts(text, text) from public, anon, authenticated;
