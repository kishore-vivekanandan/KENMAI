# Rich Text Posts

Posts support bold, italic, underline, hyperlinks, and bullet/numbered lists via TipTap (headless ProseMirror wrapper).

## Storage
Post bodies are stored as HTML in the existing `body text` column — no schema change.

Length cap: `POST_MAX = 10000` plain-text characters (shared constant in `src/features/posts/constants.ts`, enforced in both the composer UI and the server actions).

## Sanitization (Defence-in-depth)
Both the client (TipTap's built-in safety) and server sanitize post HTML before storage/render. Server-side uses `src/lib/sanitize.ts` — a zero-dependency allowlist sanitizer that strips any tag/attribute not in `{ p, strong, em, u, a, br, span, ul, ol, li }` / `{ href, target, rel }` (span data-* attrs for mention/tag nodes).

**Why not `isomorphic-dompurify`?** It requires `jsdom` as a runtime peer dependency which is not guaranteed on Vercel's Node.js lambdas. Using an external sanitizer caused 500 errors on the feed page in production. The custom sanitizer is 30 lines, has no dependencies, and runs identically in all environments.

## Backward Compatibility
`isHtmlContent(body)` detects `/<[a-z][\s\S]*>/i`. All legacy posts are plain text — none match, so they continue through the unchanged `linkify()` render path. No migration needed.
