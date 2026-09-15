-- Create appeals table for user-initiated moderation reviews
CREATE TABLE public.appeals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id text, -- Nullable if requester is not logged in
    requester_email text NOT NULL,
    target_type text NOT NULL CHECK (target_type IN ('account', 'post', 'comment')),
    target_id text NOT NULL,
    reason text NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    resolved_by text, -- Admin profile ID
    resolved_at timestamptz,
    created_at timestamptz DEFAULT now(),

    -- Foreign key to profiles (optional, since suspended users may be offline)
    CONSTRAINT fk_appeals_profile FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- Enable RLS. No policies: every read/write is server-side via the service role
-- key, which bypasses RLS. anon/authenticated are denied by default (and their
-- grants are revoked below), so appeal reasons/emails are never exposed to the
-- public key. A prior `USING (true)` world-read policy was dropped — it granted
-- access to no role that needs it and would have leaked every row the moment
-- anon was re-granted (see CLAUDE.md §3).
ALTER TABLE public.appeals ENABLE ROW LEVEL SECURITY;

-- Revoke all from anon/authenticated to ensure write access is only via server actions
REVOKE ALL ON public.appeals FROM anon, authenticated;

-- Index for admin dashboard performance
CREATE INDEX idx_appeals_status ON public.appeals(status);
CREATE INDEX idx_appeals_target ON public.appeals(target_type, target_id);
