-- RLS audit remediation (26 Aug 2026)
-- Fixes all critical and moderate findings from the security audit.
--
-- C-1: Add ::text cast to all policies comparing auth.uid() to text FK columns
-- C-4: Fix notifications policies (recipient_id is text, not uuid)
-- M-2: Prevent self-follows
-- M-4: Remove requester UPDATE policy — requesters can only cancel (DELETE), not change status
-- M-6: Correlate post_vattams subquery to the specific row being modified
-- L-4: Fix comments DELETE to use USING not WITH CHECK

-- ── profiles ─────────────────────────────────────────────────────────────────

drop policy if exists "Users can insert their own profile"  on public.profiles;
drop policy if exists "Users can update their own profile"  on public.profiles;

create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid())::text = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using  ((select auth.uid())::text = id)
  with check ((select auth.uid())::text = id);

-- ── affiliations ──────────────────────────────────────────────────────────────

drop policy if exists "Users can insert their own affiliations" on public.affiliations;
drop policy if exists "Users can update their own affiliations" on public.affiliations;
drop policy if exists "Users can delete their own affiliations" on public.affiliations;

create policy "Users can insert their own affiliations"
  on public.affiliations for insert to authenticated
  with check ((select auth.uid())::text = profile_id);

create policy "Users can update their own affiliations"
  on public.affiliations for update
  using  ((select auth.uid())::text = profile_id)
  with check ((select auth.uid())::text = profile_id);

create policy "Users can delete their own affiliations"
  on public.affiliations for delete
  using ((select auth.uid())::text = profile_id);

-- ── follows ───────────────────────────────────────────────────────────────────
-- M-2: add self-follow prevention; C-1: add ::text cast

drop policy if exists "Users can follow as themselves"      on public.follows;
drop policy if exists "Users can unfollow their own follows" on public.follows;

create policy "Users can follow as themselves"
  on public.follows for insert to authenticated
  with check (
    (select auth.uid())::text = follower_id
    and follower_id <> followee_id
  );

create policy "Users can unfollow their own follows"
  on public.follows for delete
  using ((select auth.uid())::text = follower_id);

-- ── connection_requests ───────────────────────────────────────────────────────
-- M-4: drop requester UPDATE policy (privilege escalation — requester could self-accept)
-- C-1: add ::text casts

drop policy if exists "Parties can view their connection requests" on public.connection_requests;
drop policy if exists "Users can send connection requests"         on public.connection_requests;
drop policy if exists "Addressee can respond to a request"         on public.connection_requests;
drop policy if exists "Requester can update their own request"     on public.connection_requests;
drop policy if exists "Requester can delete their own request"     on public.connection_requests;
drop policy if exists "Addressee can delete their connection"      on public.connection_requests;

create policy "Parties can view their connection requests"
  on public.connection_requests for select
  using ((select auth.uid())::text in (requester_id, addressee_id));

create policy "Users can send connection requests"
  on public.connection_requests for insert to authenticated
  with check (
    (select auth.uid())::text = requester_id
    and requester_id <> addressee_id
  );

-- Only the addressee can change status (accept/decline) — requester cannot self-accept
create policy "Addressee can respond to a request"
  on public.connection_requests for update
  using  ((select auth.uid())::text = addressee_id)
  with check ((select auth.uid())::text = addressee_id);

create policy "Requester can delete their own request"
  on public.connection_requests for delete
  using ((select auth.uid())::text = requester_id);

create policy "Addressee can delete their connection"
  on public.connection_requests for delete
  using ((select auth.uid())::text = addressee_id);

-- ── posts ─────────────────────────────────────────────────────────────────────

drop policy if exists "Users can create their own posts" on public.posts;
drop policy if exists "Users can update their own posts" on public.posts;
drop policy if exists "Users can delete their own posts" on public.posts;

create policy "Users can create their own posts"
  on public.posts for insert to authenticated
  with check ((select auth.uid())::text = author_id);

create policy "Users can update their own posts"
  on public.posts for update
  using  ((select auth.uid())::text = author_id)
  with check ((select auth.uid())::text = author_id);

create policy "Users can delete their own posts"
  on public.posts for delete
  using ((select auth.uid())::text = author_id);

-- ── comments ─────────────────────────────────────────────────────────────────
-- L-4: DELETE must use USING not WITH CHECK; C-1: add ::text cast

drop policy if exists "Users can create their own comments" on public.comments;
drop policy if exists "Users can delete their own comments" on public.comments;

create policy "Users can create their own comments"
  on public.comments for insert to authenticated
  with check ((select auth.uid())::text = author_id);

create policy "Users can delete their own comments"
  on public.comments for delete
  using ((select auth.uid())::text = author_id);

-- ── reactions ─────────────────────────────────────────────────────────────────

drop policy if exists "Users can create their own reactions" on public.reactions;
drop policy if exists "Users can update their own reactions" on public.reactions;
drop policy if exists "Users can delete their own reactions" on public.reactions;

create policy "Users can create their own reactions"
  on public.reactions for insert to authenticated
  with check ((select auth.uid())::text = profile_id);

create policy "Users can update their own reactions"
  on public.reactions for update
  using  ((select auth.uid())::text = profile_id)
  with check ((select auth.uid())::text = profile_id);

create policy "Users can delete their own reactions"
  on public.reactions for delete
  using ((select auth.uid())::text = profile_id);

-- ── notifications ─────────────────────────────────────────────────────────────
-- C-4: recipient_id is text — add ::text cast

drop policy if exists "Recipients can view their notifications"       on public.notifications;
drop policy if exists "Recipients can mark notifications read"        on public.notifications;

create policy "Recipients can view their notifications"
  on public.notifications for select
  using ((select auth.uid())::text = recipient_id);

create policy "Recipients can mark notifications read"
  on public.notifications for update
  using  ((select auth.uid())::text = recipient_id)
  with check ((select auth.uid())::text = recipient_id);

-- ── post_vattams ──────────────────────────────────────────────────────────────
-- M-6: correlate subquery to the specific row's post_id (was checking any post by user)

drop policy if exists "Authors can tag their own posts"              on public.post_vattams;
drop policy if exists "Authors can remove tags from their own posts" on public.post_vattams;

create policy "Authors can tag their own posts"
  on public.post_vattams for insert to authenticated
  with check (
    exists (
      select 1 from public.posts
      where id = post_vattams.post_id
        and author_id = (select auth.uid())::text
    )
  );

create policy "Authors can remove tags from their own posts"
  on public.post_vattams for delete
  using (
    exists (
      select 1 from public.posts
      where id = post_vattams.post_id
        and author_id = (select auth.uid())::text
    )
  );
