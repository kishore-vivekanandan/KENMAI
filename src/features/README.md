# Feature modules

Each folder is a vertical slice of one capability. Colocate a feature's UI
components, server actions, data access, and types inside its folder; promote
something to `src/components` or `src/lib` only once a second feature needs it.

| Folder           | Status | Responsibility                                                        |
| ---------------- | ------ | --------------------------------------------------------------------- |
| `profiles`       | ✅     | User profile: photo, headline, location, bio, verification.           |
| `affiliations`   | ✅     | The core primitive — a user's past/present org affiliations.          |
| `connections`    | ✅     | Follow / connect edges, network counters, relationship actions.       |
| `posts`          | ✅     | Posts, comments, typed reactions (like/celebrate/insightful/support). |
| `discovery`      | ✅     | Affiliation-overlap people suggestions (`/discovery` page).           |
| `notifications`  | ✅     | Real-time in-app bell with Supabase Realtime.                         |
| `messaging`      | ✅     | Real-time 1:1 DM — side panel + `/messages` + `/messages/[id]`.       |
| `search`         | ✅     | Navbar typeahead + `/search` page (People / Posts / Orgs).            |
| `communities`    | 🔜     | Community creation, membership, feed, moderation.                     |
