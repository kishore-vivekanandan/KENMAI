import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { getPeopleWithSharedPast } from "@/features/discovery/queries";
import { getNetworkCounts } from "@/features/connections/queries";
import { PersonCard } from "@/features/discovery/person-card";
import { NetworkCounters } from "@/features/connections/network-counters";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [people, counts] = await Promise.all([
    getPeopleWithSharedPast(),
    getNetworkCounts(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-12 font-sans">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/feed"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Feed
          </Link>
          <Link
            href="/profile"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Your profile
          </Link>
          <Link
            href="/connections"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Connections
          </Link>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Sign out
          </button>
        </form>
      </header>

      <NetworkCounters
        connectionCount={counts.connectionCount}
        followingCount={counts.followingCount}
      />

      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          People from your Kaenmai
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          People you share an affiliation with — a company, a university, a community.
        </p>
      </div>

      {people.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="flex flex-col gap-3">
          {people.map((person) => (
            <PersonCard key={person.profile_id} person={person} />
          ))}
        </div>
      )}
    </main>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-black/[.12] px-6 py-12 text-center dark:border-white/[.16]">
      <p className="max-w-sm text-zinc-600 dark:text-zinc-400">
        No shared connections yet. Add the companies, universities, and
        communities you&rsquo;ve been part of — that&rsquo;s how Kaenmai finds
        people you share an affiliation with.
      </p>
      <Link
        href="/profile"
        className="flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
      >
        Add your affiliations →
      </Link>
    </div>
  );
}
