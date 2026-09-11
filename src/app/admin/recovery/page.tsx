import { createClient as createServerClient } from "@/lib/supabase/server";
import { updateRecoveryStatus, mergeAccounts } from "./actions";
import { RecoveryRequestCard } from "./recovery-cards";

type RecoveryRequest = {
  id: string;
  full_name: string;
  requested_email: string;
  contact_email: string;
  proof_text: string;
  status: string;
  created_at: string | null;
};

export default async function RecoveryPage() {
  const supabase = createServerClient();
  
  const { data: requests, error } = await supabase
    .from("recovery_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return <div className="k-error-msg">Error loading recovery requests: {error.message}</div>;
  }

  const pendingRequests = requests?.filter(r => r.status === 'pending') || [];
  const resolvedRequests = requests?.filter(r => r.status !== 'pending') || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
      <div>
        <h2 className="k-h2" style={{ marginBottom: "0.5rem" }}>Pending Recovery Requests</h2>
        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1.5rem" }}>
          Review and resolve requests from users who have lost access to their OAuth accounts.
        </p>

        {pendingRequests.length === 0 ? (
          <div className="k-card" style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
            No pending recovery requests.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {pendingRequests.map((req) => (
              <RecoveryRequestCard key={req.id} request={req as RecoveryRequest} />
            ))}
          </div>
        )}
      </div>

      {resolvedRequests.length > 0 && (
        <div>
          <h2 className="k-h2" style={{ marginBottom: "0.5rem" }}>Resolved Requests</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", opacity: 0.6 }}>
            {resolvedRequests.map((req) => (
              <div key={req.id} className="k-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem 1rem", fontSize: "0.85rem" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <span style={{ fontWeight: 600 }}>{req.full_name} ({req.requested_email})</span>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Resolved as {req.status} on {new Date(req.created_at ?? "").toLocaleDateString()}</span>
                </div>
                <span className={`k-badge ${req.status === 'approved' ? 'k-badge-success' : 'k-badge-error'}`} style={{ fontSize: "0.7rem", padding: "0.15rem 0.5rem", borderRadius: "4px", textTransform: "capitalize" }}>
                  {req.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Move components to a separate file or keep them here but ensure they are Client Components
// In Next.js, if a file contains a Server Component (the page), you can't put "use client" at the top.
// You must move Client Components to separate files.
