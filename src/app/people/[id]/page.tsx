import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getProfile,
  getSharedOrganizations,
} from "@/features/discovery/queries";
import {
  getNetworkCounts,
  getRelationship,
} from "@/features/connections/queries";
import { RelationshipActions } from "@/features/connections/relationship-actions";
import { OrgChip } from "@/features/discovery/org-chip";
import { CONNECTION_LIMIT, FOLLOWING_LIMIT } from "@/lib/constants";

export default async function PersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Viewing your own page from here isn't meaningful — send to your profile.
  if (id === user.id) redirect("/profile");

  const [profile, shared, relationship, counts] = await Promise.all([
    getProfile(id),
    getSharedOrganizations(id),
    getRelationship(id),
    getNetworkCounts(),
  ]);

  if (!profile) notFound();

  const name = profile.display_name ?? "This person";
  const anyOverlap = shared.some((s) => s.overlapped_in_time);
  const atConnectionLimit = counts.connectionCount >= CONNECTION_LIMIT;
  const atFollowingLimit = counts.followingCount >= FOLLOWING_LIMIT;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-12 font-sans">
      <Link
        href="/dashboard"
        className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
      >
        ← People from your Kaenmai
      </Link>

      <section className="flex items-center gap-4">
        {profile.avatar_url ? (
          <Image
            src={profile.avatar_url}
            alt=""
            width={64}
            height={64}
            className="rounded-full"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/[.06] text-2xl font-medium dark:bg-white/[.10]">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex flex-col">
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          {profile.headline && (
            <span className="text-zinc-500 dark:text-zinc-400">
              {profile.headline}
            </span>
          )}
          {profile.location && (
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              {profile.location}
            </span>
          )}
        </div>
      </section>

      {profile.bio && (
        <p className="text-zinc-700 dark:text-zinc-300">{profile.bio}</p>
      )}

      <RelationshipActions
        targetId={id}
        targetName={name}
        initial={relationship}
        atConnectionLimit={atConnectionLimit}
        atFollowingLimit={atFollowingLimit}
      />

      <section className="flex flex-col gap-3 rounded-xl border border-black/[.08] p-5 dark:border-white/[.12]">
        <h2 className="text-lg font-semibold">What you share</h2>
        {shared.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            You don&rsquo;t share an affiliation with {name} yet.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {shared.map((s) => (
                <OrgChip key={s.organization_id} name={s.organization_name} />
              ))}
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              A shared past is a reason to connect — even if you were never there
              at the same time.
              {anyOverlap && " You were even there during the same period."}
            </p>
          </>
        )}
      </section>
    </main>
  );
}
