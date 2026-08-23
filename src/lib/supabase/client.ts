import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

// Realtime uses anon key with client-side row filtering.
// postgres_changes with world_read RLS delivers all rows to the client;
// we filter by userId/conversationId in the callback.
export function createRealtimeClient() {
  return createClient();
}
