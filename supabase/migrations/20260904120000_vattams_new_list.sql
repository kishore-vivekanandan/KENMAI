-- =====================================================================
-- Vattam list migration: replace the original 10 circles with the new
-- curated list, and add a per-Vattam `topics` catalogue.
--
-- Why: the original circles mixed narrow hobbies (Running, Painting) with
-- broad themes. The new list is 10 higher-level circles, each carrying a
-- curated set of covered topics (later tagged in posts via `##topic`).
--
-- Migration strategy — preserve every existing member & tagged post:
--   * Rename-in-place where an old circle maps 1:1 to a new one (keeps the
--     row id, so vattam_members and post_vattams follow automatically):
--       painting        -> Arts
--       ai               -> Technology
--       reading          -> Books
--       public-speaking  -> Career
--       running          -> Sports
--   * Update-in-place the three survivors (Entrepreneurship, Leadership,
--     Philosophy) with new copy + topics.
--   * True merges (two old circles into one) re-point membership/tags with a
--     UNION, not an overwrite, to avoid violating the uniqueness constraints
--     (vattam_members unique (profile_id, vattam_id); post_vattams PK
--     (post_id, vattam_id)). A naive UPDATE would throw on any user/post that
--     belonged to both:
--       fitness -> Sports (running was already renamed to Sports)
--       finance -> Entrepreneurship
--   * Insert the two circles with no old source: Science, Culture.
--
-- Disclaimers (regulated-advice fine print, see the ToS §3 + VattamDisclaimer):
--   Sports inherits Fitness's medical caveat; Entrepreneurship inherits
--   Finance's investment caveat. All others: null.
--
-- This is column + data work on `vattams` (already RLS-enabled), so no new RLS
-- migration is needed for the column. `post_topics` at the end is a NEW table
-- and DOES get RLS + revoke, per CLAUDE.md §3.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Topics catalogue on each Vattam (owner-seeded via SQL, like vattams)
-- ---------------------------------------------------------------------
alter table public.vattams
  add column if not exists topics text[] not null default '{}';

-- ---------------------------------------------------------------------
-- 2. Rename-in-place (id preserved -> members & post tags follow)
-- ---------------------------------------------------------------------
update public.vattams set
  name        = 'Arts',
  slug        = 'arts',
  description = 'Connect through creativity, artistic expression, and the desire to create and inspire.',
  emoji       = '🎨',
  topics      = array['Painting','Drawing','Photography','Design','Illustration','Sculpture','Creativity','Performing Arts']
where slug = 'painting';

update public.vattams set
  name        = 'Technology',
  slug        = 'technology',
  description = 'Explore technology, emerging ideas, and the people shaping the future.',
  emoji       = '💻',
  topics      = array['AI','Software','Cloud','Data','Web Development','Robotics','Cybersecurity','Emerging Tech']
where slug = 'ai';

update public.vattams set
  name        = 'Books',
  slug        = 'books',
  description = 'Discover great books, exchange ideas, and learn through the experiences and perspectives of others.',
  emoji       = '📚',
  topics      = array['Fiction','Non-fiction','Biography','Philosophy','Business Books','Science','Book Clubs','Writing']
where slug = 'reading';

update public.vattams set
  name        = 'Career',
  slug        = 'career',
  description = 'Share experiences, learn from others, and grow through every stage of your career.',
  emoji       = '📈',
  topics      = array['Career Growth','Job Search','Career Change','Networking','Professional Skills','Remote Work','Workplace','Mentoring']
where slug = 'public-speaking';

update public.vattams set
  name        = 'Sports',
  slug        = 'sports',
  description = 'Connect with people who share your passion for sport, challenge, discipline, and personal growth.',
  emoji       = '⚽',
  topics      = array['Running','Cycling','Football','Tennis','Swimming','Hiking','Climbing','Fitness'],
  disclaimer  = 'Posts here are peer discussion between members — not professional medical, health, or fitness advice. Consult a qualified professional before starting any new exercise, diet, or health regimen.'
where slug = 'running';

-- ---------------------------------------------------------------------
-- 3. Update-in-place the three survivors
-- ---------------------------------------------------------------------
update public.vattams set
  description = 'Connect with people who build, experiment, and turn ideas into something meaningful.',
  topics      = array['Startups','Founders','Business Ideas','Bootstrapping','SaaS','Side Projects','Innovation','Product Building'],
  disclaimer  = 'Posts here are peer discussion between members — not professional financial or investment advice. Nothing shared is a recommendation or solicitation. Consult a qualified adviser before acting on anything you read.'
where slug = 'entrepreneurship';

update public.vattams set
  description = 'Learn from people who lead, inspire, build teams, and create impact.',
  topics      = array['Management','Team Building','Communication','Strategy','Coaching','Decision Making','People Development','Executive Leadership']
where slug = 'leadership';

update public.vattams set
  description = 'Explore ideas, question assumptions, and discover different perspectives on life and society.',
  topics      = array['Stoicism','Existentialism','Ethics','Consciousness','Meaning','Logic','Critical Thinking','Eastern Philosophy']
