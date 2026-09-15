import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { getProfile, getSharedOrganizations } from "@/features/discovery/queries";
import { resolvePresence } from "@/lib/presence";
import { getViewerPresenceEnabled } from "@/lib/presence-queries";
import { PresenceDot } from "@/features/profiles/presence-dot";
import { getNetworkCounts, getRelationship } from "@/features/connections/queries";
import { getUserVattams, getProfileSkills } from "@/features/vattam/queries";
import { getMyAffiliations, getVouchableAffiliations, getVouchCounts } from "@/features/affiliations/queries";
import { AffiliationRow } from "@/features/affiliations/affiliation-row";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";
import { getBlockState } from "@/features/blocks/queries";
import { ProfileActions } from "@/features/connections/profile-actions";
import { OrgChip } from "@/features/discovery/org-chip";
import { SkillChip } from "@/features/discovery/skill-chip";
import { CONNECTION_LIMIT, FOLLOWING_LIMIT } from "@/lib/constants";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import { PostCard } from "@/features/posts/post-card";
import { getPostsByUser } from "@/features/posts/queries";
import type { AvailabilityKind } from "@/lib/types/vattam";

const AVAILABILITY_LABEL: Record<AvailabilityKind, string> = {
  questions:   "Happy to answer questions",
  mentorship:  "Open to mentorship",
  coffee_chat: "Coffee chat",
};

