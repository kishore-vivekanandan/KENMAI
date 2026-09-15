import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { resolvePresence } from "@/lib/presence";
import { getViewerPresenceEnabled } from "@/lib/presence-queries";
import { getPeopleWithSharedPast } from "@/features/discovery/queries";
import { getProfileSkills } from "@/features/vattam/queries";
import { PersonCard } from "@/features/discovery/person-card";
import { DiscoveryTabs } from "@/features/discovery/discovery-tabs";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default async function DiscoveryPeoplePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);
  const userId = session.user.id;

  const [people, viewerPresenceEnabled, viewerSkills] = await Promise.all([
    getPeopleWithSharedPast(userId),
    getViewerPresenceEnabled(userId),
    getProfileSkills(userId),
  ]);
  const now = Date.now(); // eslint-disable-line react-hooks/purity

  // Skill matching keys off the viewer's interests — with none set, nobody's
  // skills can match, so surface a nudge rather than a silently signal-less list.
  const hasInterests = (viewerSkills?.interests.length ?? 0) > 0;

  return (
    <>
      <Navbar active="discover" />
      <div className="k-page">
        <div style={{ marginBottom: "1.75rem" }}>
          <h1 className="k-page-title">People</h1>
          <p style={{ marginTop: "0.35rem", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
            People you share a past with, ranked by shared affiliations and
            confirmed vouches. When someone&rsquo;s skills match your interests,
            we&rsquo;ll highlight it.
          </p>
        </div>

        <DiscoveryTabs />

        {people.length === 0 ? (
          <EmptyPeopleState />
        ) : (
          <>
            {!hasInterests && <AddInterestsNudge />}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {people.map((person) => (
                <PersonCard
                  key={person.profile_id}
                  person={person}
                  presence={resolvePresence(viewerPresenceEnabled, person.presence_enabled, person.last_active_at, now)}
                />
              ))}
            </div>
          </>
        )}
      </div>
      <BottomNav active="discover" />
    </>
  );
}

function AddInterestsNudge() {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "0.6rem",
        marginBottom: "1rem",
        padding: "0.75rem 0.9rem",
        borderRadius: "10px",
        border: "1px solid rgba(13,148,136,0.25)",
        background: "rgba(13,148,136,0.06)",
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: "0.1rem" }} aria-hidden>
        <path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2Z" />
      </svg>
      <p style={{ fontSize: "0.83rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.55 }}>
        Add what you&rsquo;d like to learn to your{" "}
        <a href="/profile" style={{ color: "var(--teal)", fontWeight: 500 }}>profile</a>{" "}
        and we&rsquo;ll highlight people whose skills match your interests.
      </p>
    </div>
  );
}

function EmptyPeopleState() {
  return (
    <div className="k-empty">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
      <p>
        No one in your affiliation network is here yet. As more people who share
        your past join, they&rsquo;ll appear here — with the most valuable matches
        on top.
      </p>
      <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: 0 }}>
        Add the companies, universities, and communities you&rsquo;ve been part of —
        and the skills you can offer — on your{" "}
        <a href="/profile" style={{ color: "var(--teal)" }}>profile</a>{" "}
        to improve matches.
      </p>
    </div>
  );
}
