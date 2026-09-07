# UI / Design System

All styling uses a custom `k-` prefixed CSS class system defined in `src/app/globals.css`. No Tailwind utility classes are used in components.

## Key Classes

- **Layout:** `k-page`, `k-page-chat`, `k-card`, `k-card-link`
- **Typography:** `k-page-title`, `k-section-title`, `k-back`, `k-label`, `k-label-hint`
- **Buttons:** `k-btn-primary`, `k-btn-outline`, `k-btn-ghost`
- **Forms:** `k-input`, `k-label`, `k-filter-bar`
- **Navigation (desktop):** `k-navbar`, `k-nav-link`, `k-search-input`, `k-typeahead`
- **Navigation (mobile):** `k-bottom-nav`, `k-bottom-nav-item`, `k-bottom-nav-badge`
- **Engagement:** `k-reaction`, `k-chip`, `k-counter`, `k-badge`
- **Messaging:** `k-msg-bubble`, `k-msg-thread`, `k-msg-composer`, `k-side-panel`
- **Notifications:** `k-panel`, `k-notif-item`
- **Rich text editor:** `k-rte-wrap`, `k-rte-toolbar`, `k-rte-btn`, `k-rte-divider`, `k-rte-link-row`
- **Rich text output:** `k-post-body` (HTML post rendering)
- **Mention nodes:** `k-mention` (teal, in editor), `k-mention-link` (teal, in rendered output)
- **Vattam tag nodes:** `k-vattam-tag` (purple, in editor), `k-vattam-tag-link` (purple, in rendered output)
- **Mobile sign-out:** `k-mobile-signout`, `k-mobile-signout-btn`

**Fonts:** DM Sans (primary) + Inter (fallback), loaded via `next/font/google`.
**Palette:** navy `#1E2A3B` (navbar), teal `#0D9488` (accents), cool-gray `#F1F4F8` (surface).

## Mobile Responsiveness

The app is fully responsive at both desktop (≥640px) and mobile (<640px):

| Pattern | Desktop | Mobile |
|---------|---------|--------|
| Navigation | Top navbar with text links | Fixed bottom tab bar (Feed/Discover/Connect/Profile) |
| Search | Persistent input in navbar | Icon that expands to full-width takeover (Instagram-style) |
| Sign out | Navbar button with icon | Profile page header icon button |
| Panels | Side panel (380px wide) | Full-screen slide-up |
| Message thread height | `calc(100dvh - 60px)` | `calc(100dvh - 52px)` |
| Page padding | `2.5rem 1.5rem` | `0.85rem 1rem`, extra bottom clearance for tab bar |

`100dvh` is used throughout (not `100vh`) to correctly account for mobile browser chrome.

## Loading Skeletons (Navigation Feedback)

In standalone PWA mode there is no browser chrome, so a page navigation gave no visual feedback while the destination loaded. Each authenticated route has a `loading.tsx` that renders a shared `<PageSkeleton>` (`src/components/page-skeleton.tsx`) via React Suspense while the route's server component fetches.

- The skeleton is **pure static markup** (no data fetch, so it can't itself suspend). It reproduces the real navbar/bottom-nav chrome — actual logo (marked `priority` so it doesn't re-flash) and SVG icons — so only the content area reads as loading; the frame is identical to the loaded page.
- The **profile avatar** is cached in `localStorage` on every real navbar render (`AvatarCacheWriter`) and read back by the skeleton (`CachedAvatar`), so it stays visible across navigations instead of flashing to a blank circle. Falls back to the shimmer placeholder only on the first-ever load (nothing cached) or when `localStorage` is unavailable; self-refreshes when the avatar changes. Unread counts remain placeholders (they need live data).
- Shimmer via `.k-skeleton`; disabled under `prefers-reduced-motion`.
- Not added to static/fast pages (landing, login, legal). Next may also skip the skeleton for prefetched routes (instant navigation) — expected.
- **In-page (search-params-only) switches do NOT trigger `loading.tsx`** — the feed's Kaenmai / My Posts switcher navigates to `/feed?view=me`, the same segment, so no route-level skeleton shows while the server re-queries. Instead, `FeedPostsArea` (`src/features/posts/components/feed-posts-area.tsx`) dims + `inert`s the posts region on click (old posts stay visible as context — product decision over placeholder cards) until the server render with the new `view` arrives; the `PostComposer` sits outside the wrapper so it never dims.
