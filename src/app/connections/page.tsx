import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { resolvePresence, type PresenceState } from "@/lib/presence";
import { getViewerPresenceEnabled } from "@/lib/presence-queries";
import { PresenceDot } from "@/features/profiles/presence-dot";
import {
  getMyConnections,
  getNetworkCounts,
  getPendingRequests,
  getFollowing,
} from "@/features/connections/queries";
import { RequestActions } from "@/features/connections/request-actions";
import { getVouchableAffiliations } from "@/features/affiliations/queries";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";
import type { VouchableAffiliation } from "@/lib/types/affiliations";
import { DisconnectButton } from "@/features/connections/disconnect-button";
import { UnfollowButton } from "@/features/connections/unfollow-button";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import type { ConnectionPerson, IncomingRequest } from "@/lib/types/connections";

export default async function ConnectionsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);
  const userId = session.user.id;

  const [requests, connections, counts, following, viewerPresenceEnabled] = await Promise.all([
    getPendingRequests(userId),
    getMyConnections(userId),
    getNetworkCounts(userId),
    getFollowing(userId),
    getViewerPresenceEnabled(userId),
  ]);
  const now = Date.now(); // eslint-disable-line react-hooks/purity

  // For each pending request, the requester's affiliations the viewer shares
  // and could confirm — powers the optional vouch-on-connect checkboxes.
  const vouchableByRequest = new Map<string, VouchableAffiliation[]>(
    await Promise.all(
      requests.map(
        async (r) =>
          [r.id, await getVouchableAffiliations(userId, r.requester.profile_id)] as const,
      ),
    ),
  );

  return (
    <>
      <Navbar active="connections" />
      <div className="k-page">
        <h1 className="k-page-title" style={{ marginBottom: "2rem" }}>Connections</h1>

        {/* Connection requests */}
        <section style={{ marginBottom: "2rem" }}>
          <h2 className="k-section-title" style={{ marginBottom: "1rem" }}>
            Connection requests
            {requests.length > 0 && (
              <span style={{ marginLeft: "0.5rem", display: "inline-flex", alignItems: "center", justifyContent: "center", width: "20px", height: "20px", borderRadius: "999px", background: "var(--teal)", color: "#fff", fontSize: "0.7rem", fontWeight: 700, verticalAlign: "middle" }}>
                {requests.length}
              </span>
            )}
          </h2>
          {requests.length === 0 ? (
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>No pending requests.</p>
          ) : (
            <ul style={{ display: "flex", flexDirection: "column", gap: "0.75rem", listStyle: "none", padding: 0 }}>
              {requests.map((req) => <RequestRow key={req.id} request={req} vouchable={vouchableByRequest.get(req.id) ?? []} viewerPresenceEnabled={viewerPresenceEnabled} now={now} />)}
            </ul>
          )}
        </section>

        {/* Your connections */}
        <section style={{ marginBottom: "2rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "1rem" }}>
            <h2 className="k-section-title">Your connections</h2>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-muted)", background: "var(--surface)", border: "1.5px solid var(--card-border)", borderRadius: "999px", padding: "0.15rem 0.6rem" }}>
              {counts.connectionCount} / 150
            </span>
          </div>
          {connections.length === 0 ? (
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
              No connections yet. Find people you share an affiliation with on your{" "}
              <Link href="/discovery/people" style={{ color: "var(--teal)", textDecoration: "none", fontWeight: 500 }}>Discover</Link> page.
            </p>
          ) : (
            <ul style={{ display: "flex", flexDirection: "column", gap: "0.6rem", listStyle: "none", padding: 0 }}>
              {connections.map((person) => (
                <PersonRow key={person.profile_id} person={person} viewerPresenceEnabled={viewerPresenceEnabled} now={now}>
                  <DisconnectButton otherId={person.profile_id} />
                </PersonRow>
              ))}
            </ul>
          )}
        </section>

        {/* Following */}
        <section>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "1rem" }}>
            <h2 className="k-section-title">Following</h2>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-muted)", background: "var(--surface)", border: "1.5px solid var(--card-border)", borderRadius: "999px", padding: "0.15rem 0.6rem" }}>
              {counts.followingCount} / 1,000
            </span>
          </div>
          {following.length === 0 ? (
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
              You&rsquo;re not following anyone yet. Follow people on the{" "}
              <Link href="/discovery/people" style={{ color: "var(--teal)", textDecoration: "none", fontWeight: 500 }}>Discover</Link> page.
            </p>
          ) : (
            <ul style={{ display: "flex", flexDirection: "column", gap: "0.6rem", listStyle: "none", padding: 0 }}>
              {following.map((person) => (
                <PersonRow key={person.profile_id} person={person} viewerPresenceEnabled={viewerPresenceEnabled} now={now}>
                  <UnfollowButton targetId={person.profile_id} />
                </PersonRow>
              ))}
            </ul>
          )}
        </section>
      </div>
      <BottomNav active="connections" />
    </>
  );
}

