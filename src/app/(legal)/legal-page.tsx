import type { ReactNode } from "react";
import Link from "next/link";

/**
 * Shared shell for the legal pages (privacy, terms). Plain, readable prose
 * layout — these exist to be linked from the Google OAuth consent screen and
 * read by users, not to be marketing pages.
 */
export function LegalPage({
  title,
  lastUpdated,
  children,
}: {
  title: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16 font-sans">
      <div className="flex flex-col gap-1">
        <Link
          href="/"
          className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          ← Kaenmai
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-zinc-500">Last updated: {lastUpdated}</p>
      </div>
      <div className="flex flex-col gap-4 leading-7 text-zinc-700 dark:text-zinc-300 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-black [&_h2]:dark:text-zinc-100 [&_a]:underline">
        {children}
      </div>
    </main>
  );
}
