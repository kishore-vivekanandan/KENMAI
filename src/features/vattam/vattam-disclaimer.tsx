import type { ReactElement } from "react";

/**
 * Fine-print advice disclaimer for a Vattam, shown only on the Vattam detail
 * page (never on the discovery card or in the Kalam feed). Renders nothing when
 * the Vattam has no disclaimer — most circles don't. The binding version lives
 * in the Terms of Service; this surfaces it where a member reads the circle.
 */
export function VattamDisclaimer({
  disclaimer,
}: {
  disclaimer: string | null;
}): ReactElement | null {
  if (!disclaimer) return null;

  return (
    <p
      role="note"
      style={{
        fontSize: "0.72rem",
        color: "var(--text-muted)",
        lineHeight: 1.5,
        margin: "0.85rem 0 0",
        fontStyle: "italic",
      }}
    >
      {disclaimer}
    </p>
  );
}
