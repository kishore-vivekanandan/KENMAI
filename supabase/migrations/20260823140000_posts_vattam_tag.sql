-- Add optional vattam_id to posts so authors can tag a post to a topic circle.
alter table public.posts
  add column vattam_id uuid references public.vattams (id) on delete set null;

create index posts_vattam_id_idx on public.posts (vattam_id);
