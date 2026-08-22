export default function Home() {
  return (
    <>
      <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-zinc-50 px-6 py-24 text-center font-sans dark:bg-black">
        <div className="flex flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-1">
            <h1 className="text-5xl font-semibold tracking-tight text-black sm:text-6xl dark:text-zinc-50">
              Kaenmai
            </h1>
            <span
              lang="ta"
              className="text-xl text-zinc-500 dark:text-zinc-400"
            >
              கேண்மை
            </span>
          </div>
          <p className="max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
            Where past connections become future possibilities.
          </p>
        </div>

        <p className="max-w-2xl text-pretty text-zinc-600 dark:text-zinc-400">
          Reconnect with people from your former companies, universities, teams,
          and communities — and turn a shared past into knowledge, mentorship,
          and opportunities.
        </p>

        <div className="mt-4 flex flex-col gap-4 text-base font-medium sm:flex-row">
          <a
            href="/login"
            className="flex h-12 items-center justify-center rounded-full bg-foreground px-6 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc]"
          >
            Get started
          </a>
          <a
            href="/about"
            className="flex h-12 items-center justify-center rounded-full border border-solid border-black/[.08] px-6 transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a]"
          >
            About
          </a>
        </div>
      </main>

      <footer className="flex justify-center gap-6 bg-zinc-50 pb-8 text-sm text-zinc-500 dark:bg-black">
        <a href="/about" className="hover:text-zinc-800 dark:hover:text-zinc-300">
          About
        </a>
        <a href="/privacy" className="hover:text-zinc-800 dark:hover:text-zinc-300">
          Privacy
        </a>
        <a href="/terms" className="hover:text-zinc-800 dark:hover:text-zinc-300">
          Terms
        </a>
      </footer>
    </>
  );
}
