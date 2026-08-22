import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

// Alias for Realtime subscriptions — same anon client.
// Filters are enforced client-side since we no longer use Supabase Auth JWTs.
export function createRealtimeClient() {
  return createClient();
}