export default async function PersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);
  const userId = session.user.id;

  const [profile, shared, relationship, counts, theirVattams, theirSkills, theirAffiliations, blockState, viewerPresenceEnabled, theirPosts] = await Promise.all([
    getProfile(id),
    getSharedOrganizations(id, userId),
    getRelationship(id, userId),
    getNetworkCounts(userId),
    getUserVattams(id),
    getProfileSkills(id),
    getMyAffiliations(id),
    getBlockState(userId, id),
    getViewerPresenceEnabled(userId),
    getPostsByUser(id, userId),
  ]);

  const isAnyBlock = blockState !== "none";

  // Affiliation trust: which of their affiliations the viewer could confirm
  // (shares the org, hasn't vouched), and the confirmed-vouch count per row for
  // the badge. Fail-soft queries, so a trust hiccup never breaks the profile.
  const [vouchable, vouchCounts] = await Promise.all([
    getVouchableAffiliations(userId, id),
    getVouchCounts(theirAffiliations.map((a) => a.id)),
  ]);
  const vouchableByAffiliation = new Map(vouchable.map((v) => [v.affiliation_id, v]));

  if (!profile) notFound();

  // Suspended users are invisible to others (they can still reach their own
  // profile, though guardDeletionPending redirects them to /account-suspended).
  if (profile.account_status === "suspended" && id !== userId) notFound();

  const name = profile.display_name ?? "This person";
  const presence = resolvePresence(viewerPresenceEnabled, profile.presence_enabled, profile.last_active_at);
  const anyOverlap = shared.some((s) => s.overlapped_in_time);
  const atConnectionLimit = counts.connectionCount >= CONNECTION_LIMIT;
  const atFollowingLimit = counts.followingCount >= FOLLOWING_LIMIT;

  const isConnected = relationship.connection?.status === "accepted";
  // Connections-only: hide bio/skills/Vattams from non-connections (affiliations always visible)
  const isRestrictedView = !isAnyBlock
    && id !== userId
    && profile.profile_visibility === "connections_only"
    && !isConnected;

  return (
    <>
      <Navbar />
      <div className="k-page">
        <Link href="/discovery" className="k-back" style={{ marginBottom: "1.5rem", display: "inline-flex" }}>
          ← Back
        </Link>

        <div className="k-card" style={{ marginBottom: "1.25rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
            <span className="k-avatar-wrap">
              {profile.avatar_url ? (
                <Image src={profile.avatar_url} alt="" width={72} height={72} style={{ borderRadius: "999px", border: "3px solid rgba(13,148,136,0.18)" }} />
              ) : (
                <div className="k-avatar-fallback" style={{ width: 72, height: 72, fontSize: "1.6rem" }}>
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <PresenceDot state={presence} />
            </span>
            <div>
              <h1 style={{ fontSize: "1.3rem", fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em", margin: 0 }}>{name}<VerifiedBadge verified={profile.is_verified} size={18} /></h1>
              {profile.headline && <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", margin: "0.2rem 0 0" }}>{profile.headline}</p>}
              {profile.location && <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: "0.15rem 0 0" }}>📍 {profile.location}</p>}
            </div>
          </div>
          {profile.bio && !isRestrictedView && <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.65, paddingTop: "0.75rem", borderTop: "1px solid var(--card-border)" }}>{profile.bio}</p>}
          {isRestrictedView && (
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", paddingTop: "0.75rem", borderTop: "1px solid var(--card-border)", margin: 0, lineHeight: 1.55 }}>
              Connect with {name} to see their full profile.
            </p>
          )}
        </div>

        {id !== userId && (
          <div style={{ marginBottom: "1.25rem" }}>
            {isAnyBlock && blockState === "i_blocked" ? (
              <ProfileActions
                targetId={id} targetName={name} initial={relationship}
                atConnectionLimit={atConnectionLimit} atFollowingLimit={atFollowingLimit}
                canMessage={false} initialBlocked={true}
              />
            ) : !isAnyBlock ? (
              <ProfileActions
                targetId={id} targetName={name} initial={relationship}
                atConnectionLimit={atConnectionLimit} atFollowingLimit={atFollowingLimit}
                canMessage={relationship.connection?.status === "accepted" || id === process.env.KAENMAI_ADMIN_PROFILE_ID}
                initialBlocked={false}
              />
            ) : null}
          </div>
        )}

        {isAnyBlock && id !== userId && (
          <div className="k-card" style={{ marginBottom: "1.25rem" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", margin: 0 }}>
              {blockState === "i_blocked"
                ? "You have blocked this user. Their profile is hidden."
                : "This profile is not available."}
            </p>
          </div>
        )}

        {!isAnyBlock && id !== userId && (
          <section className="k-card">
            <h2 className="k-section-title" style={{ marginBottom: "0.85rem" }}>What you share</h2>
            {shared.length === 0 ? (
              <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>You don&rsquo;t share an affiliation with {name} yet.</p>
            ) : (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.85rem" }}>
                  {shared.map((s) => <OrgChip key={s.organization_id} name={s.organization_name} />)}
                </div>
                <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                  A shared past is a reason to connect — even if you were never there at the same time.
                  {anyOverlap && " You were even there during the same period."}
                </p>
              </>
            )}
          </section>
        )}

        {!isAnyBlock && theirAffiliations.length > 0 && (
          <section className="k-card" style={{ marginTop: "1.25rem" }}>
            <h2 className="k-section-title" style={{ marginBottom: "0.85rem" }}>Affiliations</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
              {theirAffiliations.map((a) => (
                <AffiliationRow
                  key={a.id}
                  affiliationId={a.id}
                  orgName={a.organizations?.name ?? "Unknown"}
                  orgKind={a.organizations?.kind ?? null}
                  role={a.role}
                  startedOn={a.started_on}
                  endedOn={a.ended_on}
                  tier={a.verification_tier}
                  vouchCount={vouchCounts.get(a.id) ?? 0}
                  canVouch={vouchableByAffiliation.has(a.id)}
                  alreadyVouched={vouchableByAffiliation.get(a.id)?.already_vouched ?? false}
                />
              ))}
            </div>
          </section>
        )}

        {!isAnyBlock && !isRestrictedView && theirVattams.length > 0 && (
          <section className="k-card" style={{ marginTop: "1.25rem" }}>
            <h2 className="k-section-title" style={{ marginBottom: "0.85rem" }}>Vattams</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {theirVattams.map((m) => (
                <div key={m.id}>
                  <Link
                    href={`/discovery/${m.vattam.slug}`}
                    style={{ fontWeight: 600, fontSize: "0.9rem", color: "var(--text-primary)", textDecoration: "none" }}
                  >
                    {m.vattam.emoji} {m.vattam.name}
                  </Link>
                  {m.can_help_with.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem", marginTop: "0.4rem" }}>
                      {m.can_help_with.map((item) => (
                        <span key={item} className="k-chip" style={{ background: "rgba(13,148,136,0.06)", color: "var(--teal)", fontSize: "0.72rem" }}>{item}</span>
                      ))}
                    </div>
                  )}
                  {m.availability.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem", marginTop: "0.35rem" }}>
                      {m.availability.map((a) => (
                        <span key={a} style={{ fontSize: "0.7rem", fontWeight: 500, color: "var(--text-secondary)", border: "1px solid var(--card-border)", borderRadius: "999px", padding: "0.1rem 0.5rem", background: "var(--surface)" }}>
                          {AVAILABILITY_LABEL[a as AvailabilityKind]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {!isAnyBlock && !isRestrictedView && (theirSkills?.skills.length || theirSkills?.interests.length) ? (
          <section className="k-card" style={{ marginTop: "1.25rem" }}>
            <h2 className="k-section-title" style={{ marginBottom: "0.85rem" }}>Interests & Skills</h2>
            {theirSkills.skills.length > 0 && (
              <div style={{ marginBottom: "0.75rem" }}>
                <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.4rem", fontWeight: 600 }}>SKILLS</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                  {theirSkills.skills.map((s) => (
                    <SkillChip key={s} skill={s} />
                  ))}
                </div>
              </div>
            )}
            {theirSkills.interests.length > 0 && (
              <div>
                <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.4rem", fontWeight: 600 }}>INTERESTS</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                  {theirSkills.interests.map((i) => (
                    <span key={i} className="k-chip">{i}</span>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : null}

        {!isAnyBlock && isConnected && theirPosts.length > 0 && (
          <section className="k-card" style={{ marginTop: "1.25rem" }}>
            <h2 className="k-section-title" style={{ marginBottom: "0.85rem" }}>Posts</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {theirPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={userId}
                />
              ))}
            </div>
          </section>
        )}
      </div>
      <BottomNav />
    </>
  );
}
