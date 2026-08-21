import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Profile row is created automatically on signup by the handle_new_user
  // trigger; read it for the display name and avatar.
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url, headline")
    .eq("id", user.id)
    .single();

  const displayName = profile?.display_name ?? user.email ?? "there";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-zinc-50 px-6 py-24 text-center font-sans dark:bg-black">
      <div className="flex flex-col items-center gap-4">
        {profile?.avatar_url && (
          <Image
            src={profile.avatar_url}
            alt=""
            width={72}
            height={72}
            className="rounded-full"
          />
        )}
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Welcome, {displayName}
        </h1>
        {profile?.headline && (
          <p className="text-zinc-600 dark:text-zinc-400">{profile.headline}</p>
        )}
        <p className="text-sm text-zinc-500 dark:text-zinc-500">
          Signed in as {user.email}
        </p>
      </div>

      <form action={signOut}>
        <button
          type="submit"
          className="flex h-12 items-center justify-center rounded-full border border-solid border-black/[.08] px-6 font-medium transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a]"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
