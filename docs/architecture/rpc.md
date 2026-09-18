# Key RPCs (PostgreSQL Functions)

All RPCs accept an explicit `p_user_id text` parameter — they no longer use `auth.uid()` since the service role key is used server-side.

| Function | Signature | Purpose |
|----------|-----------|---------|
| `find_or_create_organization` | `(name, kind)` | Atomic org dedup via slug |
| `people_with_shared_affiliations` | `(p_user_id)` | Discovery feed — affiliation-overlap ranked; `value_score` = shared orgs + counted vouches + 5×(matching skills + want_to_learn overlaps) + 3×shared Vattams; returns `matching_skills`, `shared_vattam_names`, `matching_topics` for display |
| `vattam_people` | `(p_vattam_id, p_user_id)` | Vattam members **hard-gated to members the caller shares ≥1 organization with** (inner join on `overlap`; strangers are excluded, not just sorted last — `20260918150000`), ranked by shared orgs → shared Vattam count → vouches; returns `shared_org_names`, `shared_vattam_names`, `here_to_learn`, `want_to_learn` |
| `shared_affiliations` | `(p_user_id, target)` | Shared orgs between two users |
| `feed` | `(p_user_id)` | Posts from self + follows + accepted connections |
| `network_counts` | `(p_user_id)` | Connection + following counts |
| `respond_to_connection_request` | `(p_user_id, p_request_id, p_status)` | Atomic accept with limit enforcement |
| `get_or_create_conversation` | `(p_user_id, p_other_id)` | Find/create DM conversation (connections only) |
| `mark_notifications_read` | `(p_user_id, p_exclude_type?)` | Mark unread notifications read, optionally excluding a type (bell excludes `direct_message`) |
| `mark_conversation_read` | `(p_user_id, p_conversation_id)` | Mark all unread direct_message notifications for a specific conversation read |
| `mark_post_notifications_read` | `(p_user_id, p_post_id)` | Mark the user's unread post_reaction/comment/mention notifications for a post read (comment-typed rows resolved via the comments→post join). Called on post open so the app-icon badge clears. |
| `search_people` | `(p_user_id, query, sort, org_type, org_name)` | Affiliation-gated people search |
| `search_posts` | `(p_user_id, query)` | Tiered post search (own → connections → peers) |
| `search_orgs` | `(p_user_id, query)` | Org search with peer member count |
| `search_org_members` | `(p_user_id, org_id, limit, offset)` | Paginated org member list |
| `vattam_member_counts` | `()` | Member count per vattam |
| `vattam_feed` | `(p_user_id, p_vattam_id)` | The Kalam surface — posts tagged to a Vattam, **hard-gated to authors the caller shares ≥1 affiliation with**, scored by reciprocal intent (Ask↔can-help, Offer↔wants-learn), ordered match → shared-count → recency |
| `kalam_match_recipients` | `(p_author_id, p_vattam_id, p_intent, p_limit)` | Who to notify for a new Kalam Ask/Offer — affiliated members with the reciprocal intent, ranked by shared-affiliation count, capped at p_limit |
