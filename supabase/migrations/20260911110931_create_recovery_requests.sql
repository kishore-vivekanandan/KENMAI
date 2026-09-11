-- Recovery requests for users who lost access to OAuth accounts.
-- Users can submit a request (INSERT), but cannot read or update them.
-- Admin reviews and manages requests via server-side logic (service role).

CREATE TABLE public.recovery_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamp with time zone DEFAULT now(),
    requested_email text NOT NULL,
    contact_email text NOT NULL,
    full_name text NOT NULL,
    proof_text text NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    admin_notes text
);

-- Enable RLS
ALTER TABLE public.recovery_requests ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can submit a recovery request
CREATE POLICY "Enable insert for all users" 
ON public.recovery_requests FOR INSERT 
WITH CHECK (true);

-- All other operations (SELECT, UPDATE, DELETE) are restricted to service role 
-- by default as no other policies are created.
