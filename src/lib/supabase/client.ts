import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

// Cache the Supabase JWT in sessionStorage — fetched once per browser session
let cachedToken: string | null = null;
let tokenFetchPromise: Promise<string | null> | null = null;

async function getRealtimeToken(): Promise<string | null> {
  // Return cached token if still valid (check every 45 min)
  if (cachedToken) return cachedToken;

  // Deduplicate concurrent fetches
  if (tokenFetchPromise) return tokenFetchPromise;

  tokenFetchPromise = fetch("/api/realtime-token")
    .then(async (res) => {
      if (!res.ok) return null;
      const { token } = await res.json();
      if (token) cachedToken = token;
      // Clear cache after 45 minutes (tokens last 1 hour)
      setTimeout(() => { cachedToken = null; tokenFetchPromise = null; }, 45 * 60 * 1000);
      return token ?? null;
    })
    .catch(() => null)
    .finally(() => { tokenFetchPromise = null; });

  return tokenFetchPromise;
}

/**
 * Returns a Supabase client with a valid user JWT injected for Realtime.
 * The token is fetched once and cached for 45 minutes.
 */
export async function createRealtimeClient() {
  const supabase = createClient();
  const token = await getRealtimeToken();
  if (token) {
    await supabase.realtime.setAuth(token);
  }
  return supabase;
}
