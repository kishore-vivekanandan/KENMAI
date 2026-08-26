-- Reports table for in-app content/user reporting.

create table public.reports (
  id           uuid        primary key default gen_random_uuid(),
  reporter_id  text        not null references public.profiles(id) on delete cascade,
  target_type  text        not null check (target_type in ('post', 'comment', 'user')),
  target_id    text        not null,
  reason       text        not null check (reason in ('spam', 'harassment', 'misinformation', 'inappropriate', 'other')),
  details      text,
  status       text        not null default 'pending'
                           check (status in ('pending', 'reviewed', 'actioned', 'dismissed')),
  created_at   timestamptz not null default now()
);

-- One report per reporter per target
create unique index reports_unique_reporter_target
  on public.reports (reporter_id, target_id);

create index reports_status_created_idx
  on public.reports (status, created_at desc);

alter table public.reports enable row level security;

-- Reporters can insert their own reports
create policy "Users can submit reports"
  on public.reports for insert to authenticated
  with check ((select auth.uid())::text = reporter_id);

-- Reporters can view their own reports
create policy "Users can view their own reports"
  on public.reports for select
  using ((select auth.uid())::text = reporter_id);

-- No client-side updates or deletes (admin only via service role)
