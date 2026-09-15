// Kaenmai's deliberate network limits. Kept here so the enforced numbers and
// the copy in the Terms / About pages stay in sync. If these change, update the
// database enforcement (respond_to_connection_request, enforce_following_limit)
// and the legal/about copy too.
import type { Database } from "@/lib/database.types";

export const CONNECTION_LIMIT = 150;
export const FOLLOWING_LIMIT = 1000;

// Affiliation trust ("grade, don't gate" — see docs/affiliation-trust-plan.md).
// VOUCHES_FOR_T1 is how many *anchored* (can_vouch) vouches promote an
// affiliation from T0 (self-claimed) to T1 (community-verified).
//
// N=1 for the alpha (lowered from 2 on 4 Sep 2026): the network effectively has
// a single seeded root, so N=2 can never be met — the verification system would
// never ignite. At alpha scale the admin *is* the root, so one anchored vouch
// promoting is the right trade-off. REVISIT and raise (>=2) as the network grows
// and multiple independent roots exist, to restore resistance against a single
// compromised root. See the plan's §3.2/§3.3 and the decisions-log entry.
export const AFFILIATION_TRUST = {
  VOUCHES_FOR_T1: 1,
  // Gate the Kalam injection vector: posting an intent-typed Kalam post
  // (Ask/Offer/Share — the one that notifies affiliated strangers via
  // kalam_match) requires the author to have >= 1 T1 (community-verified)
  // affiliation. Plain tagged posts are unaffected. This is the "grade, don't
  // gate" enforcement point (plan section 5, slice 8). A single flag so it can
  // be flipped off in one line (no migration) if cold-start friction bites:
  // until roots are seeded and vouching propagates, T0-only members can't post
  // Ask/Offer/Share.
  KALAM_REQUIRES_T1: true,
} as const;

// Per-user anti-spam rate limits, enforced in the server actions via
// checkRateLimit() (src/lib/rate-limit.ts) by counting the caller's own recent
// rows in a sliding window. These throttle *velocity* — distinct from the
// CONNECTION/FOLLOWING caps above, which limit *totals*. Numbers are generous
// for real use, tight against scripted floods. Keep the `label` copy in sync
// with the user-facing message in rate-limit.ts.
export type RateLimitConfig = {
  table: keyof Database["public"]["Tables"];
  ownerColumn: string;
  windowSeconds: number;
  max: number;
  label: string;
};

export const RATE_LIMITS = {
  createPost:            { table: "posts",               ownerColumn: "author_id",    windowSeconds: 3600, max: 30, label: "posts" },
  addComment:            { table: "comments",            ownerColumn: "author_id",    windowSeconds: 60,   max: 20, label: "comments" },
  sendMessage:           { table: "messages",            ownerColumn: "sender_id",    windowSeconds: 60,   max: 30, label: "messages" },
  sendConnectionRequest: { table: "connection_requests", ownerColumn: "requester_id", windowSeconds: 3600, max: 40, label: "connection requests" },
  submitReport:          { table: "reports",             ownerColumn: "reporter_id",  windowSeconds: 3600, max: 30, label: "reports" },
  vouch:                 { table: "vouches",              ownerColumn: "voucher_id",   windowSeconds: 3600, max: 50, label: "vouches" },
  submitRecovery:        { table: "recovery_requests",   ownerColumn: "requested_email", windowSeconds: 86400, max: 3, label: "recovery requests" },
  submitAppeal:           { table: "appeals",             ownerColumn: "requester_email", windowSeconds: 86400, max: 2, label: "appeals" },
} as const satisfies Record<string, RateLimitConfig>;

