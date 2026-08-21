import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16 text-center font-sans">
      <header className="flex justify-end">
        <form action={signOut}>
          <button
            type="submit"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Sign out
          </button>
        </form>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">
            Your feed is coming soon
          </h1>
          <p className="max-w-md text-zinc-600 dark:text-zinc-400">
            Once you add where you&rsquo;ve been, KENMAI will surface people you
            share a past with — and what they&rsquo;re up to.
          </p>
        </div>

        <Link
          href="/profile"
          className="flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-90"
        >
          Complete your profile →
        </Link>
      </div>
    </main>
  );
}
