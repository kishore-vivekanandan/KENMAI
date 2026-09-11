import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { resolvePresence } from "@/lib/presence";
import { getViewerPresenceEnabled } from "@/lib/presence-queries";
import {
  getVattamBySlug,
  getVattamPeople,
  getVattamMemberCount,
  getVattamMembership,
  getVattamFeed,
} from "@/features/vattam/queries";
import { VattamPersonCard } from "@/features/vattam/vattam-person-card";
import { VattamDisclaimer } from "@/features/vattam/vattam-disclaimer";
import { KalamPostCard } from "@/features/vattam/kalam-post-card";
import { JoinVattamForm } from "@/features/vattam/join-vattam-form";
import { LeaveVattamButton } from "@/features/vattam/leave-vattam-button";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import type { AvailabilityKind } from "@/lib/types/vattam";

export default async function VattamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);
  const userId = session.user.id;

  const vattam = await getVattamBySlug(slug);
  if (!vattam) notFound();

  const [people, memberCount, membership, viewerPresenceEnabled] = await Promise.all([
    getVattamPeople(vattam.id, userId),
    getVattamMemberCount(vattam.id),
    getVattamMembership(vattam.id, userId),
    getViewerPresenceEnabled(userId),
  ]);

  const joined = !!membership;
  const kalamPosts = await getVattamFeed(vattam.id, userId);
  const now = Date.now(); // eslint-disable-line react-hooks/purity

  return (
    <>
      <Navbar active="discover" />
      <div className="k-page">
        <Link
          href="/discovery"
          className="k-back"
          style={{ marginBottom: "1.5rem", display: "inline-flex" }}
        >
          ← Vattams
        </Link>

        <div className="k-card" style={{ marginBottom: "1.25rem" }}>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: "1rem",
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ fontSize: "2rem", lineHeight: 1, marginBottom: "0.4rem" }}>
                {vattam.emoji}
              </div>
              <h1 style={{ fontSize: "1.3rem", fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em", margin: 0 }}>
                {vattam.name}
              </h1>
              {vattam.description && (
                <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: "0.3rem 0 0", lineHeight: 1.6 }}>
                  {vattam.description}
                </p>
              )}
              {vattam.topics.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", margin: "0.7rem 0 0" }}>
                  {vattam.topics.map((topic) => (
                    <span key={topic} className="k-chip">{topic}</span>
                  ))}
                </div>
              )}
              <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.4rem 0 0" }}>
                {memberCount === 0 ? "Be the first to join" : `${memberCount} ${memberCount === 1 ? "member" : "members"}`}
              </p>
            </div>

            {joined && (
              <LeaveVattamButton vattamId={vattam.id} vattamSlug={vattam.slug} />
            )}
          </div>

          <VattamDisclaimer disclaimer={vattam.disclaimer} />

          {/* Join form — or edit form when already a member */}
          <div style={{ marginTop: "1.25rem", paddingTop: "1.25rem", borderTop: "1px solid var(--card-border)" }}>
            <h2 className="k-section-title" style={{ marginBottom: "1rem" }}>
              {joined ? "Update your details" : "Join this Vattam"}
            </h2>
            <JoinVattamForm
              vattamId={vattam.id}
              vattamSlug={vattam.slug}
              existingCanHelpWith={membership?.can_help_with ?? []}
              existingAvailability={(membership?.availability ?? []) as AvailabilityKind[]}
              existingWantToLearn={membership?.want_to_learn ?? ""}
            />
          </div>
        </div>

        <h2 className="k-section-title" style={{ marginBottom: "1rem" }}>
          People in this Vattam
        </h2>

        {people.length === 0 ? (
          <EmptyPeopleState />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {people.map((person) => (
              <VattamPersonCard
                key={person.profile_id}
                person={person}
                presence={resolvePresence(viewerPresenceEnabled, person.presence_enabled, person.last_active_at, now)}
              />
            ))}
          </div>
        )}

        {/* Kalam — the Vattam's field for asks, offers & shares. Secondary to people. */}
        <div style={{ marginTop: "2.5rem" }}>
          <h2 className="k-section-title" style={{ marginBottom: "0.25rem", display: "flex", alignItems: "baseline", gap: "0.5rem", flexWrap: "wrap" }}>
            Kalam
            <span lang="ta" style={{ fontSize: "0.9rem", color: "var(--text-muted)", fontWeight: 500 }}>களம்</span>
          </h2>
          <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", margin: "0 0 1rem" }}>
            Ask · offer · share — from people you share an affiliation with.
          </p>

          {kalamPosts.length === 0 ? (
            <div className="k-empty">
              <p>
                No posts in this Kalam yet. Tag a post with{" "}
                <strong>#{vattam.name}</strong> and mark it as an Ask, Offer, or Share —
                it&rsquo;ll appear here for people who share your affiliations.
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {kalamPosts.map((post) => (
                <KalamPostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>
      </div>
      <BottomNav active="discover" />
    </>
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
        No one in your affiliation network has joined this Vattam yet. Be the
        first — others who share your past will find you here.
      </p>
      <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: 0 }}>
        Add the companies, universities, and communities you&rsquo;ve been part
        of on your{" "}
        <a href="/profile" style={{ color: "var(--teal)" }}>profile</a>{" "}
        to improve matches.
      </p>
    </div>
  );
}
