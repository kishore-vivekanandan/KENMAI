# Account Recovery Plan - Admin-Assisted OAuth Recovery

This plan outlines the implementation of a manual recovery process for users who have lost access to their OAuth (Google/LinkedIn) accounts.

## 1. Overview
Since OAuth identities are managed by external providers, Kaenmai cannot reset those passwords. For users who lose access to their primary social account, an admin-assisted recovery flow is required to re-link their account to a new identity.

## 2. Implementation Steps

### Step 1: Database Schema
Create a `recovery_requests` table to track manual recovery attempts.
- **Table:** `recovery_requests`
- **Columns:**
  - `id`: uuid (PK)
  - `created_at`: timestamp
  - `requested_email`: text (The email used for the account)
  - `contact_email`: text (Current reachable email)
  - `full_name`: text
  - `proof_text`: text (User's explanation/proof of identity)
  - `status`: text (`pending`, `approved`, `rejected`)
  - `admin_notes`: text

### Step 2: User-Facing Recovery Form
Create a dedicated route for submitting recovery requests.
- **Route:** `/auth/recovery-request`
- **UI:** A form following the Kaenmai theme.
- **Functionality:** A server action to insert the request into the `recovery_requests` table.
- **Entry Point:** Add a "Request manual recovery" link on the `/login` page, positioned below the Google/LinkedIn login buttons, matching the "Forgot password?" design.

### Step 3: Admin Recovery Dashboard
Create a management interface for administrators to review and resolve requests.
- **Route:** `/admin/recovery` (or integrated into existing `/admin` layout).
- **UI:** 
  - A list of `pending` requests.
  - Detail view to review `proof_text`.
  - Actions to mark requests as `approved` or `rejected`.
- **Workflow:** Admin verifies identity $\rightarrow$ Manually updates DB (via SQL or admin tool) $\rightarrow$ Marks request as `approved`.

### Step 4: Automated Account Merge (Enhancement)
To avoid manual database editing, implement a "Merge" functionality that transfers data from a lost account to a new one.
- **UI Enhancement**:
  - Add a search mechanism to the Admin Recovery Dashboard to find the user's new account.
  - Implement a "Merge Accounts" button that triggers the transfer.
- **Technical Implementation**:
  - Create a `mergeAccounts` server action.
  - **Data Transfer**: Systematically update all relational tables (posts, connections, vouches, etc.) to replace the `old_user_id` with the `new_user_id`.
  - **Conflict Resolution**: Handle duplicate records (e.g., two profiles) by prioritizing the new account's data and removing the old account's record.
  - **Cleanup**: Delete the `old_user_id` and its associated OAuth account link (`authjs_accounts`).
- **Integrity**: Ensure the operation is performed within a database transaction to prevent partial merges.

## 3. Design Guidelines
- **Consistency:** All new pages and components must follow the existing Kaenmai design system (k- classes, theme, and layout).
- **Security:** Recovery requests are public-facing; ensure the form has basic rate-limiting (via existing `checkRateLimit` helper) to prevent spam.
- **Privacy:** Ensure `proof_text` and other sensitive recovery data are not exposed to non-admin users.
