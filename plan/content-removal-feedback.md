# Plan: Content Removal Feedback & Appeal Loop

## Goal
Close the UX gap where users are unaware that their posts or comments have been removed, and provide a seamless path from notification to appeal.

## Proposed Changes

### 1. Pre-filling the Appeal Form
The current `/auth/appeal-request` page requires manual entry of the `targetType` and `targetId`. We will update it to support query parameters for a seamless transition from notifications.
- **URL Pattern:** `/auth/appeal-request?type=[account|post|comment]&id=[targetId]`
- **Behavior:** If these parameters exist, the form should pre-select the `targetType` and pre-fill the `targetId` field.

### 2. Proactive Moderation Notifications
Currently, `removePostAsAdmin` and `removeCommentAsAdmin` perform the removal but do not notify the user.
- **Action:** Update these functions in `@/features/admin/moderation-actions` to trigger a notification to the content author.
- **Notification Content:** "Your [post/comment] has been removed due to a violation of community guidelines. You can appeal this decision."
- **Notification Link:** Link to `/auth/appeal-request?type=...&id=...`.

### 3. Author-Side Content Feedback
Instead of content simply disappearing for the author, we should provide explicit feedback in their personal views (e.g., Profile, Post details if accessed directly).
- **UI Component:** Create/Update a "Removed Content" wrapper.
- **Logic:** When the author views their own content, if the content is marked as removed (via `moderation_actions` check or a status column), show a "Removed" banner with a direct "Appeal" button.
- **Target Views:** 
    - Profile feed (author's view).
    - Direct links to the removed post/comment.

## Implementation Steps

### Phase 1: Form Enhancement
- [ ] Update `src/app/auth/appeal-request/page.tsx` to read `searchParams`.
- [ ] Implement state initialization based on `type` and `id` query parameters.

### Phase 2: Notification Integration
- [ ] Modify `removePostAsAdmin` to call the notification system (likely using a helper similar to those in `src/lib/notifications` or the corresponding feature folder).
- [ ] Modify `removeCommentAsAdmin` to do the same.
- [ ] Ensure notifications are delivered via the existing notification system (DB + Push).

### Phase 3: UI Feedback
- [ ] Identify the logic used to hide removed content in the feed (likely in `src/lib/database.types.ts` or the corresponding server actions).
- [ ] Create a specialized "RemovedContentWarning" component.
- [ ] Integrate this component into the author's view of their content, allowing them to see the "Removed" status and the appeal link.

## Success Criteria
- [ ] A user receives a notification immediately after their post is removed.
- [ ] Clicking the notification takes the user to the appeal page with the target ID and type already filled in.
- [ ] The author can see that their content was removed when viewing their own profile, rather than the content simply being missing.
