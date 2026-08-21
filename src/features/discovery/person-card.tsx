import Image from "next/image";
import Link from "next/link";
import { OrgChip } from "./org-chip";
import type { SharedPerson } from "@/lib/types/discovery";

export function PersonCard({ person }: { person: SharedPerson }) {
  const name = person.display_name ?? "Someone";

  return (
    <Link
      href={`/people/${person.profile_id}`}
      className="flex items-start gap-4 rounded-xl border border-black/[.08] p-4 transition-colors hover:bg-black/[.02] dark:border-white/[.12] dark:hover:bg-white/[.04]"
    >
      {person.avatar_url ? (
        <Image
          src={person.avatar_url}
          alt=""
          width={48}
          height={48}
          className="rounded-full"
        />
      ) : (
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-black/[.06] text-lg font-medium dark:bg-white/[.10]">
          {name.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2">
        <div className="flex flex-col">
          <span className="font-semibold">{name}</span>
          {person.headline && (
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              {person.headline}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {person.shared_org_names.map((orgName) => (
            <OrgChip key={orgName} name={orgName} />
          ))}
        </div>
      </div>
    </Link>
  );
}
