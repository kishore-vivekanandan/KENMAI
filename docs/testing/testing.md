# Testing Strategy

Kaenmai uses **Vitest** + **React Testing Library (RTL)** for testing. All tests are mocked to avoid external dependencies.

## Test Types
- **Unit tests**: For utility functions (e.g., `src/lib/utils.ts`)
- **Integration tests**: For API routes (`src/api/*`), server actions, and database interactions
- **Component tests**: For UI logic (`src/features/*`)

## Mocking
- **Supabase**: Use the 'thenable-self' pattern (see `src/lib/supabase/server.ts`)
- **Database**: Mock `npm run gen:types` output
- **Web Push**: Mock `web-push` library

## Test Directories
- `src/__tests__/unit/` - Unit tests
- `src/__tests__/integration/` - Integration tests
- `src/__tests__/components/` - UI tests

## Running Tests
```bash
npm test
```

## Pre-Commit
- `pre-push` hook runs `npm test` + `npm run check:types-fresh` (best-effort)

---

# Writing tests that pass for the right reason — a field guide

This section is deliberately hands-on. It's written from a real cleanup pass over
tests in this repo, where the suite was "green" for features that didn't even
compile. Each rule below maps to a mistake that actually shipped here. Read it
before you write a test against a server action, a query, or the Supabase client.

## The one idea that fixes 80% of the mistakes: **model the exact call chain**

Almost every broken test in this repo broke for the same reason: the mock modeled
a call chain the code doesn't make, or *didn't* model one the code *does* make. The
Supabase client is a fluent builder — `supabase.from(t).select(c).eq(a,b).gte(...)`
— and a mock only works if it exposes **every method the code calls, in the order
it calls them, terminating where the code awaits.**

So before writing the mock, **open the function under test and read its Supabase
chains literally.** Write them down:

```
checkRateLimit:   from(table).select("id",{count,head}).eq(col,id).gte("created_at", iso)   → { count, error }
submitAppeal:     from("appeals").insert({...}).select()                                     → { data, error }
removePost:       from("posts").select("author_id").eq("id",id).single()                     → { data }
                  from("posts").update({...}).eq("id",id)                                    → { error }
```

Your mock must provide a terminal for **each distinct ending** (`.gte()`,
`.select()`, `.single()`, the awaited `.eq()`), and each terminal must return the
shape that ending actually reads (`{ count }` vs `{ data, error }`). If you skip
one, you get `TypeError: supabase.from(...).select(...).eq(...).gte is not a
function` — which is exactly the failure that a rushed mock produces.

### Mistake 1 — mocking the happy path but not the guard chains that run first

A server action rarely does one query. `submitAppealRequest` calls
`checkRateLimit` **before** the insert, and the rate-limit check ends on `.gte()`
reading `{ count }`. A mock that only handles the insert's `.select()` blows up on
`.gte()` before the test ever reaches the assertion. **Trace the whole function,
not just the line you care about.** Pre-flight checks (rate limits, auth lookups,
existence checks) are part of the chain.

### Mistake 2 — a mock chain that doesn't match the real query (the dead `.is()`)

One `getPostsByUser` mock modeled `select().eq().is().order()`, but the real query
is `select().eq().order()` — it filters removed posts **in JavaScript**, not with
`.is("removed_at", null)`. The mock passed anyway by luck (a shared fallback object
had every method), and stayed a latent trap: the moment the surrounding tests
shifted, the fake `.is()` step desynced and five tests failed at once. **The mock
chain must mirror the real chain exactly — no invented steps.** If you're adding a
step "just in case," you don't understand the code yet; go read it.

### Mistake 3 — asserting on a method that isn't a spy

`expect(self.from).toHaveBeenCalledWith("appeals")` fails if `self.from` is a plain
arrow function. In the thenable-self mock, chain methods are often `() => self`.
If you want to assert a call, that method must be a `vi.fn()`:

```ts
for (const m of ["from", "eq", "insert"]) self[m] = vi.fn().mockReturnValue(self);
```

Decide up front which calls you'll assert on and make *those* spies. Don't assert
on a call you didn't instrument.

## The thenable-self pattern, explained (don't cargo-cult it)

The reason a single `self` object works as a Supabase mock: every builder method
returns `self`, and `self` is *also* a thenable (`self.then` resolves to a result).
So `await from(t).select(c).eq(a,b)` walks the chain and then awaits `self`, which
resolves to whatever `self.then` yields. Terminal methods that return a *different*
shape (`.single()`, `.maybeSingle()`, a counted `.select(...,{count})`) are
overridden to return their own promise.

