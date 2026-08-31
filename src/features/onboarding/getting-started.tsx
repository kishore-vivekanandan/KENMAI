import Link from "next/link";

/**
 * First-run getting-started checklist on the feed. Ticks off the three actions
 * that unlock Kaenmai's value; hides itself entirely once all are done. Driven
 * by real data passed from the feed page — no new state or tracking.
 */
export function GettingStarted({
  hasAffiliation,
  inAVattam,
  profileComplete,
}: {
  hasAffiliation: boolean;
  inAVattam: boolean;
  profileComplete: boolean;
}) {
  const items = [
    { done: hasAffiliation, label: "Add an affiliation", hint: "Where you've been — this is what connects you to people.", href: "/profile" },
    { done: inAVattam, label: "Join a Vattam", hint: "An interest circle where you can ask, offer, and meet peers.", href: "/discovery" },
    { done: profileComplete, label: "Complete your profile", hint: "Add your name and headline so people know who you are.", href: "/profile" },
  ];

  if (items.every((i) => i.done)) return null;

  const doneCount = items.filter((i) => i.done).length;

  return (
    <div style={{ background: "rgba(13,148,136,0.05)", border: "1px solid rgba(13,148,136,0.2)", borderRadius: "12px", padding: "1rem 1.1rem", marginBottom: "1rem" }}>
      <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.15rem" }}>
        Get set up on Kaenmai
      </p>
      <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: "0 0 0.85rem" }}>
        {doneCount} of {items.length} done
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
        {items.map((item) => (
          <div key={item.label} style={{ display: "flex", alignItems: "flex-start", gap: "0.6rem" }}>
            <span
              aria-hidden
              style={{
                width: 18, height: 18, borderRadius: "999px", flexShrink: 0, marginTop: "0.1rem",
                display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem",
                border: item.done ? "none" : "1.5px solid var(--card-border)",
                background: item.done ? "var(--teal)" : "transparent",
                color: "#fff",
              }}
            >
              {item.done ? "✓" : ""}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              {item.done ? (
                <p style={{ fontSize: "0.83rem", color: "var(--text-muted)", margin: 0, textDecoration: "line-through" }}>{item.label}</p>
              ) : (
                <Link href={item.href} style={{ fontSize: "0.83rem", fontWeight: 600, color: "var(--teal)", textDecoration: "none" }}>
                  {item.label} →
                </Link>
              )}
              {!item.done && (
                <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", margin: "0.1rem 0 0", lineHeight: 1.5 }}>{item.hint}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
