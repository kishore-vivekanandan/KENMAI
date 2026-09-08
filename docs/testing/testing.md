# Testing Strategy

Kaenmai uses **Vitest** + **React Testing Library (RTL)** for testing. All tests are mocked to avoid external dependencies.

## Test Types
- **Unit tests**: For utility functions (e.g., `src/lib/utils.ts`)
- **Integration tests**: For API routes (`src/api/*`), server actions, and database interactions
- **Component tests**: For UI logic (`src/features/*`)

## Mocking
- **Supabase**: Use the 'thenable-self' pattern (see `src/lib/supabase.server.ts`)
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
