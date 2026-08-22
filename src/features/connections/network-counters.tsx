import { CONNECTION_LIMIT, FOLLOWING_LIMIT } from "@/lib/constants";

export function NetworkCounters({
  connectionCount,
  followingCount,
}: {
  connectionCount: number;
  followingCount: number;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
      <Counter label="Connections" value={connectionCount} max={CONNECTION_LIMIT} />
      <Counter label="Following" value={followingCount} max={FOLLOWING_LIMIT} />
    </div>
  );
}

function Counter({ label, value, max }: { label: string; value: number; max: number }) {
  const atLimit = value >= max;
  const near = !atLimit && value >= max * 0.9;
  const cls = atLimit ? "k-counter k-counter-limit" : near ? "k-counter k-counter-warn" : "k-counter";

  return (
    <span className={cls}>
      {label}{" "}
      <strong style={{ fontWeight: 600 }}>
        {value.toLocaleString()}/{max.toLocaleString()}
      </strong>
    </span>
  );
}
