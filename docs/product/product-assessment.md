# Kaenmai — Product & UX Assessment

*Assessment date: 31 Aug 2026. Stage: pre-launch, admin-curated invite-only alpha.*

## Framing caveat (read first)

This assesses **product design quality and the built experience** against established
UX/product frameworks. It does **not** measure **actual usefulness or value** — that
requires live data the alpha doesn't have yet (retention, activation, engagement, NPS).
Claims are marked **[UNVALIDATED]** where they are hypotheses needing real users.

---

## 1. Core value proposition — the strongest asset

Kaenmai has a sharp, defensible reason to exist: *reconnect through a shared past
affiliation, gated by that affiliation.* Neither LinkedIn (generic) nor an alumni
network (university-only). The affiliation-as-primitive is enforced in the
**architecture** — discovery, Kalam feeds, and matching all hard-gate on shared
affiliation — not just the marketing. Concept is coherent and the build honors it.

**Risk [UNVALIDATED]:** the whole value rests on the assumption that *"shared past
affiliation is a strong enough reason to reconnect and exchange help."* This is the
#1 hypothesis to validate; good design does not prove it.

## 2. Critical UX risk — time-to-value / cold-start

The biggest structural threat. A new user: sign up → age gate → **empty feed,
discovery, Vattams, Kalam**. Value is entirely contingent on network density within
an affiliation. Until a critical mass of co-affiliated people exist, the "aha moment"
**cannot fire**. Retention side is mitigated (network-effect notification), but the
**early-user first session likely feels empty**.

**Recommendation (invite strategy, not code):** invite in **dense affiliation
clusters** (e.g. ~10 people from the same company/era), not scattered individuals —
or the product can't demonstrate its own value.

## 3. Onboarding — thin

Onboarding is currently just the age gate + a passive "Complete your profile" hint.
No guided first-run explaining *what Kaenmai is for* or walking someone to their
first valuable action. Because the concept is **novel**, users lack a mental model —
novel products need *more* onboarding, not less. **[Partially UNVALIDATED.]**

## 4. Interaction design & polish — genuinely strong

Scores well on Nielsen's heuristics + platform conventions:
- **System status** ✅ loading skeletons, Saving/✓ Saved, push + badge sync.
- **Error prevention/recovery** ✅ honest states (browser-blocked push explained;
  graceful empty states).
- **Consistency** ✅ bottom-tab mobile nav, `100dvh`, standalone PWA, one `k-` system.
- **Minimal design** ✅ the anti-Facebook Kalam (people-first, no engagement feed) is
  a principled, rare stance.
- **Match to real world** ⚠️ "Vattam"/"Kalam" are unfamiliar — distinctive brand
  identity (an asset) but a learning cost; glosses help. Deliberate trade-off.

Craft level is high — arguably ahead of the product-maturity stage.

## 5. Scope discipline — a strength

Impressive resistance to feature creep: communities, groups, jobs, recommendation
engine, and invite-a-colleague all deferred. Scope is tight around the core
hypothesis — exactly right for validation stage.

## 6. Biggest product-process weakness — no measurement

There is **no analytics/instrumentation**. No event tracking, no funnel, no way to
see activation/retention/drop-off. 536 tests (strong engineering rigor) but **zero
product telemetry**. For a validation-stage alpha this is the real gap — about to run
the experiment with no instruments to read the result. Reliance on anecdote instead
of data (what % added an affiliation, returned day 2, posted a Kalam Ask, etc.).

*Caveat:* analytics carries its own compliance/consent surface — must be
privacy-respecting (no cookies, no user tracking) to stay consistent with the
deliberately-low-compliance posture. Solvable tension (see the analytics plan).

---

## Scorecard (design-grounded; not user-validated)

| Dimension | Assessment |
|---|---|
| Value-prop clarity | Strong — sharp, defensible wedge |
| Core-loop completeness | Strong — identity→affiliation→discover→connect→Kalam→notify |
| Interaction polish / heuristics | Strong — status feedback, consistency, error handling |
| Scope discipline | Strong — tight around the hypothesis |
| Time-to-value / activation | **Weak** — empty first session until network density exists |
| Onboarding for a novel concept | **Addressed (31 Aug 2026)** — `/onboarding/welcome` first-affiliation step + feed getting-started checklist |
| Measurability (Build-Measure-Learn) | **Addressed (31 Aug 2026)** — privacy-by-design aggregate metrics on `/admin` |
| Actual usefulness / retention | **Unknown** — needs real users |

## The three things that matter most

1. **Cannot yet answer "is it useful?"** and there are no instruments to find out. Add
   privacy-respecting analytics before/as testers are invited, or the alpha teaches
   little.
2. **Invite in dense affiliation clusters** — value can't demonstrate itself to a lone
   early user. Invite-strategy decision, not a build one.
3. **Concept is strong, craft is high** — the risk is *validation*, not quality:
   proving people want affiliation-gated reconnection, and helping a novel concept
   land via better first-run onboarding.

## Suggested next moves (strategy-consistent)

- ~~**Lightweight, privacy-respecting analytics**~~ — ✅ shipped (aggregate `/admin`
  metrics, no cookies/tracking).
- ~~**A guided first-run**~~ — ✅ shipped (`/onboarding/welcome` + feed checklist).
- **Invite in dense affiliation clusters** — the remaining lever is invite *strategy*,
  not code: the product can't demonstrate value to a lone early user.
