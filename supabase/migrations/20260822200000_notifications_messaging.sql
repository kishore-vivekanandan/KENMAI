-- ============================================================
-- Notifications + Messaging
-- ============================================================

-- ── notifications ────────────────────────────────────────────
create table public.notifications (
  id           uuid        primary key default gen_random_uuid(),
  recipient_id uuid        not null references public.profiles(id) on delete cascade,
  actor_id     uuid        references public.profiles(id) on delete set null,
  type         text        not null check (type in (
                 'follow',
                 'connection_request',
                 'connection_accepted',
                 'post_reaction',
                 'post_comment',
                 'direct_message'
               )),
  entity_id    uuid,
  entity_type  text        check (entity_type in ('post', 'comment', 'connection_request', 'message')),
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);

create index notifications_recipient_created_idx
  on public.notifications(recipient_id, created_at desc);

create index notifications_recipient_unread_idx
  on public.notifications(recipient_id)
  where read_at is null;

alter table public.notifications enable row level security;

create policy "Recipients can view their notifications"
  on public.notifications for select
  using ((select auth.uid()) = recipient_id);

create policy "Recipients can mark notifications read"
  on public.notifications for update
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

-- ── conversations ────────────────────────────────────────────
create table public.conversations (
  id               uuid        primary key default gen_random_uuid(),
  participant_a    uuid        not null references public.profiles(id) on delete cascade,
  participant_b    uuid        not null references public.profiles(id) on delete cascade,
  last_message_at  timestamptz,
  created_at       timestamptz not null default now(),
  constraint conversations_no_self
    check (participant_a <> participant_b)
);

-- Unique index on the canonical pair using expression (least/greatest)
create unique index conversations_unique_pair
  on public.conversations(
    least(participant_a, participant_b),
    greatest(participant_a, participant_b)
  );

create index conversations_participant_a_idx on public.conversations(participant_a);
create index conversations_participant_b_idx on public.conversations(participant_b);

alter table public.conversations enable row level security;

create policy "Participants can view their conversations"
  on public.conversations for select
  using ((select auth.uid()) in (participant_a, participant_b));

create policy "Participants can create conversations"
  on public.conversations for insert
  with check ((select auth.uid()) in (participant_a, participant_b));

-- Canonicalise pair so participant_a is always the smaller uuid
create function public.canonicalize_conversation()
returns trigger language plpgsql set search_path = ''
as $$
declare
  tmp uuid;
begin
  if new.participant_a > new.participant_b then
    tmp              := new.participant_a;
    new.participant_a := new.participant_b;
    new.participant_b := tmp;
  end if;
  return new;
end;
$$;

create trigger conversations_canonicalize
  before insert on public.conversations
  for each row execute procedure public.canonicalize_conversation();

-- ── messages ─────────────────────────────────────────────────
create table public.messages (
  id              uuid        primary key default gen_random_uuid(),
  conversation_id uuid        not null references public.conversations(id) on delete cascade,
  sender_id       uuid        not null references public.profiles(id) on delete cascade,
  body            text        not null check (length(trim(body)) > 0),
  created_at      timestamptz not null default now()
);

create index messages_conversation_created_idx
  on public.messages(conversation_id, created_at asc);

alter table public.messages enable row level security;

create policy "Conversation participants can view messages"
  on public.messages for select
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (select auth.uid()) in (c.participant_a, c.participant_b)
    )
  );

create policy "Sender can insert messages"
  on public.messages for insert
  with check (
    (select auth.uid()) = sender_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (select auth.uid()) in (c.participant_a, c.participant_b)
    )
  );

-- ── trigger: stamp last_message_at ───────────────────────────
create function public.update_conversation_last_message_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  update public.conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_update_last_message_at
  after insert on public.messages
  for each row execute procedure public.update_conversation_last_message_at();

-- ── notification triggers ─────────────────────────────────────

-- follow → notify followee
create function public.notify_on_follow()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications(recipient_id, actor_id, type)
  values (new.followee_id, new.follower_id, 'follow');
  return new;
end;
$$;

