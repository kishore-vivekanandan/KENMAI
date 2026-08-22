import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for use in Client Components (browser).
 *
 * Reads the public URL and anon key, which are safe to expose to the browser
 * because Row Level Security governs what the anon key can actually do.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

/**
 * Returns a Supabase client with the current session JWT injected into
 * the Realtime connection. Required for RLS-filtered postgres_changes
 * subscriptions to work correctly.
 */
export async function createRealtimeClient() {
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    await supabase.realtime.setAuth(session.access_token);
  }
  return supabase;
}
