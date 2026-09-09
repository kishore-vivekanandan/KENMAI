"use client";
import { useState } from "react";
import { revokeAllSessions } from "./actions";
import { useRouter } from "next/navigation";

/**
 * Component to display active sessions and allow revoking all sessions
 * @param sessions - Array of active sessions
 * @param currentSessionToken - Session token of the current session
 */
export function SessionList({ sessions, currentSessionToken }: { sessions: any[], currentSessionToken: string }) {
  const [isRevoking, setIsRevoking] = useState(false);
  const router = useRouter();
  
  const handleRevokeAll = async () => {
    setIsRevoking(true);
    try {
      // Get the first session's user ID (all should belong to the same user)
      const userId = sessions[0]?.userId || "";
      await revokeAllSessions(userId, currentSessionToken);
      router.push("/logout-all");
    } catch (error) {
      console.error("Failed to revoke sessions:", error);
      // Could show error to user in real implementation
    } finally {
      setIsRevoking(false);
    }
  };
  
  return (
    <div className="k-card">
      <h3 className="k-section-title">Active sessions</h3>
      <p style={{ 
        fontSize: "0.875rem", 
        color: "var(--text-secondary)", 
        margin: "0.5rem 0 1rem" 
      }}> 
        You're currently signed in on {sessions.length} device(s).
      </p>
      <button
        onClick={handleRevokeAll}
        disabled={isRevoking}
        style={{ 
          background: "var(--danger)", 
          color: "white",
          border: "none",
          padding: "0.5rem 1rem",
          borderRadius: "4px",
          cursor: "pointer"
        }}
      >
        {isRevoking ? "Logging out..." : "Log out of all devices"}
      </button>
    </div>
  );
}
