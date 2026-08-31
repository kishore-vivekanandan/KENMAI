-- Add an optional intent to posts for the Vattam "Kalam" surface.
--
-- A Kalam post declares whether the author is asking for help, offering to
-- help/mentor, or sharing a resource/insight. Intent is per-post (a question is
-- an "ask" regardless of which Vattam(s) it's tagged to), so it lives on posts.
--
-- Nullable: legacy posts and plain main-feed posts have no intent and render
-- unchanged everywhere.

alter table public.posts
  add column intent text
    check (intent is null or intent in ('ask', 'offer', 'share'));
