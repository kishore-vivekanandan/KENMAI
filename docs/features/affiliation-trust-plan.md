# Kaenmai — Affiliation Trust & Verification Plan

**Status: design / brainstorm (not yet built).** Started 4 Sep 2026.
Sized for **public-launch readiness → long-term moat**, not the current
admin-curated alpha (where invite-curation already limits who is in).

This document is the design record for how Kaenmai defends the one asset the whole
product rests on: **the credibility of "you and this person share a real past."**
Read it alongside the "Affiliation trust: grade, don't gate" entry in
[`docs/architecture/decisions.md`](./decisions.md)'s decisions log.

---

## 1. The problem

Affiliations are the product's primitive and its trust model. Today an affiliation
is **self-asserted, unverified free text** (deduped to an `organizations` row):
`affiliations (profile_id, organization_id, role, started_on, ended_on)` — nothing
attests the claim is *true*. A bad actor types "SAP", picks the same org row
everyone else picked, and is now inside the SAP affiliation cluster: listed in
discovery, able to read/post that Vattam's Kalam, able to send connection requests.

The gate is not "can you prove you were at SAP" — it is "did you *type* SAP." That
is a **claim, not a credential.** Because everything downstream (discovery, Kalam,
matching, "you both worked at SAP") inherits the claim, a forged affiliation
**counterfeits trust** rather than stealing data. Counterfeiting is never *solved*,
only made *uneconomical* — the goal is to make a forged affiliation cost more than
it yields, without taxing honest users at signup.

---

## 2. Threat model

### 2.1 Asset

> The credibility of the sentence *"you and this person share a real past."*

### 2.2 Two attacks — do not conflate

1. **Impersonation / false affiliation** — "I was never at SAP but I claim it." Harm
   is **trust**. Silent: a forger looks exactly like a legitimate member. **This is
   the unsolved problem.**
2. **Spam / volume abuse** — flooding regardless of whether the affiliation is real.
   Harm is **noise**. Already **bounded** today: rate limits on the five content
   actions, 150-connection / 1,000-follow caps, block/report, DM+`@`-mention gated to
   *accepted* connections.

### 2.3 Attacker taxonomy — what forging actually buys them *today*

The existing mitigations matter here: DMs and `@`-mentions require an **accepted**
connection, so a forger's active reach is throttled by other people's judgment.

