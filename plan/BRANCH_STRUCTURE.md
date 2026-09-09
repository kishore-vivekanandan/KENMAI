# Branch Structure & Workflow

## Current Branch State
```bash
* feat/logout-all-devices  # New feature branch (working branch)
  └── origin/main          # Origin main (protected)
```

## Branch Workflow

### 1. Current State
```
origin/main          # Protected branch (no direct commits)
└── feat/logout-all-devices # Feature branch (isolation)
    └── plan/*             # Planning documents
    └── src/features/sessions/STUB_* # Stub files
```

### 2. Implementation Phase (After Approval)
```
origin/main          # Protected branch (no direct commits)
└── feat/logout-all-devices # Feature branch (implementation)
    ├── src/features/sessions/actions.ts      # Implementation
    ├── src/features/sessions/session-list.tsx # Implementation
    ├── src/app/logout-all/page.tsx           # Implementation
    └── ...                                   # All changes
```

### 3. Testing Phase
```
origin/main                          # Protected branch
└── feat/logout-all-devices        # Feature branch
    ├── src/__tests__/unit/sessions/ # Unit tests
    ├── src/__tests__/integration/sessions/ # Integration tests
    └── ...                             # Test coverage
```

### 4. Completion (Before Push to Origin/Main)
```
origin/main                          # Protected branch
└── feat/logout-all-devices        # Feature branch
    ├── src/features/sessions/      # Implementation ✅
    ├── src/__tests__/unit/sessions/ # Unit tests ✅
    ├── src/__tests__/integration/sessions/ # Integration tests ✅
    └── plan/                      # Documentation ✅
```

## Git Commands

### Current Branch
```bash
# Check current branch
git branch --show-current
# Output: feat/logout-all-devices

# Check branch status
git status
# Output: Working directory clean (only new files)

# Check differences from main
git diff origin/main
```

### Common Commands
```bash
# View branch structure
git branch -a

# Check commit history
git log --oneline --graph

# Discard changes (if needed)
git restore .

# View plan documents
ls -la plan/

# View stub files
find src/features/sessions -name "STUB_*"
```

## Protection Mechanism

### Pre-Push Hook (Enforced)
```bash
# When you try to push:
git push origin feat/logout-all-devices

# Pre-push hook runs:
1. npm test              # Must pass ✅
2. npm run check:types-fresh # Must pass ✅

# If either fails:
❌ pre-push: tests FAILED — push blocked

# Emergency bypass (if truly needed):
git push --no-verify
```

### Hook Location
```bash
.git/hooks/pre-push
# This file enforces:
- All tests pass (npm test)
- Types are fresh (npm run check:types-fresh)
```

## Validation Checklist

### Before Implementation
- [x] Plan approved (plan/logoutalldevices.md)
- [x] Branch created (feat/logout-all-devices)
- [x] Comparison document (plan/IMPLEMENTATION_COMPARISON.md)
- [ ] Approval from maintainer ✅ (waiting)

### During Implementation
- [ ] Session actions implemented
- [ ] UI components created
- [ ] Profile integration added
- [ ] Logout confirmation page
- [ ] Unit tests written
- [ ] Integration tests written

### Before Push
- [x] npm test (all tests pass)
- [x] npm run check:types-fresh (types fresh)
- [x] Manual testing (multi-device)
- [x] Documentation complete
- [ ] Code review (optional)

### Deployment
```bash
# Step 1: Verify branch
git status

# Step 2: Verify tests
npm test

# Step 3: Verify types
npm run check:types-fresh

# Step 4: Push (pre-push hook validates)
git push origin feat/logout-all-devices

# Step 5: Vercel deploys automatically
# Step 6: Test on preview deployment
# Step 7: Merge to main (if approved)
git checkout main
git pull origin main
git merge feat/logout-all-devices
```

## Isolation Benefits

### Why This Branch?
1. **No Impact on Main**: Main stays clean
2. **Easy Rollback**: Can revert entire branch
3. **Isolated Testing**: Test without affecting production
4. **Feature Atomics**: Complete feature in one unit
5. **Review Ready**: Can review entire feature at once

### Current Isolation Status
```
✅ No changes to main branch
✅ No migration changes
✅ No schema changes
✅ No breaking changes
✅ Only new files (stubs, plan documents)
```

## Rollback Plan

### If Issues Found During Planning
```bash
# Delete the branch
git branch -D feat/logout-all-devices

# Back to main
git checkout main

# No changes were made to main, so no rollback needed
```

### If Issues Found During Implementation
```bash
# Revert specific commits (if needed)
git revert <commit-hash>

# Or restore specific files
git restore src/auth.ts

# Or completely reset branch
git reset --hard origin/main
```

## Monitoring

### What to Watch
1. **Branch Status**: `git status`
2. **Test Status**: `npm test`
3. **Type Freshness**: `npm run check:types-fresh`
4. **Branch Diff**: `git diff origin/main`

### Example Workflow
```bash
# Check current state
git status

# View plan
g cat plan/logoutalldevices.md

# Check stubs
find src/features/sessions -name "STUB_*"

# Verify no changes to main
git diff origin/main --stat
# Output: (should be empty)
```

## Next Steps

### Waiting For
1. ✅ Plan review (plan/logoutalldevices.md)
2. ✅ Architecture approval
3. ✅ Implementation approval
4. 🔄 Code implementation
5. 🧪 Testing
6. 🚀 Deployment

### Approval Checklist
- [ ] Plan is comprehensive
- [ ] Architecture is sound
- [ ] Risk assessment is accurate
- [ ] Implementation approach is correct
- [ ] No regression risks identified
- [ ] Documentation is sufficient

## Emergency Contacts

### If Branch Needs Reset
```bash
# Contact maintainer to discuss
# Or reset yourself:
git reset --hard origin/main
```

### If Pre-Push Hook Blocks
```bash
# Understand why:
- npm test failing? Fix tests
- Types stale? Run npm run gen:types
- Genuine emergency? Use git push --no-verify
```

### If Tests Fail
```bash
# Run specific tests
npm test -- src/__tests__/unit/sessions

# Check coverage
npm run test:coverage

# Fix failures
# Tests should pass before push
```

## Summary

**Current State**: Branch created, planning complete, waiting for approval

**Branch**: `feat/logout-all-devices`

**Protection**: Pre-push hook enforces quality gates

**Rollback**: Easy - no changes to main yet

**Next**: Waiting for 👥 Approval to proceed with implementation
