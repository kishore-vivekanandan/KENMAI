# Kaenmai

**Where past connections become future possibilities.**
🔗 Live: [https://kaenmai.vercel.app](https://kaenmai.vercel.app)

Kaenmai (Tamil: கேண்மை — *enduring fellowship / a lasting bond*) is a platform
for people who share affiliations to reconnect and exchange knowledge, mentorship,
and opportunities.

It is **not** LinkedIn (generic professional networking), and **not** just an
alumni network (university-only). The distinctive insight: **a shared affiliation
becomes the starting point for a new relationship.**

```
Affiliation → Shared experience → Kaenmai → New relationships → Mentorship / ideas / opportunities
```

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# then fill in your Supabase project values

# 3. Run the dev server
npm run dev
```

See [Development Guide](docs/deployment/development.md) for full setup.

---

## Key Features

✨ **Affiliation-Centric Networking** - Not generic, not university-only
🎯 **Vattam Circles** - Curated interest groups with Kalam feeds
💬 **Rich Messaging** - 1:1 conversations with push notifications
🔒 **GDPR Compliant** - Built-in privacy controls
📱 **Installable PWA** - Home screen app with push support

[View Architecture →](#tech-stack)
[Explore Features →](#repository-status)
[Development →](#getting-started)

---

## Tech Stack

### Core Components

| Layer | Technology |
|-------|------------|
| **Web frontend** | Next.js 16 (App Router) + React 19 + TypeScript |
| **Styling** | DM Sans + Inter fonts, custom `k-` CSS design system |
| **Hosting** | Vercel |
| **Database** | Supabase (PostgreSQL) + Storage |
| **Auth** | Auth.js (NextAuth v5) - Google + LinkedIn OAuth |

### Advanced Features

- **Rich Text Editor** - TipTap with mentions & tagging
- **Web Push** - Lock/home-screen notifications via VAPID
- **PWA** - Installable with `display: standalone`
- **Messaging** - Polling-based with 5s refresh

See [ARCHITECTURE.md](ARCHITECTURE.md) for full data model and feature plan.

### Evolution Stages

| Stage | Trigger | Infrastructure |
|-------|---------|----------------|
| **1** | Validate idea | Vercel + Supabase (~€0) |
| **2** | Media/traffic | + Cloudflare CDN (~€0) |
| **3** | Real traction | AWS + PostgreSQL + Redis |
| **4** | Serious scale | Multi-region with dedicated search |

[See Cost Analysis →](docs/deployment/cost-analysis.md)

---

## Repository Status

### ✅ Completed (V1 + Beta Polish)

Core social loop: identity → profile → affiliations → discovery → connect → post → message → notify

**Implemented Features**

- Profiles with affiliations & global skills/interests
- Vattams with topic tagging and Kalam feeds
- Social graph (follow 1,000 limit, connect 150 limit)
- Rich text posts with @mentions & #Vattam tags
- 1:1 messaging with unread indicators
- Web Push notifications with badge sync
- Discovery engine with affiliation overlap
- Affiliation trust system (T0 → T1 verification)
- Online presence indicators
- GDPR compliance (export, deletion, visibility)

[See Product Roadmap →](docs/product/roadmap.md)

### 📋 Planned Features

- Vattam progress tracking
- User-suggested Vattams
- Communities & groups
- Recommendation engine
- Mobile app (React Native)

[View Full Roadmap →](docs/product/roadmap.md)

---

## Environment Variables

See [Environment Variables Guide](docs/deployment/environment-variables.md) for detailed configuration.

### Quick Setup

```bash
# Copy template
cp .env.example .env.local

# Fill in your Supabase project values

# Required categories
- Supabase connection strings
- OAuth provider credentials
- Auth.js configuration
- Web Push VAPID keys

# Never commit .env.local
```

## Testing

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

### Test Layers

| Layer | Location | Coverage |
|-------|----------|----------|
| Unit | `src/__tests__/unit/` | HTML sanitizer, utilities, network limits |
| Integration | `src/__tests__/integration/` | Server actions & API routes |
| Component | `src/__tests__/components/` | React components |

Tests run automatically on every PR and push to `main`.

---

## Development Workflow

1. **Feature Development**
   - Create feature branch: `git checkout -b feat/your-feature`
   - Implement in `src/features/your-feature/`
   - Add tests

2. **Database Changes**
   - Create migration: `supabase migration create <name>`
   - Apply: `supabase db push --linked`
   - Regenerate types: `npm run gen:types`

3. **Pre-Push Hook**
   - Runs `npm test`
   - Checks `npm run check:types-fresh`
   - Blocks if failing

4. **Deployment**
   - Push to `origin/main`
   - Vercel deploys automatically

See [Development Guide](docs/deployment/development.md) for details.

---

## Additional Resources

📚 **[ARCHITECTURE.md](ARCHITECTURE.md)** - Data model & auth architecture
📋 **[docs/](docs/)** - Full documentation hierarchy
🎯 **[docs/product/](docs/product/)** - Product guides & assessment
🛠️ **[docs/deployment/](docs/deployment/)** - Setup & operation guides
🔍 **[docs/testing/](docs/testing/)** - Testing approach

---

**Built with** Next.js, Supabase, Auth.js, and ❤️ for enduring fellowship.
