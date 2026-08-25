-- =====================================================================
-- vattams — curated interest circles (app-owner seeded, not user-created)
-- =====================================================================
create table public.vattams (
  id          uuid        primary key default gen_random_uuid(),
  name        text        not null,
  slug        text        not null,
  description text,
  emoji       text,
  created_at  timestamptz not null default now(),
  constraint vattams_slug_unique unique (slug)
);

-- =====================================================================
-- vattam_members — user joins a vattam, declares how they can help
-- =====================================================================
create table public.vattam_members (
  id            uuid        primary key default gen_random_uuid(),
  profile_id    text        not null references public.profiles (id) on delete cascade,
  vattam_id     uuid        not null references public.vattams  (id) on delete cascade,
  can_help_with text[]      not null default '{}',
  -- <@ ensures every element is one of the three allowed values
  availability  text[]      not null default '{}'
                check (availability <@ array['questions','mentorship','coffee_chat']::text[]),
  joined_at     timestamptz not null default now(),
  constraint vattam_members_unique_membership unique (profile_id, vattam_id)
);

create index vattam_members_vattam_id_idx  on public.vattam_members (vattam_id);
create index vattam_members_profile_id_idx on public.vattam_members (profile_id);

-- =====================================================================
-- profile_skills — global free-form skills/interests on the profile
-- 1:1 extension table; profile_id is both PK and FK (mirrors how
-- profiles.id mirrors auth.users.id)
-- =====================================================================
create table public.profile_skills (
  profile_id text        primary key references public.profiles (id) on delete cascade,
  skills     text[]      not null default '{}',
  interests  text[]      not null default '{}',
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.vattams        enable row level security;
alter table public.vattam_members enable row level security;
alter table public.profile_skills enable row level security;

-- vattams: world-readable, no client mutations (seeded by owner via SQL)
create policy "Vattams are viewable by everyone"
  on public.vattams for select
  using (true);

-- vattam_members: world-readable, self-insert/update/delete
create policy "Vattam members are viewable by everyone"
  on public.vattam_members for select
  using (true);

create policy "Users can join vattams as themselves"
  on public.vattam_members for insert
  to authenticated
  with check ((select auth.uid())::text = profile_id);

create policy "Users can update their own vattam membership"
  on public.vattam_members for update
  using  ((select auth.uid())::text = profile_id)
  with check ((select auth.uid())::text = profile_id);

create policy "Users can leave vattams they joined"
  on public.vattam_members for delete
  using ((select auth.uid())::text = profile_id);

-- profile_skills: world-readable, self-writable
create policy "Profile skills are viewable by everyone"
  on public.profile_skills for select
  using (true);

create policy "Users can upsert their own skills"
  on public.profile_skills for insert
  to authenticated
  with check ((select auth.uid())::text = profile_id);

create policy "Users can update their own skills"
  on public.profile_skills for update
  using  ((select auth.uid())::text = profile_id)
  with check ((select auth.uid())::text = profile_id);

-- =====================================================================
-- Seed: initial eight Vattams
-- =====================================================================
insert into public.vattams (name, slug, description, emoji) values
  ('Running',          'running',          'Long runs, races, training plans, and the joy of the open road.',          '🏃'),
  ('Painting',         'painting',         'Oils, watercolours, acrylics — making art and talking about craft.',        '🎨'),
  ('Public Speaking',  'public-speaking',  'From first talks to keynotes: delivery, storytelling, and stage fright.',  '🎤'),
  ('AI',               'ai',               'Machine learning, LLMs, and building things with artificial intelligence.','🤖'),
  ('Reading',          'reading',          'Books, essays, deep reads — and the people who love them.',                 '📚'),
  ('Fitness',          'fitness',          'Strength, movement, health, and showing up consistently.',                  '💪'),
  ('Entrepreneurship', 'entrepreneurship', 'Building companies, finding product-market fit, and the startup journey.', '🚀'),
  ('Leadership',       'leadership',       'Leading teams, growing people, and navigating complexity.',                 '🎯'),
  ('Philosophy',       'philosophy',       'Big questions, timeless ideas, and the examined life.',                    '🧠'),
  ('Finance',          'finance',          'Investing, personal finance, markets, and building wealth.',               '💰');
