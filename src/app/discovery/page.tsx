import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getPeopleWithSharedPast } from "@/features/discovery/queries";
import { getNetworkCounts } from "@/features/connections/queries";
import { PersonCard } from "@/features/discovery/person-card";
import { NetworkCounters } from "@/features/connections/network-counters";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [people, counts] = await Promise.all([
    getPeopleWithSharedPast(session.user.id),
    getNetworkCounts(session.user.id),
  ]);

  return (
    <>
      <Navbar active="discover" />
      <div className="k-page">
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "1.75rem", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <h1 className="k-page-title">People from your Affiliations</h1>
            <p style={{ marginTop: "0.35rem", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
              People you share an affiliation with — a company, a university, a community.
            </p>
          </div>
          <NetworkCounters
            connectionCount={counts.connectionCount}
            followingCount={counts.followingCount}
          />
        </div>

        {people.length === 0 ? (
          <EmptyState />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {people.map((person) => (
              <PersonCard key={person.profile_id} person={person} />
            ))}
          </div>
        )}
      </div>
      <BottomNav active="discover" />
    </>
  );
}

function EmptyState() {
  return (
    <div className="k-empty">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
      <p>
        No shared connections yet. Add the companies, universities, and
        communities you&rsquo;ve been part of — that&rsquo;s how Kaenmai finds
        people you share an affiliation with.
      </p>
      <Link href="/profile" className="k-btn-primary">
        Add your affiliations →
      </Link>
    </div>
  );
}
