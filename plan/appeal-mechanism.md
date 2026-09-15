# Appeal Mechanism Plan

The goal is to provide a structured way for users whose accounts have been suspended or whose content has been removed to appeal the decision. This mirrors the existing "Account Recovery" flow in terms of UX and administrative review.

## 1. Current State Analysis
- **Suspensions:** Admin can suspend users (sets `profiles.account_status = 'suspended'`).
- **Content Removal:** Admin can soft-delete posts/comments (sets `removed_at`).
- **UX:** The `/account-suspended` page exists and currently provides a generic link/instruction to contact support.
- **Recovery Flow:** The `/auth/recovery-request` flow is implemented, featuring a custom form, a `recovery_requests` table, and an admin review dashboard. This will serve as the blueprint for Appeals.

## 2. Requirements

### User-Facing
- A dedicated appeal request page (e.g., `/auth/appeal-request`).
- A form allowing users to:
    - Identify themselves (Email/Username).
    - Specify what they are appealing (Account Suspension or specific Content Removal).
    - Provide a detailed reason/justification for the appeal.
- Success/Error states similar to the Recovery form.

### Administrator-Facing
- A new "Appeals" section in the Admin Dashboard (`/admin/appeals`).
- Ability to list pending appeals.
- Ability to review an appeal and take action:
    - **Approve:** Unsuspend user or restore content.
    - **Reject:** Keep the action and mark the appeal as resolved.
- Integration with the `moderation_actions` audit log to track who approved/rejected the appeal.

## 3. Technical Implementation Plan

### Phase 1: Database Schema
- Create an `appeals` table:
    - `id`: UUID (PK)
    - `profile_id`: Text (nullable, if the user is logged in or identified)
    - `requester_email`: Text (for suspended users who can't log in)
    - `target_type`: Text (`'account'`, `'post'`, `'comment'`)
    - `target_id`: Text (the ID of the content or the profile)
    - `reason`: Text (the user's justification)
    - `status`: Text (`'pending'`, `'approved'`, `'rejected'`)
    - `resolved_by`: Text (the admin who handled it)
    - `resolved_at`: Timestamptz
    - `created_at`: Timestamptz

### Phase 2: User Interface & Server Actions
- **Route:** Create `src/app/auth/appeal-request/page.tsx`.
- **Action:** Implement `submitAppealRequest` in `src/app/auth/actions.ts`.
    - Include rate-limiting based on email/profile to prevent spam.
- **Integration:** Update `/account-suspended` to link to this new appeal page.

### Phase 3: Admin Dashboard
- **Route:** Create `src/app/admin/appeals/page.tsx`.
- **Components:**
    - `AppealsTable`: List of pending appeals.
    - `AppealDetail`: View the reason and the target content.
- **Actions:** Implement `resolveAppeal` server action:
    - If approved: Call the corresponding moderation restore/unsuspend logic.
    - Update `appeals` table status.
    - Log the action in `moderation_actions`.

## 4. Definition of Done
- [ ] `appeals` table created via migration.
- [ ] `/auth/appeal-request` page implemented and working.
- [ ] `/admin/appeals` page implemented for review and resolution.
- [ ] Moderation audit log updated upon appeal resolution.
- [ ] All changes covered by integration tests (e.g., `src/__tests__/integration/appeals.actions.test.ts`).
