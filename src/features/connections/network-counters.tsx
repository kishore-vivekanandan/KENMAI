import { CONNECTION_LIMIT, FOLLOWING_LIMIT } from "@/lib/constants";

/** Shows "Connections 59/150 · Following 250/1,000", warning-tinted near cap. */
export function NetworkCounters({
  connectionCount,
  followingCount,
}: {
  connectionCount: number;
  followingCount: number;
}) {
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <Counter label="Connections" value={connectionCount} max={CONNECTION_LIMIT} />
      <Counter label="Following" value={followingCount} max={FOLLOWING_LIMIT} />
    </div>
  );
}

function Counter({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  const atLimit = value >= max;
  const near = !atLimit && value >= max * 0.9;
  const tone = atLimit
    ? "border-red-300 text-red-700 dark:border-red-500/40 dark:text-red-300"
    : near
      ? "border-amber-300 text-amber-700 dark:border-amber-500/40 dark:text-amber-300"
      : "border-black/[.12] text-zinc-600 dark:border-white/[.16] dark:text-zinc-300";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 ${tone}`}
    >
      {label}{" "}
      <span className="font-medium">
        {value.toLocaleString()}/{max.toLocaleString()}
      </span>
    </span>
  );
}
