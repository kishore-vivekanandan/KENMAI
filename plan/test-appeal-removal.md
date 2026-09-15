# Plan: Testing Appeal Mechanism & Content Removal Feedback

## Goal
Ensure the robustness and correctness of the newly implemented appeal and content removal features through automated tests, following the project's "No regression ships" policy.

## Test Strategy
I will use **Vitest** and **React Testing Library** (where applicable), following the "thenable-self" Supabase mock pattern established in the project to avoid hitting live databases.

### 1. Unit Tests for Server Actions
I will create/update tests in `src/__tests__/unit/` to verify the business logic of the server actions.

#### `submitAppealRequest` (in `src/app/auth/actions.ts`)
- **Success Case**: Valid input results in a successful appeal record creation.
- **Validation Case**: Missing required fields (email, type, reason) trigger validation errors.
- **Rate Limit Case**: Multiple submissions from the same email within the rate-limit window are blocked.
- **Security Case**: Ensure `profileId` isn't blindly trusted if provided by the client (server should resolve from email).

#### Moderation Actions (in `src/features/admin/moderation-actions.ts`)
- **`removePostAsAdmin`**:
    - Verify that a record is inserted into the `notifications` table with `type: "content_removed"` and the correct `recipient_id`.
    - Verify the post is actually updated with `removed_at`.
- **`removeCommentAsAdmin`**:
    - Verify that a record is inserted into the `notifications` table with `type: "content_removed"`.
- **`suspendUser`**:
    - Verify that a record is inserted into the `notifications` table with `type: "account_suspended"`.

### 2. Integration Tests for Data Fetching
I will verify the visibility logic in `src/features/posts/queries.ts`.

#### `getPost` & `getPostsByUser`
- **Non-Author Viewer**: Verify that a post with `removed_at` is NOT returned.
- **Author Viewer**: Verify that a post with `removed_at` IS returned and includes the `removed_reason`.
- **Suspended Author**: Verify that a post by a suspended author is hidden from others but visible to the author.

### 3. Component Tests (UI)
I will verify the UI feedback in `src/__tests__/components/`.

#### `AppealRequestPage`
- **Pre-fill Logic**: Verify that query parameters (`?type=post&id=123`) correctly populate the form fields on load.

## Implementation Steps

### Phase 1: Action Unit Tests
- [ ] Create `src/__tests__/unit/appeals.test.ts` for `submitAppealRequest`.
- [ ] Create `src/__tests__/unit/moderation.test.ts` for `removePostAsAdmin`, `removeCommentAsAdmin`, and `suspendUser`.

### Phase 2: Query Integration Tests
- [ ] Create `src/__tests__/unit/post-visibility.test.ts` to test `getPost` and `getPostsByUser` logic.

### Phase 3: UI Component Tests
- [ ] Create `src/__tests__/components/AppealRequestPage.test.tsx` to test the pre-fill functionality.

## Success Criteria
- [ ] All new tests pass.
- [ ] `npm test` remains green.
- [ ] Coverage for all critical paths of the appeal and removal loop is achieved.
