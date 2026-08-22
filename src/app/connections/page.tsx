import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getMyConnections,
  getNetworkCounts,
  getPendingRequests,
} from "@/features/connections/queries";
import { RequestActions } from "@/features/connections/request-actions";
import { DisconnectButton } from "@/features/connections/disconnect-button";
import { NetworkCounters } from "@/features/connections/network-counters";
import type {
  ConnectionPerson,
  IncomingRequest,
} from "@/lib/types/connections";

export default async function ConnectionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [requests, connections, counts] = await Promise.all([
    getPendingRequests(),
    getMyConnections(),
    getNetworkCounts(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-12 font-sans">
      <div className="flex flex-col gap-3">
        <Link
          href="/dashboard"
          className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          ← People from your Kaenmai
        </Link>
        <NetworkCounters
          connectionCount={counts.connectionCount}
          followingCount={counts.followingCount}
        />
      </div>

      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Connection requests
        </h1>
        {requests.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No pending requests.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {requests.map((req) => (
              <RequestRow key={req.id} request={req} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Your connections</h2>
        {connections.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No connections yet. Find people you share an affiliation with on your{" "}
            <Link href="/dashboard" className="underline">
              feed
            </Link>
            .
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {connections.map((person) => (
              <ConnectionRow key={person.profile_id} person={person} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function RequestRow({ request }: { request: IncomingRequest }) {
  const name = request.requester.display_name ?? "Someone";
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-black/[.08] p-4 dark:border-white/[.12]">
      <div className="flex items-center gap-3">
        <Avatar url={request.requester.avatar_url} name={name} />
        <div className="flex flex-col">
          <Link
            href={`/people/${request.requester.profile_id}`}
            className="font-semibold hover:underline"
          >
            {name}
          </Link>
          {request.requester.headline && (
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              {request.requester.headline}
            </span>
          )}
        </div>
      </div>
      {request.note && (
        <p className="rounded-lg bg-black/[.04] px-3 py-2 text-sm text-zinc-700 dark:bg-white/[.06] dark:text-zinc-300">
          “{request.note}”
        </p>
      )}
      <RequestActions requestId={request.id} />
    </li>
  );
}

function ConnectionRow({ person }: { person: ConnectionPerson }) {
  const name = person.display_name ?? "Someone";
  return (
    <li className="flex items-center gap-3 rounded-xl border border-black/[.08] p-4 dark:border-white/[.12]">
      <Link
        href={`/people/${person.profile_id}`}
        className="flex flex-1 items-center gap-3"
      >
        <Avatar url={person.avatar_url} name={name} />
        <div className="flex flex-col">
          <span className="font-semibold">{name}</span>
          {person.headline && (
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              {person.headline}
            </span>
          )}
        </div>
      </Link>
      <DisconnectButton otherId={person.profile_id} />
    </li>
  );
}

function Avatar({ url, name }: { url: string | null; name: string }) {
  if (url) {
    return (
      <Image src={url} alt="" width={44} height={44} className="rounded-full" />
    );
  }
  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black/[.06] font-medium dark:bg-white/[.10]">
      {name.charAt(0).toUpperCase()}
    </div>
  );
}
