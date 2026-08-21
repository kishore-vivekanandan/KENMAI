# Feature modules

Each folder is a vertical slice of one V1 capability from
[`../../ARCHITECTURE.md`](../../ARCHITECTURE.md). Colocate a feature's UI
components, server actions, data access, and types inside its folder; promote
something to `src/components` or `src/lib` only once a second feature needs it.

| Folder           | Responsibility                                                        |
| ---------------- | --------------------------------------------------------------------- |
| `profiles`       | User profile: photo, headline, location, interests, verification.     |
| `affiliations`   | The core primitive — a user's past/present org affiliations.          |
| `connections`    | Explicit follow / connect edges, plus overlap-based suggestions.      |
| `posts`          | Posts (text / image / link), comments, reactions.                     |
| `communities`    | Community creation, membership, feed, moderation.                     |
| `discovery`      | Search across people / communities / posts.                           |
| `messaging`      | Direct 1:1 messages.                                                   |
| `notifications`  | Per-user activity feed.                                               |

Folders are placeholders for now; they fill in as V1 features land.
