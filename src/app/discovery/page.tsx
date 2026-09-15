import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { getAllVattams, getUserVattams } from "@/features/vattam/queries";
import { VattamCard } from "@/features/vattam/vattam-card";
import { DiscoveryTabs } from "@/features/discovery/discovery-tabs";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default async function DiscoveryPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);
  const userId = session.user.id;

  const [vattams, myMemberships] = await Promise.all([
    getAllVattams(),
    getUserVattams(userId),
  ]);

  const joinedIds = new Set(myMemberships.map((m) => m.vattam_id));
  const sortedVattams = [...vattams].sort((a, b) => {
    const aJoined = joinedIds.has(a.id) ? 0 : 1;
    const bJoined = joinedIds.has(b.id) ? 0 : 1;
    return aJoined - bJoined;
  });

  return (
    <>
      <Navbar active="discover" />
      <div className="k-page">
        <div style={{ marginBottom: "1.75rem" }}>
          <h1 className="k-page-title">Vattams</h1>
          <p
            style={{
              marginTop: "0.35rem",
              fontSize: "0.88rem",
              color: "var(--text-secondary)",
            }}
          >
            Circles of people who share an interest — filtered to those you can
            reach through your affiliations.
          </p>
        </div>

        <DiscoveryTabs />

        {vattams.length === 0 ? (
          <div className="k-empty">
            <p>No Vattams yet. Check back soon.</p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gap: "0.85rem",
              gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            }}
          >
            {sortedVattams.map((v) => (
              <VattamCard key={v.id} vattam={v} isJoined={joinedIds.has(v.id)} />
            ))}
          </div>
        )}
      </div>
      <BottomNav active="discover" />
    </>
  );
}