where slug = 'philosophy';

-- ---------------------------------------------------------------------
-- 4. True merges — union membership & post tags, then drop the source row.
--    Done in a DO block so we can hold the source/target ids in variables.
-- ---------------------------------------------------------------------
do $$
declare
  v_sports        uuid;
  v_fitness       uuid;
  v_entrepreneur  uuid;
  v_finance       uuid;
begin
  select id into v_sports       from public.vattams where slug = 'sports';
  select id into v_fitness      from public.vattams where slug = 'fitness';
  select id into v_entrepreneur from public.vattams where slug = 'entrepreneurship';
  select id into v_finance      from public.vattams where slug = 'finance';

  -- ---- Fitness -> Sports --------------------------------------------
  if v_fitness is not null then
    -- Union the colliding members (already in Sports) first.
    update public.vattam_members s
      set can_help_with = array(select distinct unnest(s.can_help_with || f.can_help_with)),
          availability  = array(select distinct unnest(s.availability  || f.availability)),
          joined_at     = least(s.joined_at, f.joined_at)
      from public.vattam_members f
      where f.vattam_id = v_fitness and s.vattam_id = v_sports
        and f.profile_id = s.profile_id;
    -- Move the non-colliding members over.
    update public.vattam_members m
      set vattam_id = v_sports
      where m.vattam_id = v_fitness
        and not exists (
          select 1 from public.vattam_members s
          where s.profile_id = m.profile_id and s.vattam_id = v_sports
        );
    -- Move non-colliding post tags; colliders are dropped by the cascade below.
    update public.post_vattams pv
      set vattam_id = v_sports
      where pv.vattam_id = v_fitness
        and not exists (
          select 1 from public.post_vattams x
          where x.post_id = pv.post_id and x.vattam_id = v_sports
        );
    -- Delete the source Vattam. Any leftover fitness rows (colliders, whose
    -- Sports equivalent already exists) cascade-delete cleanly.
    delete from public.vattams where id = v_fitness;
  end if;

  -- ---- Finance -> Entrepreneurship ----------------------------------
  if v_finance is not null then
    update public.vattam_members e
      set can_help_with = array(select distinct unnest(e.can_help_with || f.can_help_with)),
          availability  = array(select distinct unnest(e.availability  || f.availability)),
          joined_at     = least(e.joined_at, f.joined_at)
      from public.vattam_members f
      where f.vattam_id = v_finance and e.vattam_id = v_entrepreneur
        and f.profile_id = e.profile_id;
    update public.vattam_members m
      set vattam_id = v_entrepreneur
      where m.vattam_id = v_finance
        and not exists (
          select 1 from public.vattam_members e
          where e.profile_id = m.profile_id and e.vattam_id = v_entrepreneur
        );
    update public.post_vattams pv
      set vattam_id = v_entrepreneur
      where pv.vattam_id = v_finance
        and not exists (
          select 1 from public.post_vattams x
          where x.post_id = pv.post_id and x.vattam_id = v_entrepreneur
        );
    delete from public.vattams where id = v_finance;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. Insert the two circles with no old source
-- ---------------------------------------------------------------------
insert into public.vattams (name, slug, description, emoji, topics) values
  ('Science', 'science',
   'Stay curious, explore how the world works, and learn from scientific thinking and discovery.',
   '🔬',
   array['Physics','Biology','Space','Mathematics','Neuroscience','Nature','Research','Scientific Discovery']),
  ('Culture', 'culture',
   'Discover different cultures, traditions, perspectives, and the experiences that bring people together.',
   '🌍',
   array['Travel','Traditions','Languages','Food','History','Heritage','Cultural Exchange','Global Perspectives'])
on conflict (slug) do nothing;

-- =====================================================================
-- 6. post_topics — which topic(s) a post was tagged with, and the parent
--    Vattam. A `##topic` tag also writes a normal post_vattams row for the
--    parent (done in the app), so the post enters that Vattam's Kalam with
--    no RPC change; post_topics records the specific topic for display and
--    future matching. NEW public table -> RLS + revoke per CLAUDE.md §3.
-- =====================================================================
create table public.post_topics (
  post_id   uuid not null references public.posts   (id) on delete cascade,
  vattam_id uuid not null references public.vattams (id) on delete cascade,
  topic     text not null,
  primary key (post_id, vattam_id, topic)
);

create index post_topics_post_id_idx   on public.post_topics (post_id);
create index post_topics_vattam_id_idx on public.post_topics (vattam_id);

alter table public.post_topics enable row level security;

create policy "Post topics are viewable by everyone"
  on public.post_topics for select using (true);

create policy "Authors can tag topics on their own posts"
  on public.post_topics for insert to authenticated
  with check (
    exists (select 1 from public.posts where id = post_id and author_id = (select auth.uid())::text)
  );

create policy "Authors can remove topics from their own posts"
  on public.post_topics for delete
  using (
    exists (select 1 from public.posts where id = post_id and author_id = (select auth.uid())::text)
  );

revoke all on public.post_topics from anon, authenticated;
