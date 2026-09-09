# Log Out of All Devices - Implementation Plan

## Overview
Implementation of "Log out of all devices" functionality that allows users to terminate all their active sessions from any device.

## Goals
1. Allow users to revoke all their active sessions from the Profile page
2. Maintain security by ensuring only session owners can revoke their sessions
3. Preserve existing authentication flow and session management
4. Add appropriate tests to prevent regressions
5. Document the feature for future maintenance

## Non-Negotiables (from AGENTS.md)
- ✅ Never assume. Ask - This plan documents all assumptions
- ✅ Run full test suite locally before considering done
- ✅ Log every learning back to docs
- ✅ Push to origin/main only when complete
- ✅ No regression ships - Comprehensive testing planned

## Architecture Analysis

### Current Session Infrastructure
- **Auth.js Sessions**: Stored in `authjs_sessions` table (Prisma managed)
- **Session Strategy**: `database` with 30-day expiry
- **Session Creation**: Via `createAuthSession()` utility in `src/lib/auth-session.ts`
- **Session Table Schema** (from database.types.ts):
  ```typescript
  {
    id: string;
    userId: string;
    expiresAt: string;
    sessionToken: string;
    createdAt: string;
    updatedAt: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }
  ```

### Existing Session-Related Code
- `src/auth.ts`: NextAuth configuration with PrismaAdapter
- `src/lib/auth-session.ts`: `createAuthSession()` utility
- `src/app/auth/actions.ts`: Auth server actions (includes `signOut`)
- `src/app/profile/page.tsx`: Profile page with sign-out button

## Implementation Plan

### Phase 1: Backend Logic (Server Actions)

#### 1. Session Management Actions (`src/features/sessions/actions.ts`)
```typescript
// New file: Session management server actions
export async function getUserSessions(userId: string) {
  "use server";
  const supabase = createClient();
  const { data, error } = await supabase
    .from("authjs_sessions")
    .select("*")
    .eq("userId", userId)
    .order("createdAt", { ascending: false });
  if (error) throw error;
  return data;
}

export async function revokeAllSessions(userId: string, sessionToken: string) {
  "use server";
  const supabase = createClient();
  
  // First, verify the requesting session belongs to this user
  const currentSession = await auth();
  if (currentSession?.user?.id !== userId) {
    throw new Error("Unauthorized");
  }
  
  // Delete all sessions except the current one
  const { error } = await supabase
    .from("authjs_sessions")
    .delete()
    .eq("userId", userId)
    .neq("sessionToken", sessionToken);
  
  if (error) throw error;
  return { success: true };
}
```

**Rationale**: 
- Uses existing Supabase service role client
- Validates user owns the sessions being revoked
- Preserves current session to avoid logging out during the action
- Follows existing pattern from other server actions

#### 2. Enhanced Auth Actions (`src/app/auth/actions.ts`)
Add new export for session revocation:
```typescript
export { revokeAllSessions } from "@/features/sessions/actions";
```

### Phase 2: UI Components

#### 1. Session List Component (`src/features/sessions/session-list.tsx`)
```tsx
"use client";
import { useState } from "react";
import { revokeAllSessions } from "./actions";

export function SessionList({ sessions, currentSessionToken }: { sessions: any[], currentSessionToken: string }) {
  const [isRevoking, setIsRevoking] = useState(false);
  
  const handleRevokeAll = async () => {
    setIsRevoking(true);
    try {
      await revokeAllSessions(sessions[0]?.userId || "", currentSessionToken);
      window.location.href = "/logout-all"; // Special page that shows logout confirmation
    } catch (error) {
      console.error("Failed to revoke sessions:", error);
    } finally {
      setIsRevoking(false);
    }
  };
  
  return (
    <div className="k-card">
      <h3 className="k-section-title">Active sessions</h3>
      <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: "0.5rem 0 1rem" }}>
        You're currently signed in on {sessions.length} device(s).
      </p>
      <button
        onClick={handleRevokeAll}
        disabled={isRevoking}
        style={{ background: "var(--danger)", color: "white" }}
      >
        {isRevoking ? "Logging out..." : "Log out of all devices"}
      </button>
    </div>
  );
}
```

#### 2. Logout Confirmation Page (`src/app/logout-all/page.tsx`)
```tsx
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

export default async function LogoutAllPage() {
  const session = await auth();
  
  // Sign out current session
  await signOut({ redirectTo: "/login" });
  
  return null; // Will redirect
}
```

### Phase 3: Integrate with Profile Page

#### Modify `src/app/profile/page.tsx`
Add session management section:
```tsx
// Import new components
import { getUserSessions } from "@/features/sessions/actions";
import { SessionList } from "@/features/sessions/session-list";

// Inside ProfilePage component:
const sessions = await getUserSessions(userId);
const currentSessionToken = session.sessionToken; // Need to expose this in auth callback

// Add to Privacy & data section:
<SessionList sessions={sessions} currentSessionToken={currentSessionToken} />
```