create trigger follows_notify
  after insert on public.follows
  for each row execute procedure public.notify_on_follow();

-- connection_request sent → notify addressee
create function public.notify_on_connection_request()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'pending' then
    insert into public.notifications(recipient_id, actor_id, type, entity_id, entity_type)
    values (new.addressee_id, new.requester_id, 'connection_request', new.id, 'connection_request');
  end if;
  return new;
end;
$$;

create trigger connection_requests_notify_new
  after insert on public.connection_requests
  for each row execute procedure public.notify_on_connection_request();

-- connection_request accepted → notify requester
create function public.notify_on_connection_accepted()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.status = 'pending' and new.status = 'accepted' then
    insert into public.notifications(recipient_id, actor_id, type, entity_id, entity_type)
    values (new.requester_id, new.addressee_id, 'connection_accepted', new.id, 'connection_request');
  end if;
  return new;
end;
$$;

create trigger connection_requests_notify_accepted
  after update on public.connection_requests
  for each row execute procedure public.notify_on_connection_accepted();

-- reaction inserted → notify post author (skip self)
create function public.notify_on_reaction()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_author_id uuid;
begin
  select author_id into v_author_id
  from public.posts where id = new.post_id;

  if v_author_id is not null and v_author_id <> new.profile_id then
    insert into public.notifications(recipient_id, actor_id, type, entity_id, entity_type)
    values (v_author_id, new.profile_id, 'post_reaction', new.post_id, 'post');
  end if;
  return new;
end;
$$;

create trigger reactions_notify
  after insert on public.reactions
  for each row execute procedure public.notify_on_reaction();

-- comment inserted → notify post author (skip self)
create function public.notify_on_comment()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_author_id uuid;
begin
  select author_id into v_author_id
  from public.posts where id = new.post_id;

  if v_author_id is not null and v_author_id <> new.author_id then
    insert into public.notifications(recipient_id, actor_id, type, entity_id, entity_type)
    values (v_author_id, new.author_id, 'post_comment', new.id, 'comment');
  end if;
  return new;
end;
$$;

create trigger comments_notify
  after insert on public.comments
  for each row execute procedure public.notify_on_comment();

-- message inserted → notify the other participant
create function public.notify_on_message()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_recipient_id uuid;
begin
  select
    case when participant_a = new.sender_id then participant_b else participant_a end
  into v_recipient_id
  from public.conversations
  where id = new.conversation_id;

  insert into public.notifications(recipient_id, actor_id, type, entity_id, entity_type)
  values (v_recipient_id, new.sender_id, 'direct_message', new.id, 'message');
  return new;
end;
$$;

create trigger messages_notify
  after insert on public.messages
  for each row execute procedure public.notify_on_message();

-- ── helper RPCs ───────────────────────────────────────────────

-- Find or create conversation between current user and another (must be connected)
create function public.get_or_create_conversation(p_other_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id  uuid;
begin
  if v_uid = p_other_id then
    raise exception 'cannot_message_yourself';
  end if;

  if not exists (
    select 1 from public.connection_requests
    where status = 'accepted'
      and (
        (requester_id = v_uid  and addressee_id = p_other_id) or
        (requester_id = p_other_id and addressee_id = v_uid)
      )
  ) then
    raise exception 'not_connected';
  end if;

  insert into public.conversations(participant_a, participant_b)
  values (v_uid, p_other_id)
  on conflict (least(participant_a, participant_b), greatest(participant_a, participant_b)) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id
    from public.conversations
    where least(participant_a, participant_b)    = least(v_uid, p_other_id)
      and greatest(participant_a, participant_b) = greatest(v_uid, p_other_id);
  end if;

  return v_id;
end;
$$;

grant execute on function public.get_or_create_conversation(uuid) to authenticated;

-- Batch-mark all unread notifications as read for the current user
create function public.mark_notifications_read()
returns void
language sql security invoker set search_path = ''
as $$
  update public.notifications
  set read_at = now()
  where recipient_id = (select auth.uid())
    and read_at is null;
$$;

grant execute on function public.mark_notifications_read() to authenticated;
