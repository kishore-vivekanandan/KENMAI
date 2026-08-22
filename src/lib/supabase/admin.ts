import { createClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client for server-side use only.
 * Bypasses RLS — access control is enforced at the application layer via Auth.js session.
 * Never expose this to the browser.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
