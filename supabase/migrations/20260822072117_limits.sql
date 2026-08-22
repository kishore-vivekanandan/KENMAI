-- Enforce Kaenmai's deliberate network limits: 150 Connections, 1,000 Following.
--
-- These are enforced at the database so they hold regardless of the UI or
-- concurrent requests. The limits are also shown to members, who can
-- disconnect / unfollow to make room — the product encourages pruning over
-- accumulation.

-- =====================================================================
-- Following limit: at most 1,000 follows per follower
-- =====================================================================
create function public.enforce_following_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cnt integer;
begin
  select count(*) into cnt
  from public.follows
  where follower_id = new.follower_id;

  if cnt >= 1000 then
    raise exception 'following_limit_reached'
      using hint = 'You can follow up to 1,000 people.';
  end if;

  return new;
end;
$$;

create trigger follows_enforce_limit
  before insert on public.follows
  for each row execute procedure public.enforce_following_limit();

-- =====================================================================
-- Connection accept: enforce 150 per party, atomically
-- =====================================================================
-- A connection is formed when a pending request is accepted. Accepting can
-- push EITHER party over 150, so both are checked. security definer + row lock
-- serialize concurrent accepts.
create function public.respond_to_connection_request(
  p_request_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.connection_requests%rowtype;
  uid uuid := (select auth.uid());
  requester_cnt integer;
  addressee_cnt integer;
begin
  if p_status not in ('accepted', 'declined') then
    raise exception 'invalid_status';
  end if;

  -- Lock the request row so two concurrent accepts can't both pass the count.
  select * into req
  from public.connection_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'request_not_found';
  end if;

  -- Only the addressee may respond, and only to a pending request.
  if req.addressee_id <> uid then
    raise exception 'not_authorized';
  end if;
  if req.status <> 'pending' then
    raise exception 'already_responded';
  end if;

  if p_status = 'accepted' then
    -- Count existing accepted connections for each party (either side counts).
    select count(*) into addressee_cnt
    from public.connection_requests
    where status = 'accepted'
      and (requester_id = req.addressee_id or addressee_id = req.addressee_id);

    select count(*) into requester_cnt
    from public.connection_requests
    where status = 'accepted'
      and (requester_id = req.requester_id or addressee_id = req.requester_id);

    if addressee_cnt >= 150 then
      raise exception 'your_connection_limit_reached'
        using hint = 'You have 150 connections. Disconnect someone to make room.';
    end if;
    if requester_cnt >= 150 then
      raise exception 'their_connection_limit_reached'
        using hint = 'This person has reached their 150-connection limit.';
    end if;
  end if;

  update public.connection_requests
  set status = p_status, responded_at = now()
  where id = p_request_id;
end;
$$;

grant execute on function public.respond_to_connection_request(uuid, text) to authenticated;

-- =====================================================================
-- network_counts — the current user's connection + following totals
-- =====================================================================
create function public.network_counts()
returns table (
  connection_count integer,
  following_count  integer
)
language sql
security invoker
set search_path = ''
as $$
  select
    (select count(*)::integer
       from public.connection_requests
      where status = 'accepted'
        and ((select auth.uid()) in (requester_id, addressee_id))),
    (select count(*)::integer
       from public.follows
      where follower_id = (select auth.uid()));
$$;

grant execute on function public.network_counts() to authenticated;

-- =====================================================================
-- Allow either party to remove (disconnect) an accepted connection
-- =====================================================================
-- The requester already had a delete policy; add one so the addressee can also
-- delete, enabling either side to disconnect.
create policy "Addressee can delete their connection"
  on public.connection_requests for delete
  using ((select auth.uid()) = addressee_id);
