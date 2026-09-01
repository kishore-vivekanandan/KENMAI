-- Add an optional per-Vattam disclaimer, shown as fine print on the Vattam
-- detail page only (not on the discovery card, not in the Kalam feed).
--
-- Purpose: circles like Finance and Fitness can attract posts that stray toward
-- regulated advice (investment / medical). The disclaimer makes explicit, in
-- the circle itself, that member posts are peer discussion — not professional
-- advice. The Terms of Service carry the binding version (section 3); this is
-- the in-product surfacing at the point a member is reading the circle.
--
-- Nullable: circles without a disclaimer render unchanged.

alter table public.vattams
  add column disclaimer text;

update public.vattams
  set disclaimer = 'Posts here are peer discussion between members — not professional financial or investment advice. Nothing shared is a recommendation or solicitation. Consult a qualified adviser before acting on anything you read.'
  where slug = 'finance';

update public.vattams
  set disclaimer = 'Posts here are peer discussion between members — not professional medical, health, or fitness advice. Consult a qualified professional before starting any new exercise, diet, or health regimen.'
  where slug = 'fitness';
