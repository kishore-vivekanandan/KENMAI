import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Supabase client for use in Server Components, Route Handlers, and Server Actions.
 * Uses the service role key — bypasses RLS.
 * Access control is enforced at the application layer via Auth.js session checks.
 * Never expose this client or its key to the browser.
 */
export function createClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