**Note**: Need to expose `sessionToken` in the auth callback to identify current session.

### Phase 4: Testing Strategy

#### Unit Tests (`src/__tests__/unit/sessions.actions.test.ts`)
```typescript
import { revokeAllSessions } from "@/features/sessions/actions";

describe("Session actions", () => {
  it("should revoke all sessions except current", async () => {
    // Mock setup
    const mockSupabase = {
      from: jest.fn().mockReturnThis(),
      delete: jest.fn().mockResolvedValue({}),
      eq: jest.fn().mockReturnThis(),
      neq: jest.fn().mockReturnThis(),
    };
    
    // Test logic
  });
  
  it("should throw error if user mismatch", async () => {
    // Test unauthorized access
  });
});
```

#### Integration Tests (`src/__tests__/integration/sessions.actions.test.ts`)
```typescript
import { createClient } from "@/lib/supabase/server";

describe("Session management integration", () => {
  it("should allow user to revoke all their sessions", async () => {
    // Setup test user and sessions
    // Call revokeAllSessions
    // Verify only current session remains
  });
  
  it("should preserve current session", async () => {
    // Verify current session token is not deleted
  });
});
```

### Phase 5: Documentation & Decision Logging

#### Update ARCHITECTURE.md
Add entry to "Learnings & decisions log":
```markdown
### Session management implementation
- Auth.js stores sessions in `authjs_sessions` table
- Implemented revokeAllSessions that preserves current session
- Exposed session list in Profile page
- Added logout-all confirmation flow
```

#### Add to docs/deployment/development.md
Update "Session Management" section with:
- How sessions are stored
- How to test session revocation
- Common issues and troubleshooting

### Risk Assessment & Mitigation

| Risk | Impact | Mitigation Strategy |
|------|--------|---------------------|
| Current session termination | High - logs out user mid-flow | Verify session token before deletion |
| Unauthorized access | High - security vulnerability | Validate user ID matches session owner |
| DB errors | Medium - operation fails silently | Add error handling and user feedback |
| Performance with many sessions | Low | Already limited by Auth.js session limits |
| Session token exposure | Medium | Never expose tokens to client |

### Rollback Plan

If issues arise:
1. Revert the branch: `git revert feat/logout-all-devices`
2. Sessions will revert to current state
3. No schema changes, so easy rollback
4. Feature can be re-implemented with adjustments

### Testing Checklist

- [ ] Unit tests for session actions
- [ ] Integration tests for session management
- [ ] Manual testing: Log in from multiple browsers
- [ ] Verify current session preserved
- [ ] Verify other sessions revoked
- [ ] Verify unauthorized access blocked
- [ ] Full test suite passes (`npm test`)
- [ ] Types are fresh (`npm run check:types-fresh`)

### Deployment Steps

1. **Pre-deployment**:
   - `npm test` - Ensure all tests pass
   - `npm run check:types-fresh` - Verify types
   - `supabase migration list --linked` - Check migrations

2. **Deploy**:
   - `git push origin feat/logout-all-devices`
   - Vercel deploys automatically
   - Test on preview deployment

3. **Post-deployment**:
   - Verify session list appears in Profile
   - Test logout from multiple devices
   - Monitor for errors

### Alternative Approaches Considered

1. **Direct Auth.js API**: Use `auth.signOut({ redirect: true })` for all
   - Rejected: No built-in multi-device logout

2. **Delete all sessions including current**: 
  - Rejected: Would log out user immediately, bad UX

3. **Use sessionToken for identification**:
  - Selected: Most reliable way to identify current session

4. **Web socket notifications**: Push logout to all devices
  - Deferred: Would require additional infrastructure

## Resources

- **Auth.js Docs**: https://authjs.dev
- **Session Management**: https://authjs.dev/guides/basics/session
- **Prisma Adapter**: https://authjs.dev/reference/adapter/prisma
- **Similar implementations**: GitHub, Slack session management patterns

## Next Steps

**Waiting for approval:**
1. 👥 Code review of this plan
2. 📝 Any adjustments to requirements
3. ✅ Approval to proceed with implementation
4. 🔧 Implementation in the `feat/logout-all-devices` branch
5. 🧪 Testing and validation
6. 🚀 Deployment to main

## Questions for Clarification

1. Should "Log out of all devices" include the current device, or just other devices?
   - **Current assumption**: Just other devices (preserve UX)
2. Should we show session details (IP, device type, timestamp)?
   - **Current assumption**: No (scope creep, security concerns)
3. Should there be a confirmation dialog?
   - **Current assumption**: Yes (important action)
4. Should this be in a dedicated `/sessions` page or in Profile?
   - **Current assumption**: Profile page (privacy section)
