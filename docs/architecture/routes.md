# Page Routes

| Route | Description |
|-------|-------------|
| `/` | Public landing page |
| `/login` | Sign in / Sign up (Google, LinkedIn, Email+Password) |
| `/auth/callback` | OAuth + email verification callback |
| `/auth/reset-password` | Request password reset |
| `/auth/update-password` | Set new password after reset link |
| `/feed` | Social feed with time-based greeting (default post-login page) |
| `/discovery` | Vattam browser — curated interest circles |
| `/discovery/[slug]` | Vattam detail — join/leave, people ranked by affiliation overlap |
| `/connections` | Connection requests + accepted connections + following list |
| `/profile` | Edit profile + avatar upload + affiliations + skills/interests + Vattams summary |
| `/people/[id]` | Public person profile — affiliations shared, Vattams joined, skills/interests |
| `/messages` | Conversations list |
| `/messages/[id]` | Single conversation thread |
| `/search` | Search results page (Vattams / People / Posts / Orgs) |
| `/p/[id]` | Public (unauthenticated) post view — share link target |
| `/privacy` | Privacy policy |
| `/terms` | Terms of service |
