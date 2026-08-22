import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getMyConnections,
  getNetworkCounts,
  getPendingRequests,
} from "@/features/connections/queries";
import { RequestActions } from "@/features/connections/request-actions";
import { DisconnectButton } from "@/features/connections/disconnect-button";
import { NetworkCounters } from "@/features/connections/network-counters";
import { Navbar } from "@/components/navbar";
import type {
  ConnectionPerson,
  IncomingRequest,
} from "@/lib/types/connections";

export default async function ConnectionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [requests, connections, counts] = await Promise.all([
    getPendingRequests(),
    getMyConnections(),
    getNetworkCounts(),
  ]);

  return (
    <>
      <Navbar active="connections" />
      <div className="k-page">
        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
          <h1 className="k-page-title">Connections</h1>
          <NetworkCounters
            connectionCount={counts.connectionCount}
            followingCount={counts.followingCount}
          />
        </div>

        {/* Pending requests */}
        <section style={{ marginBottom: "2rem" }}>
          <h2 className="k-section-title" style={{ marginBottom: "1rem" }}>
            Connection requests
            {requests.length > 0 && (
              <span style={{
                marginLeft: "0.5rem", display: "inline-flex", alignItems: "center",
                justifyContent: "center", width: "20px", height: "20px",
                borderRadius: "999px", background: "var(--teal)", color: "#fff",
                fontSize: "0.7rem", fontWeight: 700, verticalAlign: "middle",
              }}>
                {requests.length}
              </span>
            )}
          </h2>
          {requests.length === 0 ? (
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>No pending requests.</p>
          ) : (
            <ul style={{ display: "flex", flexDirection: "column", gap: "0.75rem", listStyle: "none", padding: 0 }}>
              {requests.map((req) => (
                <RequestRow key={req.id} request={req} />
              ))}
            </ul>
          )}
        </section>

        {/* Accepted connections */}
        <section>
          <h2 className="k-section-title" style={{ marginBottom: "1rem" }}>
            Your connections
          </h2>
          {connections.length === 0 ? (
            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
              No connections yet. Find people you share an affiliation with on your{" "}
              <Link href="/discovery" style={{ color: "var(--teal)", textDecoration: "none", fontWeight: 500 }}>
                Discover
              </Link>{" "}
              page.
            </p>
          ) : (
            <ul style={{ display: "flex", flexDirection: "column", gap: "0.6rem", listStyle: "none", padding: 0 }}>
              {connections.map((person) => (
                <ConnectionRow key={person.profile_id} person={person} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function RequestRow({ request }: { request: IncomingRequest }) {
  const name = request.requester.display_name ?? "Someone";
  return (
    <li className="k-card">
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
        <Avatar url={request.requester.avatar_url} name={name} size={44} />
        <div>
          <Link
            href={`/people/${request.requester.profile_id}`}
            style={{ fontWeight: 600, color: "var(--text-primary)", textDecoration: "none" }}
          >
            {name}
          </Link>
          {request.requester.headline && (
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0.1rem 0 0" }}>
              {request.requester.headline}
            </p>
          )}
        </div>
      </div>
      {request.note && (
        <p style={{
          borderRadius: "8px", background: "var(--surface)", padding: "0.6rem 0.85rem",
          fontSize: "0.85rem", color: "var(--text-secondary)", fontStyle: "italic",
          marginBottom: "0.75rem", borderLeft: "3px solid var(--teal)",
        }}>
          &ldquo;{request.note}&rdquo;
        </p>
      )}
      <RequestActions requestId={request.id} />
    </li>
  );
}

function ConnectionRow({ person }: { person: ConnectionPerson }) {
  const name = person.display_name ?? "Someone";
  return (
    <li className="k-card" style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.9rem 1rem" }}>
      <Link
        href={`/people/${person.profile_id}`}
        style={{ display: "flex", flex: 1, alignItems: "center", gap: "0.75rem", textDecoration: "none" }}
      >
        <Avatar url={person.avatar_url} name={name} size={40} />
        <div>
          <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.9rem" }}>{name}</span>
          {person.headline && (
            <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", margin: "0.1rem 0 0" }}>
              {person.headline}
            </p>
          )}
        </div>
      </Link>
      <DisconnectButton otherId={person.profile_id} />
    </li>
  );
}

function Avatar({ url, name, size }: { url: string | null; name: string; size: number }) {
  if (url) {
    return <Image src={url} alt="" width={size} height={size} style={{ borderRadius: "999px" }} />;
  }
  return (
    <div className="k-avatar-fallback" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}
