/** A small pill showing a shared organization name. */
export function OrgChip({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-black/[.06] px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-white/[.10] dark:text-zinc-200">
      {name}
    </span>
  );
}
