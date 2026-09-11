import { createClient as createServerClient } from "@/lib/supabase/server";
import { updateRecoveryStatus, mergeAccounts } from "./actions";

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

function RecoveryRequestCard({ request }: { request: RecoveryRequest }) {
  "use client";
  return (
    <div className="k-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <span style={{ fontWeight: 600, fontSize: "1rem" }}>{request.full_name}</span>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{request.requested_email}</span>
        </div>
        <span className="k-badge" style={{ fontSize: "0.7rem", padding: "0.15rem 0.5rem", borderRadius: "4px", background: "rgba(255,255,255,0.1)", color: "var(--text-primary)" }}>
          Pending
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", fontSize: "0.85rem" }}>
        <div>
          <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.75rem" }}>Contact Email</span>
          <span>{request.contact_email}</span>
        </div>
        <div>
          <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.75rem" }}>Requested At</span>
          <span>{request.created_at ? new Date(request.created_at).toLocaleString() : "N/A"}</span>
        </div>
      </div>

      <div style={{ padding: "0.75rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px", fontSize: "0.85rem", lineHeight: 1.5, borderLeft: "3px solid var(--teal)" }}>
        <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.75rem", marginBottom: "0.25rem" }}>Proof of Identity</span>
        {request.proof_text}
      </div>

      <RecoveryActions id={request.id} request={request} />
    </div>
  );
}

function RecoveryActions({ id, request }: { id: string, request: RecoveryRequest }) {
  "use client";
  const [isPending, setIsPending] = useState(false);
  const [note, setNote] = useState("");
  const [newAccountSearch, setNewAccountSearch] = useState("");
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [searchError, setSearchError] = useState("");

  async function handleSearch() {
    setSearchError("");
    const supabase = createServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .or(`email.ilike.%${newAccountSearch}%,full_name.ilike.%${newAccountSearch}%`)
      .limit(1)
      .single();
    
    if (error || !data) {
      setSearchError("User not found.");
      setTargetUserId(null);
    } else {
      setTargetUserId(data.id as string);
    }
  }

  async function handleAction(status: "approved" | "rejected") {
    setIsPending(true);
    try {
      await updateRecoveryStatus(id, status, note);
    } catch (e) {
      console.error(e);
    } finally {
      setIsPending(false);
    }
  }

  async function handleMerge() {
    if (!targetUserId) return;
    setIsPending(true);
    try {
      const supabase = createServerClient();
      const { data: oldUser, error: oldUserError } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", request.requested_email)
        .single();
      
      if (oldUserError || !oldUser) {
        throw new Error("Could not find the original account by requested email.");
      }
      
      await mergeAccounts(oldUser.id, targetUserId, id);
    } catch (e) {
      console.error(e);
      alert("Merge failed: " + (e as Error).message);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "0.5rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
        <input 
          value={note} 
          onChange={(e) => setNote(e.target.value)} 
          placeholder="Admin notes (optional)" 
          className="k-input" 
          style={{ flex: 1, fontSize: "0.8rem", height: "32px" }}
        />
        <button 
          onClick={() => handleAction("rejected")} 
          disabled={isPending}
          className="k-btn-ghost" 
          style={{ fontSize: "0.75rem", padding: "0.5rem 1rem", height: "32px", color: "#fca5a5" }}
        >
          Reject
        </button>
        <button 
          onClick={() => handleAction("approved")} 
          disabled={isPending}
          className="k-btn-primary" 
          style={{ fontSize: "0.75rem", padding: "0.5rem 1rem", height: "32px" }}
        >
          Approve
        </button>
      </div>

      <div style={{ padding: "0.75rem", background: "rgba(0,0,0,0.1)", borderRadius: "8px", border: "1px dashed var(--text-muted)", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-muted)" }}>Automated Merge (Optional)</span>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input 
            value={newAccountSearch} 
            onChange={(e) => setNewAccountSearch(e.target.value)} 
            placeholder="Search user by email or name..." 
            className="k-input" 
            style={{ flex: 1, fontSize: "0.8rem", height: "32px" }}
          />
          <button 
            onClick={handleSearch} 
            className="k-btn-ghost" 
            style={{ fontSize: "0.75rem", padding: "0.5rem 1rem", height: "32px" }}
          >
            Search
          </button>
        </div>
        {searchError && <span style={{ fontSize: "0.7rem", color: "#fca5a5" }}>{searchError}</span>}
        {targetUserId && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem" }}>
            <span style={{ color: "var(--text-success)" }}>Target User Identified ✅</span>
            <button 
              onClick={handleMerge} 
              disabled={isPending}
              className="k-btn-primary" 
              style={{ fontSize: "0.75rem", padding: "0.25rem 0.75rem", height: "28px" }}
            >
              Merge Accounts
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
