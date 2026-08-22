import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client for use in Server Components, Route Handlers, and Server Actions.
 * Uses the service role key — bypasses RLS.
 * Access control is enforced at the application layer via Auth.js session checks.
 * Never expose this client or its key to the browser.
 */
export function createClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