| Attacker | Goal | What forging "SAP" buys today | Harm |
|---|---|---|---|
| **Spammer / scammer** | Reach many to sell/phish | Discovery listing + read/**post** SAP Kalam. Cannot DM/mention until a connection is *accepted*; requests are rate-limited + 150-capped. | Medium — bounded by accept-gate, except Kalam posting |
| **Social engineer (targeted)** | False rapport ("fellow ex-SAP!") to phish/manipulate specific people | Same reach; the **affiliation lie itself is the weapon** — it manufactures the trust that makes a target accept | **High** — the forgery *is* the exploit |
| **Lurker / voyeur** | Read a circle, scrape the graph | Read access to people + Kalam | Low–Medium — blunted by profile-visibility controls |
| **Ban-evader** | Return after suspension under a new identity + re-forge | Full reset; re-enter the same circle | Medium — really an identity problem, but re-forgery is the re-entry |
| **Aspirational / vanity** | Claim a prestigious affiliation they *sort of* have (interviewed at, took a MOOC) | Legitimacy halo | Low — the **gray zone**, and the *most common*. Most bad affiliations aren't malicious, they're fuzzy |

### 2.4 Findings

1. **The most *dangerous* attacker (social engineer) and the most *common* one
   (vanity/gray-zone) need opposite treatments.** The social engineer needs a
   barrier; the vanity claimant needs a *soft signal* (a "confirmed" vs "self-claimed"
   badge) so honest fuzziness isn't punished as fraud.
2. **The accept-gate is the load-bearing existing defense** and is underappreciated.
   The one channel that bypasses it is **Kalam posting** (and the `kalam_match`
   notifications an Offer triggers). **Kalam injection is the top attack vector** —
   the only consent-free write path into a circle.

### 2.5 Three hard constraints any solution must live within

1. **Defunct/old affiliations cannot be verified by any authority.** The company you
   left in 2009, the dissolved team, the community with no admin — no `@company.com`,
   no HR. And *these are Kaenmai's headline use case* ("past affiliation"). **Any
   method that assumes the institution still exists and will vouch fails the
   product's core scenario.** This alone kills "corporate email verification" as a
   *universal* gate.
2. **Verification friction hits hardest at cold-start** — already the #1 *product*
   risk (`docs/product-assessment.md`). A verification wall at signup could kill the
   product before forgery matters.
3. **Identity ≠ affiliation.** OAuth verifies *who you are* (weakly); it says nothing
   about *where you were*. LinkedIn carries both but its employment is itself
   self-asserted — a *stronger claim, still not proof*.

---

## 3. Design: grade, don't gate

The threat model dictates the shape. **Do not gate entry — grade confidence, and let
reach scale with confidence.** Everyone still gets in (cold-start preserved), but the
*dangerous* actions (Kalam posting) cost trust a forger doesn't have.

### 3.1 Two tiers + one hidden capability

The model is deliberately **two visible tiers, not three** (collapsed from an earlier
T0/T1/T2 sketch — 4 Sep 2026). The third tier was conflating two different questions:
*"how trusted is this claim"* and *"can this person confer trust on others."* Those
separate cleanly into a **tier** (what the user sees) and a **capability** (a hidden
boolean). Every affiliation carries a `verification_tier`; every profile carries a
`can_vouch` flag.

**Visible tier — the claim's trust level, shown on the profile:**

| Tier | How earned | Unlocks |
|---|---|---|
| **T0 — Self-claimed** (default) | Self-typed (today's behavior) | Profile display; **read** Kalam; discovery listing marked "self-reported" |
| **T1 — Community-verified** | N members who share the org **vouch** (the organic path), OR **admin-seeded** as a cluster root (§3.4) | Full discovery weight; **post** to that Kalam; "✓ confirmed" badge; higher discovery ranking (§4.5) |

**Hidden capability — `can_vouch` (never shown to the user):**

`can_vouch` governs whether a member's vouch *counts toward another member's
promotion*. It is **not** a third tier and **not** a badge — it is the anchor that
keeps the whole web-of-trust traceable to a human decision (see §3.3). Anyone can
*tap* "confirm"; only an anchored member's tap *counts*. Admin-seeded roots get
`can_vouch = true`; organically-verified (T1) members may earn it under a higher
threshold (§6). Keeping it invisible is a security decision — surfacing it would make
it a status to farm and teach attackers what to game.

> **Vouching is the only organic earn-path.** Domain email and LinkedIn match were
> rejected (§3.4). Admin-seeding is the *bootstrap* that gives each cluster its first
> vouchers; from there the web-of-trust grows peer-to-peer.

Two moves make this fit Kaenmai's specific constraints:

- **Member vouching solves the defunct-institution problem.** No institution needed —
  *other people who share the affiliation attest*. Ex-SAP-2011 can't email anyone,
  but SAP peers already on Kaenmai can confirm. It fits the headline scenario, it
  **compounds** (a verified cluster becomes self-policing), and it is the **moat**: a
  web-of-trust over a shared past is genuinely defensible — LinkedIn can't easily
  replicate mutual attestation of who-was-really-there.
- **Confidence gates the injection channel, not entry.** T0 can *read* Kalam and
  appear in discovery (cold-start preserved), but **posting into a circle's Kalam
  requires T1**. That closes the top attack vector with zero added clicks for honest
  users who only browse.

### 3.2 Same-org is enough to vouch — no time-period overlap required (decided 4 Sep 2026)

A voucher must share the **same organization** as the claim. An earlier sketch also
required their **dates to overlap** the claimed tenure. **That requirement is
removed.**

**Why remove it:** era-overlap is a mature-network rule — affordable only where
density makes qualified vouchers plentiful. In a slowly-growing alpha network it is
self-defeating: it gates the vouch on finding *another already-present member whose
dates overlap yours*, which is exactly the population that barely exists yet. A
verification mechanism that can almost never find an eligible voucher never reaches
ignition, and **a defense that can't reach critical mass provides no defense.**

**What it trades away (recorded so it's revisited deliberately, not rediscovered):**

- It slightly widens the sybil surface — a voucher need only share the *org*, not the
  *era*. But era-overlap was always a *secondary* sybil weight; the **load-bearing**
  defense is **anchoring** (§3.3), which is fully intact. Era-overlap was the cheapest
  of the four defenses to give up.
- It is **reversible and non-destructive.** Era-overlap can return later as an
  optional *ranking weight* ("confirmed by 3 people, 2 of whom overlapped your dates")
  computed if/when density supports it — without ever having *blocked* a vouch. We
  defer a refinement; we lose nothing permanently.

### 3.3 Why vouching isn't just a new forgery surface (sybil defense)

Objection: forgers vouch for each other (sybil ring). Defenses, in order of value:

1. **Anchoring — the load-bearing one.** A vouch counts toward promotion only if the
   voucher's own trust traces back (transitively) to an **admin-seeded root** via
   `can_vouch`. A ring of unanchored forgers vouching each other produces **nothing**
   — their taps are silently de-weighted (no feedback, so they can't tell they're
   being ignored). This is what keeps trust from becoming self-issuing.
2. **N-of-M, not 1.** T1 needs several independent counted vouches, not a single
   friend — so compromising one anchored account doesn't mint forgeries wholesale.
3. **Reputation-staked.** If a vouched-for account is later actioned for forgery, its
   vouchers take a `can_vouch`/confidence hit — casual vouching becomes costly.

(Era-overlap was a fourth, secondary weight — removed in §3.2; it can return as a
ranking signal, not a gate.) This is a PGP-style web-of-trust anchored to admin roots;
its failure modes are known and bounded.

### 3.4 Bootstrap — admin-seeded now, invite-cluster later (decided 4 Sep 2026)

The first verified members of a brand-new cluster have no peer to vouch for them, so
vouching alone can never *start* a cluster — there must be a non-vouch path to seed
the first roots. **Decision: admin-seeded now; invite-cluster seeding later.**

Two candidates were **rejected for concrete reasons** (do not re-litigate):

- **Domain email — rejected.** Not a build problem (Gmail SMTP already sends
  verification mail). It verifies the *wrong population*: proving control of an
  `@company.com` address only works for **current** employees of **still-existing**
  institutions — the exact opposite of Kaenmai's headline case (past/defunct
  affiliations). It would leave the core cohort unverifiable.
- **LinkedIn employment match — rejected.** The current OAuth scopes are
  `openid email profile` — identity only, **no employment history**. Matching
  employment needs LinkedIn's gated/paid partner data APIs, and even then LinkedIn
  employment is itself self-asserted. Two problems stacked; not worth it.

**Chosen path:**

- **Admin-seeded (now).** During alpha, an admin marks a few known-good members per
  priority cluster as verified roots (T1, `can_vouch = true`). They become the
  vouching origin from which the web-of-trust grows to the defunct/old cohort who
  can't verify any other way. Small admin-tool addition on `/admin`.
- **Invite-cluster seeding (future).** `product-assessment.md` already recommends
  inviting in *dense affiliation clusters*; those hand-picked invitees are natural
  roots. This is really the **same mechanism** — a trusted human designates the first
  roots — automated at invite time. Deferred until a member-driven invite flow exists
  (itself deferred; see roadmap "invite-a-colleague").

### 3.5 The gray zone (most common, least malicious)

Vanity/fuzzy claims (interviewed-at, took-a-MOOC) are the *common* case and are not
fraud. **The badge reframes them honestly:** they aren't punished — they simply stay
"self-reported" and unbadged. A target can see the difference, which is precisely
what defuses the social-engineer play (whose whole exploit is manufactured
credibility). No moderation action needed for honest fuzziness.

---

## 4. UX & workflow

**Core principle: vouching must never feel like moderation.** Nobody wakes up wanting
to "verify affiliations." Every vouch rides on top of an action the user is *already*
taking for their own reasons. A standalone "please verify these 5 people" queue is an
explicit non-goal — it would rot like every chore-list feature.

### 4.1 Who sees a vouch prompt

The vouch affordance only appears where it is **credible**: the viewer shares the same
org as the claim (post §3.2, no era-overlap requirement). Everyone who qualifies sees
the same button. `can_vouch` is invisible and does **not** gate the button — it only
governs whether the tap *counts* (§3.3). Participation is universal and open; counting
is selective and hidden.

### 4.2 How `can_vouch` spreads — inheritance rides the vouch, no grant UI (decided 4 Sep 2026)

`can_vouch` (§3.1) spreads by **Option 2: granted, always traceable to an admin root**
— but the UX challenge is that the capability is *invisible*, so there can be no
"grant vouching power" button (that would surface it, make it farmable, and add a
moderation-flavored chore — violating §4's core principle). Resolution: **inheritance
is a hidden consequence of the ordinary vouch, not a separate action.**

When an anchored (`can_vouch`) member vouches for you, that one act does two things:

1. **Visible:** it counts toward your T1 promotion (your badge, the warm notification).
2. **Hidden:** it marks your verification as **root-traceable** — so when you later
   reach T1 *via anchored vouches*, you inherit `can_vouch`, because your trust chain
   provably leads back to an admin root.

Trust and the authority-to-confer-trust travel **on the same edge** (exactly how a
PGP web-of-trust works). So there is **no grant button, no grant screen, nothing new
in the UI** — the two entry points in §4.3 are the entire surface. Inheritance is a
server-side property of the vouch graph.

Lived sequence: admin seeds Priya (root) → Priya accepts a connection from Arun and
ticks "confirm" (to her, welcoming an old colleague) → enough anchored peers confirm
Arun → Arun reaches T1 *and* silently gains `can_vouch` → Arun later confirms Meena
with the same friendly tap, unaware he is "an authority." The capability spreads
exactly as fast as real people confirm real colleagues; every link is a human with a
genuine reason to click; every counted vouch traces edge-by-edge back to the admin
root.

**Optional nudge, deliberately deferred:** on reaching T1 we *could* show "you can now
confirm others you worked with." Leaning **against it initially** — it edges toward
making the capability legible, and legible capabilities get gamed; the ambient prompts
(§4.3B) already invite participation contextually without naming a power. Reversible
product-tuning call; revisit only if vouch participation is too low.

### 4.3 Two entry points

**A. Vouch-on-connect (primary — zero added friction).** Accepting a connection is
already an act of trust, and the app already knows the shared affiliation ("you both
list SAP"). The accept flow gains **one optional, pre-unchecked line**:

```
  Ravi wants to connect.
  ┌─────────────────────────────────────────────┐
  │  You both list SAP.                           │
  │  ☐  I can confirm we were both at SAP         │   ← optional, pre-unchecked
  └─────────────────────────────────────────────┘
        [ Decline ]              [ Accept ]
```

You accept because you want to connect; the checkbox is a by-the-way. Pre-unchecked is
the security value: a forger who cons someone into *accepting* doesn't auto-get a
vouch — the human must make one more small affirmative gesture.

**B. Vouch-from-profile (ambient).** On `/people/[id]`, an affiliation row you share
but haven't vouched shows a quiet affordance — `SAP · 2016–2020 · ✓ You were there
too? Confirm`. One tap = a vouch. Catches people connected *before* the feature
existed. Ambient, never nagging.

### 4.4 What the receiving user experiences (the reframe)

State is shown as quiet, **positive** copy — not a warning:

- T0: `SAP · 2016–2020 · Self-reported` — neutral (no red, no "unverified" scare word).
- T1: `SAP · 2016–2020 · ✓ Confirmed by 3 people`

A vouch fires a warm notification — *"Ravi confirmed you were both at SAP"* — a nice
thing to receive (someone remembers you), fitting the "enduring fellowship" tone. The
verification is **a social-warmth signal disguised as a trust mechanism** — the
opposite of LinkedIn's cold endorsements.

### 4.5 How this feeds ranking (two consumers, one signal)

Discovery today ranks people by **affiliation overlap** (`people_with_shared_
affiliations` / `vattam_people`). Vouching adds an orthogonal axis — **how *real* is
that overlap** — as a **continuous score**: vouch count, weighted by voucher trust
(anchored vs not). Two people claiming SAP 2016–2020 rank identically today; with
vouch data, the one confirmed by 4 anchored peers surfaces above the one with 0.

This is exactly why collapsing to **two display tiers costs nothing**: the badge is
binary (self-reported / confirmed, clearer for *humans*), but the **ranker reads the
raw count** (continuous, richer). A member confirmed by 6 outranks one confirmed by 2
though both wear the same badge. Two consumers, two representations, one piece of data.

**Honest caveat:** the ranking payoff is a *slow build*, not a day-one win — it only
bites once a cluster has vouching density. Early on, most affiliations are T0 and
vouches are a tiebreaker that gains weight as the graph fills (degrading gracefully to
today's overlap-only behavior). The day-one win is purely **defensive** (Kalam-posting
gate + the honest badge); the ranking upside accrues with density.

---

## 5. Sequencing

> **Built 4 Sep 2026 — all 8 slices shipped on `feat/affiliation-trust`.** Slices
> map to commits: schema → admin-seed → vouch action → vouch-on-connect →
> vouch-from-profile → badge → vouch-weighted ranking → Kalam T1 gate. See the
> ARCHITECTURE decisions log entries and the roadmap row.

### Public-launch readiness (Stage 2) — highest leverage first

1. **Admin-seed cluster roots** (§3.4) — a handful of known-good members per priority
   cluster become roots (T1, `can_vouch`). Prerequisite for any vouching to start.
2. **Kalam posting requires T1** — the single highest-leverage defensive change;
   closes the consent-free injection vector (§2.4 finding 2). Meaningful only once (1)
   exists, so members have an organic path to T1.
   - **Built refinement (slice 8):** every post is *technically* a Kalam post (all
     posts carry a mandatory `#`/`##` tag and `vattam_feed` includes them regardless
     of intent — intent only affects ranking). Gating *all* posting would block all
     T0 content, far broader than the plan's threat. So the gate binds to the
     **intent-typed** post (Ask/Offer/Share) — the distinctive Kalam action that
     triggers `kalam_match` notifications to affiliated strangers (the real §2.4
     injection-with-notification vector). Requirement is **≥1 T1 affiliation anywhere**
     (a Vattam has no org, so "T1 for this circle" has nothing to bind to). Behind
     `AFFILIATION_TRUST.KALAM_REQUIRES_T1` — a one-line off switch, no migration, if
     cold-start friction bites. Plain tagged posts stay open to T0.
3. **Vouch-on-connect** (§4.3A) — piggybacks vouching onto an action people already
   take; grows the web-of-trust from the seeded roots.
4. **"Self-reported vs confirmed" badge** (§4.4) — cheap; reframes honesty and defuses
   the social-engineer attack.

### Moat (Stage 3)

- Full web-of-trust: vouch weighting, reputation staking, `can_vouch` earn-threshold.
- Use the confidence graph as a **matching** signal — a densely-vouched affiliation
  cluster is a high-trust mentorship pool. Here affiliation-verification stops being
  defense and becomes the product's defensible core.

---

## 6. Explicitly rejected

- **Document upload / hard verification at signup.** Overkill and actively fights
  Kaenmai's constraints: fails the defunct-institution headline case (§2.5.1), is a
  GDPR liability (storing employment documents → special handling, retention,
  deletion), and taxes cold-start worst (§2.5.2). Graded confidence + member vouching
  gets ~80% of the trust at ~10% of the friction and *fits* the constraints that
  document verification fights.
- **A third "T2" tier.** Collapsed into a hidden `can_vouch` capability (§3.1) — the
  third tier was conflating claim-trust with vouching-authority.
- **Era-overlap as a vouch requirement.** Removed (§3.2) — self-defeating in a
  low-density network; may return as a ranking weight, never as a gate.

---

## 7. Open questions (to resolve before building)

- **~~`can_vouch` earn-threshold~~ — decided 4 Sep 2026 (§4.2).** Option 2: granted,
  always traceable to an admin root. Inheritance rides the ordinary vouch (no grant
  UI) — being vouched by an anchored member makes your own eventual T1 root-traceable,
  so you inherit `can_vouch`. Pure accumulation (Option 3) was rejected as the sybil
  hole. Open sub-detail deferred to build: the exact "optional T1 nudge" (§4.2) A/B
  call.
- **Hard-gate any circles?** Current stance: no — grade, don't gate (T0 can *read*
  Kalam). Revisit only if a circle needs read-privacy a forger shouldn't pierce.
- **Vouch parameters** — **N = 1** for the alpha (lowered from 2 on 4 Sep 2026): the
  network has effectively a single seeded root, so N=2 can never be met and the graph
  never ignites — one anchored vouch promotes T0 → T1. **Revisit and raise (≥2)** once
  multiple independent roots exist, to restore resistance against a single compromised
  root. Stored as a tunable constant next to the network limits; the reputation-stake
  penalty is still a number to tune. **Gate timing:** the "Kalam posting requires T1"
  gate turns on **last**, after seeding + vouching have propagated.
- **Vouching social dynamics** — people vouch for friends; the awkwardness of *not*
  vouching. Pressure-test before vouching becomes load-bearing.
- **Data model** — `verification_tier` on `affiliations`, `can_vouch` on `profiles`; a
  `vouches` table `(voucher_id, subject_affiliation_id, org_id, created_at)` with the
  sybil constraints in §3.3; RLS + `revoke ... from anon, authenticated` per §3 of
  `CLAUDE.md`. Not designed in detail yet.
