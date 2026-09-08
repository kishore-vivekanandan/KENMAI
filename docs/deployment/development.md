# Development Setup & Guides

## Local Development Setup

### Prerequisites
- Node.js 20+ (v20.12.2 recommended)
- npm or yarn
- Supabase CLI (for database operations)
- PostgreSQL client (optional, for direct queries)

### Quick Start

```bash
# Clone the repository
git clone https://github.com/your-repo/kaenmai.git
cd kaenmai

# Install dependencies
npm install

# Set up environment
cp .env.example .env.local

# Configure your Supabase project values in .env.local

# Run the development server
npm run dev
```

### Commands

| Command | Description |
|---------|-------------|
| `npm install` | Install all dependencies |
| `npm run dev` | Start development server (hot reload) |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm test` | Run full test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Generate coverage report |
| `npm run lint` | Run ESLint |
| `npm run format` | Format code with Prettier |

## Testing Structure

The test suite has three layers, all mocked to avoid external service dependencies:

### Unit Tests
**Location:** `src/__tests__/unit/`
**Coverage:** Pure logic and utilities
- HTML sanitizer
- Time formatting utilities
- Network limit enforcement
- Invite gate logic
- Helper functions

### Integration Tests
**Location:** `src/__tests__/integration/`
**Coverage:** Server actions and API routes
- Post creation/deletion
- Connection management
- Vattam operations
- Profile actions
- All API routes (`/api/*`)

### Component Tests
**Location:** `src/__tests__/components/`
**Coverage:** React components
- UI components tested with `@testing-library/react`
- Server actions mocked
- Focus on user interactions and rendering

### CI/CD

Tests run automatically on:
- Every pull request
- Every push to `main` branch
- Via `.github/workflows/test.yml`

## Database Operations

### Migrations

```bash
# View pending migrations
supabase migration list --linked

# Apply migrations
set -a
source .env.local
set +a
supabase db push --linked

# Run a specific migration
supabase migration run -f <migration_filename>
```

### Generating Types

```bash
# Generate TypeScript types from schema
npm run gen:types

# Check if types are fresh
npm run check:types-fresh
```

## Pre-Push Hook

A `pre-push` git hook enforces quality gates:

```bash
# Runs automatically on git push
# 1. Runs npm test (blocks if failing)
# 2. Checks if database.types.ts is fresh
# 3. Blocks if types are stale

# Emergency bypass (if needed)
git push --no-verify
```

The hook lives in `.git/hooks/pre-push` and is not version-controlled. If missing, recreate it using the template in `.claude/templates/`.

## Environment Variables

See [Environment Variables Guide](environment-variables.md) for detailed information about configuration.

## Common Issues

### Database Connection Errors
- Ensure `.env.local` has correct `SUPABASE_SERVICE_ROLE_KEY`
- Check that `DATABASE_URL` uses port 6543 (pgbouncer)
- Verify Supabase project is not paused (Free tier pausing)

### Auth.js Session Issues
- Clear browser cookies if testing auth flow
- Ensure `AUTH_SECRET` is 32+ characters
- Check `AUTH_TRUST_HOST` is `true` in production

### Test Failures
- Mocked Supabase may need refreshing if schema changes
- Type generation (`npm run gen:types`) may be needed
- Clear cache with `npm run test -- --clearCache`

### Deployment Blockers
- Pre-push hook blocks with red test suite
- Check `npm run check:types-fresh` passes
- Ensure all migrations are applied (`supabase migration list --linked`)

## Development Workflow

1. **Feature Development**
   - Create feature branch: `git checkout -b feat/your-feature`
   - Implement in `src/features/your-feature/`
   - Add tests in appropriate layer
   - Update documentation as needed

2. **Testing**
   - Run tests: `npm test`
   - Fix failures
   - Ensure coverage doesn't drop

3. **Migration (if DB changes)**
   - Create migration file: `supabase migration create <name>`
   - Apply: `supabase db push --linked`
   - Regenerate types: `npm run gen:types`
   - Commit both migration and types

4. **Pre-Push**
   - Verify all checks pass
   - Commit: `git commit -m "Feat: your feature"`
   - Push: `git push` (hook runs automatically)

5. **Deployment**
   - Push to `origin/main`
   - Vercel deploys automatically
   - Verify on staging/preview
