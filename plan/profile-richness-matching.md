# Plan: Profile Richness for Matching

## Overview
The goal is to evolve the discovery experience from simple "shared affiliation" matching to "value-based" matching. We want users to immediately understand *why* a specific person in their network is a valuable connection, leveraging the "can help with" and "want to learn" signals.

## 1. Audit of Value Signals
The following data points will be leveraged:
- `profiles`: `headline`, `bio` (General context).
- `profile_skills`: `skills` (what they know), `interests` (what they want to know).
- `vattam_members`: Active intent signals related to specific laest (communities/clusters).

## 2. Implementation Phases

### Phase A: UI Surface Area (The "Scent of Value")
Make value signals glanceable without requiring a full profile click.
- **Enhanced User Cards:** 
    - Add "Top Skills" tags to discovery cards.
    - Highlight "Can Help With" signals prominently.
- **Contextual Matching:** 
    - In laest-based feeds (Kalam), visually highlight users whose skills match the laest's topic.
- **Profile Header:** 
    - Optimize the layout of the `profile_skills` section for better readability.

### Phase B: Discovery Engine Weighting (The "Smarter Match")
Improve the ranking of discovered users.
- **Smarter Ranking Implemented (2026-09-15):**
    - Modified `people_with_shared_affiliations` RPC to include a `value_score`.
    - Score = `shared_count + shared_vouches + (skill_match_count * 5)`.
    - Added `matching_skills` to the return type for UI highlighting.
    - **Correction (2026-09-15):** the first cut (`20260915141711`) dropped the
      `shared_vouches` column and an `as SharedPerson[]` cast hid it from `tsc`,
      silently disabling vouch-weighted ranking. Restored in
      `20260915160000_discovery_ranking_restore_vouches.sql`, which also deduped
      skills (`array_agg(distinct …)`) and made interest/skill matching
      case-insensitive. See the decisions log.
- **Topic-Aware Discovery:** When searching for laest, prioritize users who are tagged as experts or have listed the relevant topic in their `profile_skills`.

### Phase C: Interaction Triggers (The "Conversion")
Reduce friction for the first message.
- **Smarter Connect Prompts:** Implement suggested ice-breakers based on the match (e.g., *"I saw you're an expert in [Skill], I'd love to chat about [Topic]."*).

## 3. Execution Log (Action History)

### 2026-09-15: Discovery Engine Enhancement
- **Analysis:** Analyzed `people_with_shared_affiliations` and `vattam_people` RPCs. Identified that ranking was based solely on shared affiliation count, ignoring skill/interest overlap.
- **Database Migration:** 
    - Created and applied `20260915141711_discovery_smarter_ranking.sql`.
    - Implemented intersection logic between caller's `interests` and candidate's `skills`.
    - Introduced `value_score` and `matching_skills` to the RPC return table.
    - **Fix:** Resolved a SQL operator error (`text = text[]`) by using `unnest(interests)` in the `ANY` clause.
- **Type Sync:** Ran `npm run gen:types` to update `src/lib/database.types.ts`.
- **Integration Testing:** 
    - Created `src/__tests__/integration/discovery.queries.test.ts`.
    - Verified that the `getPeopleWithSharedPast` query correctly resolves the laest RPC shape and values.
- **Type Definition Update:** Updated `SharedPerson` in `src/lib/types/discovery.ts` to include `matching_skills` and `value_score`.

### 2026-09-16: UI Surface Area Implementation (Phase A)
- **Skill Highlighting:** Created `SkillChip` component to visually differentiate value-based matches from affiliation chips.
- **Match Indicator:** Implemented `MatchBadge` (gold/amber spark icon). It takes explicit `show`/`label` props so each surface states its own signal: discovery cards gate on `matching_skills.length > 0` ("Their skills align with your interests"); the Kalam feed gates on reciprocal-intent `match_score >= 10` ("Their intent matches yours").
- **Discovery Feed Integration:** `PersonCard` leads with `matching_skills` and shows the `MatchBadge`. **Note (2026-09-15):** `PersonCard` and `getPeopleWithSharedPast` are not yet wired to a live route (the discovery page renders `VattamPersonCard`) — this Phase A card is built but not surfaced. Wiring is pending.
- **Kalam Feed Integration:** Updated `KalamPostCard` to display the `MatchBadge`, bringing "Scent of Value" to the vattam-based feeds.
- **Profile Page Optimization:** Integrated `SkillChip` into the person profile's "Interests & Skills" section for consistent visual language.

## 4. Success Metrics
- **Connection Rate:** Increase in the % of discovered users who send a connection request.
- **Conversation Quality:** Increase in messages that reference specific skills or laest.

## 5. Technical Constraints
- **Performance:** Ranking modifications must not introduce significant latency to the discovery RPCs.
- **Privacy:** Ensure and maintain the laest "no browser-to-supabase" rule.
- **Type Safety:** All changes to RPC return types must be reflected in `src/lib/database.types.ts`.