function RequestRow({ request, vouchable, viewerPresenceEnabled, now }: { request: IncomingRequest; vouchable: VouchableAffiliation[]; viewerPresenceEnabled: boolean; now: number }) {
  const name = request.requester.display_name ?? "Someone";
  const presence = resolvePresence(viewerPresenceEnabled, request.requester.presence_enabled, request.requester.last_active_at, now);
  return (
    <li className="k-card">
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
        <Avatar url={request.requester.avatar_url} name={name} size={44} presence={presence} />
        <div>
          <Link href={`/people/${request.requester.profile_id}`} style={{ fontWeight: 600, color: "var(--text-primary)", textDecoration: "none" }}>{name}</Link><VerifiedBadge verified={request.requester.is_verified} />
          {request.requester.headline && <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0.1rem 0 0" }}>{request.requester.headline}</p>}
        </div>
      </div>
      {request.note && (
        <p style={{ borderRadius: "8px", background: "var(--surface)", padding: "0.6rem 0.85rem", fontSize: "0.85rem", color: "var(--text-secondary)", fontStyle: "italic", marginBottom: "0.75rem", borderLeft: "3px solid var(--teal)" }}>
          &ldquo;{request.note}&rdquo;
        </p>
      )}
      <RequestActions requestId={request.id} vouchable={vouchable} />
    </li>
  );
}

function PersonRow({ person, children, viewerPresenceEnabled, now }: { person: ConnectionPerson; children: React.ReactNode; viewerPresenceEnabled: boolean; now: number }) {
  const name = person.display_name ?? "Someone";
  const presence = resolvePresence(viewerPresenceEnabled, person.presence_enabled, person.last_active_at, now);
  return (
    <li className="k-card" style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.9rem 1rem" }}>
      <Link href={`/people/${person.profile_id}`} style={{ display: "flex", flex: 1, alignItems: "center", gap: "0.75rem", textDecoration: "none" }}>
        <Avatar url={person.avatar_url} name={name} size={40} presence={presence} />
        <div>
          <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.9rem" }}>{name}</span><VerifiedBadge verified={person.is_verified} />
          {person.headline && <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", margin: "0.1rem 0 0" }}>{person.headline}</p>}
        </div>
      </Link>
      {children}
    </li>
  );
}

function Avatar({ url, name, size, presence = null }: { url: string | null; name: string; size: number; presence?: PresenceState | null }) {
  return (
    <span className="k-avatar-wrap">
      {url ? (
        <Image src={url} alt="" width={size} height={size} style={{ borderRadius: "999px" }} />
      ) : (
        <div className="k-avatar-fallback" style={{ width: size, height: size, fontSize: size * 0.4 }}>{name.charAt(0).toUpperCase()}</div>
      )}
      <PresenceDot state={presence} />
    </span>
  );
}