```ts
const self: any = {};
function wire() {
  for (const m of ["from", "select", "eq", "is", "order", "in"]) self[m] = () => self;
  self.single = () => Promise.resolve(singleResult);        // terminal: { data }
  self.then = (r, j) => Promise.resolve(mutationResult).then(r, j); // awaited chain: { error } / { data, error }
}
wire();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));
beforeEach(() => { vi.clearAllMocks(); wire(); /* reset the *Result vars here */ });
```

Two non-negotiables people miss:
- **Re-`wire()` in `beforeEach`.** `vi.clearAllMocks()` resets spy call history but
  the `self` object persists across tests; if one test reassigns `self.insert`, the
  next inherits it. Re-wiring gives every test a clean chain. Reset your
  `mutationResult`/`singleResult`/`countResult` module vars there too.
- **Route side-tables through their own spies.** When the code writes to more than
  one table (e.g. `posts` update **and** a `notifications` insert **and** a
  `moderation_actions` audit insert), a single thenable can't distinguish them.
  Branch in `from()`:
  ```ts
  self.from = (table) => {
    if (table === "notifications") return { insert: notifyInsert };  // dedicated spy
    if (table === "moderation_actions") return { insert: logInsert };
    return self;                                                     // everything else stays on the chain
  };
  ```
  This is how you assert "the author was notified with `type: content_removed`"
  without the notification insert colliding with the main mutation.

## When the code changes, the mock is part of the code

The biggest lesson from this repo: a feature added an author lookup
(`.select("author_id").eq("id", id).single()`) and a notification insert to
`removePostAsAdmin`. The **existing** moderation tests had no `.single()` on their
mock and no `notifications` branch — so they broke. Whoever adds behavior to a
server action **owns updating its test's mock in the same change.** A red suite
after a feature edit is not "flaky" and not someone else's problem; it's the mock
telling you the call chain changed. Fix it, and add an assertion for the new
behavior while you're there.

## Vitest / RTL specifics that bite here

- **`vi.mock` is hoisted.** Calls to `vi.mock(...)` run before imports regardless of
  where you write them. To reference a spy inside the factory, create it with
  `vi.hoisted`: `const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }))`.
- **Mock `next/cache`.** Server actions call `revalidatePath`; unmocked it throws
  outside a request scope. `vi.mock("next/cache", () => ({ revalidatePath }))`.
- **Mock `@/auth` and set `KAENMAI_ADMIN_PROFILE_ID`.** Admin actions gate on
  `auth()` + `isAdmin()`. Set `vi.mocked(auth).mockResolvedValue({ user: { id: ADMIN_ID }})`
  and `process.env.KAENMAI_ADMIN_PROFILE_ID = ADMIN_ID` in `beforeEach`. Every admin
  action deserves an **"Unauthorized for a non-admin"** test (`mockResolvedValueOnce`
  a different id) — this catches a missing guard, which is a real bug class here.
- **Server components take `searchParams`/`props` — render them directly.** The
  appeal page is a client component reading `searchParams`; test pre-fill by
  `render(<Page searchParams={{ type: "post", id: "x" }} />)` and reading the
  rendered `defaultValue`. Query `<select>` with `getByRole("combobox")`.
- **jsdom doesn't reflect the `inert` IDL prop.** Assert `toHaveAttribute("inert")`,
  not `element.inert`.

## The check a green suite does NOT give you: **run `tsc`**

This is the most important rule in this file. **`npm test` passing does not mean the
code compiles.** The Supabase mock returns `any`; it resolves no real column types
and no table types. In this repo an entire feature branch shipped tests-green while
`npx tsc -p tsconfig.json --noEmit` reported ~30 errors — a new DB table missing
from `database.types.ts`, a union member (`NotificationType`) not added to the
`Record<Union, …>` maps that must be exhaustive, a return type missing a field, even
a bare missing `import`. None of it surfaced in Vitest.

**Definition of done for any change touching a server action, query, or type:**
1. `npx tsc -p tsconfig.json --noEmit` is clean.
2. `npm test` is green.
3. New behavior has a test; every bug you fixed has a regression test.

Run them in that order. If `tsc` is red, the tests are green for a lie.

## A quick self-review checklist before you call a test done

- [ ] I read the function and wrote down every Supabase chain and its terminal.
- [ ] The mock exposes exactly those methods, ending where the code awaits.
- [ ] Pre-flight checks (rate limit, auth, existence `.single()`) are mocked, not
      just the happy-path query.
- [ ] Side-table writes (notifications, audit log) route to their own spies.
- [ ] `beforeEach` re-wires the mock and resets result variables.
- [ ] Methods I assert on with `toHaveBeenCalledWith` are `vi.fn()`s.
- [ ] Admin/guarded actions have an Unauthorized test.
- [ ] The test would **fail** if I broke the behavior — I mentally flipped the
      condition and checked the assertion catches it. (A test that can't fail is
      decoration.)
- [ ] `tsc` is clean and `npm test` is green.
