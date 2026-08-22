import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getProfile,
  getSharedOrganizations,
} from "@/features/discovery/queries";
import {
  getNetworkCounts,
  getRelationship,
} from "@/features/connections/queries";
import { RelationshipActions } from "@/features/connections/relationship-actions";
import { OrgChip } from "@/features/discovery/org-chip";
import { CONNECTION_LIMIT, FOLLOWING_LIMIT } from "@/lib/constants";
import { Navbar } from "@/components/navbar";
import { MessageButton } from "@/features/messaging/message-button";

export default async function PersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (id === user.id) redirect("/profile");

  const [profile, shared, relationship, counts] = await Promise.all([
    getProfile(id),
    getSharedOrganizations(id),
    getRelationship(id),
    getNetworkCounts(),
  ]);

  if (!profile) notFound();

  const name = profile.display_name ?? "This person";
  const anyOverlap = shared.some((s) => s.overlapped_in_time);
  const atConnectionLimit = counts.connectionCount >= CONNECTION_LIMIT;
  const atFollowingLimit = counts.followingCount >= FOLLOWING_LIMIT;

  return (
    <>
      <Navbar />
      <div className="k-page">
        <Link href="/dashboard" className="k-back" style={{ marginBottom: "1.5rem", display: "inline-flex" }}>
          ← People from your Kaenmai
        </Link>

        {/* Profile header card */}
        <div className="k-card" style={{ marginBottom: "1.25rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
            {profile.avatar_url ? (
              <Image
                src={profile.avatar_url}
                alt=""
                width={72}
                height={72}
                style={{ borderRadius: "999px", border: "3px solid rgba(13,148,136,0.18)" }}
              />
            ) : (
              <div className="k-avatar-fallback" style={{ width: 72, height: 72, fontSize: "1.6rem" }}>
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h1 style={{ fontSize: "1.3rem", fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.02em", margin: 0 }}>
                {name}
              </h1>
              {profile.headline && (
                <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", margin: "0.2rem 0 0" }}>
                  {profile.headline}
                </p>
              )}
              {profile.location && (
                <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: "0.15rem 0 0" }}>
                  📍 {profile.location}
                </p>
              )}
            </div>
          </div>

          {profile.bio && (
            <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", lineHeight: 1.65, paddingTop: "0.75rem", borderTop: "1px solid var(--card-border)" }}>
              {profile.bio}
            </p>
          )}
        </div>

        {/* Relationship actions */}
        <div style={{ marginBottom: "1.25rem", display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "0.75rem" }}>
          <RelationshipActions
            targetId={id}
            targetName={name}
            initial={relationship}
            atConnectionLimit={atConnectionLimit}
            atFollowingLimit={atFollowingLimit}
          />
          {relationship.connection?.status === "accepted" && (
            <MessageButton otherId={id} />
          )}
        </div>

        {/* Shared affiliations */}
        <section className="k-card">
          <h2 className="k-section-title" style={{ marginBottom: "0.85rem" }}>What you share</h2>
          {shared.length === 0 ? (
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
              You don&rsquo;t share an affiliation with {name} yet.
            </p>
          ) : (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.85rem" }}>
                {shared.map((s) => (
                  <OrgChip key={s.organization_id} name={s.organization_name} />
                ))}
              </div>
              <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                A shared past is a reason to connect — even if you were never there at the same time.
                {anyOverlap && " You were even there during the same period."}
              </p>
            </>
          )}
        </section>
      </div>
    </>
  );
}
