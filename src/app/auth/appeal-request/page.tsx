import { auth } from "@/auth";
import { AppealForm } from "./appeal-form";

/**
 * Appeal form entry point. Pre-fills what we know so the appellant only writes
 * the reason: the email/profile from the session (a logged-in user whose content
 * was removed), and the target type/id from the deep-link the removed-content
 * banner builds (?type=post&id=...). A suspended user who can't log in has no
 * session — the form still works, they just fill the email in themselves.
 *
 * searchParams is a Promise in Next 16 — awaited here.
 */
export default async function AppealRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; id?: string }>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);

  const type =
    params.type === "account" || params.type === "post" || params.type === "comment"
      ? params.type
      : undefined;
  const cameFromContent = !!(type && params.id);

  return (
    <AppealForm
      email={session?.user?.email ?? ""}
      profileId={session?.user?.id ?? ""}
      type={type}
      targetId={params.id}
      cameFromContent={cameFromContent}
    />
  );
}
