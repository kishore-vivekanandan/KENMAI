import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { getMyAffiliations } from "@/features/affiliations/queries";
import { ProfileForm } from "@/features/profiles/profile-form";
import { AffiliationList } from "@/features/affiliations/affiliation-list";
import { AddAffiliation } from "@/features/affiliations/add-affiliation";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, affiliations] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, avatar_url, headline, location, bio")
      .eq("id", user.id)
      .single(),
    getMyAffiliations(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-6 py-12 font-sans">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
            People
          </Link>
          <Link href="/feed" className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
            Feed
          </Link>
          <Link href="/connections" className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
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

      <section className="flex items-center gap-4">
        {profile?.avatar_url && (
          <Image
            src={profile.avatar_url}
            alt=""
            width={64}
            height={64}
            className="rounded-full"
          />
        )}
        <div className="flex flex-col">
          <h1 className="text-2xl font-semibold tracking-tight">
            {profile?.display_name ?? user.email}
          </h1>
          <span className="text-sm text-zinc-500">{user.email}</span>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Your profile</h2>
        <ProfileForm
          displayName={profile?.display_name ?? null}
          headline={profile?.headline ?? null}
          location={profile?.location ?? null}
          bio={profile?.bio ?? null}
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Your affiliations</h2>
        <AffiliationList affiliations={affiliations} />
      </section>

      <section className="flex flex-col gap-4 rounded-xl border border-black/[.08] p-5 dark:border-white/[.12]">
        <h2 className="text-lg font-semibold">Add an affiliation</h2>
        <AddAffiliation />
      </section>
    </main>
  );
}
