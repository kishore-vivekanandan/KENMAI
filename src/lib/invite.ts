/**
 * Returns true if the given email is on the invite list.
 * The list is stored in KAENMAI_INVITE_EMAILS as a comma-separated
 * string of lowercase email addresses. Comparison is case-insensitive.
 *
 * When the env var is absent or empty, ALL emails are allowed — so the
 * gate is a no-op in local development unless you set the variable.
 */
export function isInvited(email: string | null | undefined): boolean {
  const raw = process.env.KAENMAI_INVITE_EMAILS ?? "";
  if (!raw.trim()) return true; // no list configured → open access

  const allowed = new Set(
    raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
  );
  return allowed.has((email ?? "").trim().toLowerCase());
}
