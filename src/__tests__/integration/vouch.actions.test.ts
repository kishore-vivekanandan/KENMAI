/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { vouchForAffiliation } from "@/features/affiliations/vouch-actions";
import { AFFILIATION_TRUST } from "@/lib/constants";

const N = AFFILIATION_TRUST.VOUCHES_FOR_T1;

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { auth } from "@/auth";

// The vouch action makes several distinct calls on the client:
//   from("vouches") .select(head count) .eq .eq           -> rate-limit count
//   from("affiliations").select().eq().maybeSingle()       -> subject claim
//   from("affiliations").select().eq().eq().maybeSingle()  -> caller's shared org
//   from("profiles").select("can_vouch").eq().maybeSingle()-> voucher can_vouch
//   from("vouches").insert()                               -> record vouch
//   from("notifications").insert()                         -> notify subject
//   from("vouches").select(head count).eq().eq()           -> promotion count
//   from("affiliations").update().eq()                     -> promote to T1
//   from("profiles").update().eq()                         -> grant can_vouch
//
// We model this with a per-table router. maybeSingle() returns values from a
// queue keyed by the "intent" the caller set; count queries read `countValue`.

const ADMIN_VOUCHER = "voucher-anchored";

let subjectRow: any;
let sharedOrgRow: any;
let voucherRow: any;
let rateLimitCount = 0; // vouches by caller in window
let promotionCount = 0; // counted vouches after insert
let insertResult: any = { error: null };

const affUpdate = vi.fn();
const profUpdate = vi.fn();
const vouchInsert = vi.fn();
const notifInsert = vi.fn();

function makeClient() {
  return {
    from(table: string) {
      if (table === "affiliations") return affiliationsTable();
      if (table === "profiles") return profilesTable();
      if (table === "vouches") return vouchesTable();
      if (table === "notifications") return { insert: notifInsert };
      return {};
    },
  } as any;
}

function affiliationsTable() {
  // Two shapes: .select().eq().maybeSingle() (subject) and
  // .select().eq().eq().maybeSingle() (shared org). Distinguish by eq count.
  let eqCount = 0;
  const chain: any = {
    select: () => chain,
    update: (v: any) => {
      affUpdate(v);
      return { eq: () => Promise.resolve({ error: null }) };
    },
    eq: () => {
      eqCount++;
      return chain;
    },
    maybeSingle: () =>
      eqCount >= 2 ? Promise.resolve(sharedOrgRow) : Promise.resolve(subjectRow),
  };
  return chain;
}

function profilesTable() {
  const chain: any = {
    select: () => chain,
    update: (v: any) => {
      profUpdate(v);
      return { eq: () => Promise.resolve({ error: null }) };
    },
    eq: () => chain,
    maybeSingle: () => Promise.resolve(voucherRow),
  };
  return chain;
}

function vouchesTable() {
  // Head-count select (rate limit, then promotion count) vs insert.
  let call = 0;
  const chain: any = {
    select: () => chain,
    insert: (v: any) => {
      vouchInsert(v);
      return Promise.resolve(insertResult);
    },
    eq: () => chain,
    gte: () => Promise.resolve({ count: rateLimitCount, error: null }),
    // The promotion count ends in .eq().eq() (no gte); make the chain thenable
    // so `await ...eq().eq()` resolves to the promotion count.
    then: (onF: any) => {
      call++;
      return Promise.resolve({ count: promotionCount, error: null }).then(onF);
    },
  };
  return chain;
}

vi.mock("@/lib/supabase/server", () => ({ createClient: () => makeClient() }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: ADMIN_VOUCHER } } as any);
  subjectRow = {
    data: { id: "aff-1", profile_id: "subject-1", organization_id: "org-1", verification_tier: "T0" },
    error: null,
  };
  sharedOrgRow = { data: { id: "my-aff" }, error: null };
  voucherRow = { data: { can_vouch: true }, error: null };
  rateLimitCount = 0;
  promotionCount = N - 1; // below threshold by default
  insertResult = { error: null };
});

describe("vouchForAffiliation", () => {
  it("requires sign-in", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    expect(await vouchForAffiliation("aff-1")).toEqual({ error: "You must be signed in." });
  });

  it("rejects vouching for your own affiliation", async () => {
    subjectRow = { data: { id: "aff-1", profile_id: ADMIN_VOUCHER, organization_id: "org-1", verification_tier: "T0" }, error: null };
    expect(await vouchForAffiliation("aff-1")).toEqual({ error: "You can't vouch for your own affiliation." });
    expect(vouchInsert).not.toHaveBeenCalled();
  });

  it("rejects when the affiliation doesn't exist", async () => {
    subjectRow = { data: null, error: null };
    expect(await vouchForAffiliation("aff-1")).toEqual({ error: "That affiliation no longer exists." });
  });

  it("rejects when the caller doesn't share the organization", async () => {
    sharedOrgRow = { data: null, error: null };
    expect(await vouchForAffiliation("aff-1")).toEqual({ error: "You can only confirm an organization you share." });
    expect(vouchInsert).not.toHaveBeenCalled();
  });

  it("records an anchored vouch with counts=true and notifies the subject", async () => {
    expect(await vouchForAffiliation("aff-1")).toEqual({ error: null });
    expect(vouchInsert).toHaveBeenCalledWith(
      expect.objectContaining({ voucher_id: ADMIN_VOUCHER, subject_affiliation_id: "aff-1", counts: true }),
    );
    expect(notifInsert).toHaveBeenCalledWith(
      expect.objectContaining({ recipient_id: "subject-1", type: "affiliation_vouched" }),
    );
  });

  it("records an unanchored vouch with counts=false (not counted)", async () => {
    voucherRow = { data: { can_vouch: false }, error: null };
    expect(await vouchForAffiliation("aff-1")).toEqual({ error: null });
    expect(vouchInsert).toHaveBeenCalledWith(expect.objectContaining({ counts: false }));
  });

  it("does NOT promote below the threshold", async () => {
    promotionCount = N - 1;
    await vouchForAffiliation("aff-1");
    expect(affUpdate).not.toHaveBeenCalled();
    expect(profUpdate).not.toHaveBeenCalled();
  });

  it("promotes to T1 and grants the subject can_vouch at the threshold", async () => {
    promotionCount = N;
    await vouchForAffiliation("aff-1");
    expect(affUpdate).toHaveBeenCalledWith({ verification_tier: "T1" });
    expect(profUpdate).toHaveBeenCalledWith({ can_vouch: true });
  });

  it("does not re-promote an already-T1 affiliation", async () => {
    subjectRow = { data: { id: "aff-1", profile_id: "subject-1", organization_id: "org-1", verification_tier: "T1" }, error: null };
    promotionCount = N + 3;
    await vouchForAffiliation("aff-1");
    expect(affUpdate).not.toHaveBeenCalled();
  });

  it("treats a duplicate vouch (23505) as a no-op success", async () => {
    insertResult = { error: { code: "23505", message: "duplicate key" } };
    expect(await vouchForAffiliation("aff-1")).toEqual({ error: null });
    expect(notifInsert).not.toHaveBeenCalled();
  });

  it("blocks when rate-limited", async () => {
    rateLimitCount = 999;
    const result = await vouchForAffiliation("aff-1");
    expect(result).not.toEqual({ error: null });
    expect(vouchInsert).not.toHaveBeenCalled();
  });
});