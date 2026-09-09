"use client";
import { useState } from "react";
import { revokeAllSessions } from "./actions";
import { useRouter } from "next/navigation";

/**
 * Component to display active sessions and allow revoking all sessions
 * @param sessions - Array of active sessions
 * @param currentSessionToken - Session token of the current session
 */
export function SessionList({ sessions, currentSessionToken, userId }: { sessions: any[], currentSessionToken: string, userId: string }) {
  const [isRevoking, setIsRevoking] = useState(false);
  const router = useRouter();
  
  const handleRevokeAll = async () => {
    setIsRevoking(true);
    try {
      await revokeAllSessions(userId, currentSessionToken);
      router.push("/logout-all");
    } catch (error) {
      console.error("Failed to revoke sessions:", error);
      // Could show error to user in real implementation
    } finally {
      setIsRevoking(false);
    }
  };
  
export function SessionList({ sessions, currentSessionToken, userId }: { sessions: any[], currentSessionToken: string, userId: string }) {
  const [isRevoking, setIsRevoking] = useState(false);
  const router = useRouter();
  
  const handleRevokeAll = async () => {
    setIsRevoking(true);
    try {
      await revokeAllSessions(userId, currentSessionToken);
      router.push("/logout-all");
    } catch (error) {
      console.error("Failed to revoke sessions:", error);
    } finally {
      setIsRevoking(false);
    }
  };
  
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        {sessions.map((s) => (
          <div 
            key={s.id} 
            style={{ 
              display: "flex", 
              justifyContent: "space-between", 
              alignItems: "center",
              padding: "0.6rem",
              background: s.sessionToken === currentSessionToken ? "rgba(13, 148, 136, 0.1)" : "rgba(0,0,0,0.02)",
              borderRadius: "6px",
              border: s.sessionToken === currentSessionToken ? "1px solid var(--teal)" : "1px solid var(--card-border)"
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ 
                fontSize: "0.85rem", 
                fontWeight: s.sessionToken === currentSessionToken ? 600 : 400,
                color: "var(--text-primary)" 
              }}>
                {s.sessionToken === currentSessionToken ? "This device" : `Session ${s.id.slice(0, 8)}...`}
              </span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Expires: {new Date(s.expires).toLocaleDateString()}
              </span>
            </div>
            {s.sessionToken === currentSessionToken && (
              <span style={{ 
                fontSize: "0.7rem", 
                fontWeight: 600, 
                color: "var(--teal)", 
                background: "rgba(13, 148, 136, 0.1)", 
                padding: "2px 6px", 
                borderRadius: "4px",
                textTransform: "uppercase" 
              }}>
                Active
              </span>
            )}
          </div>
        ))}
        {sessions.length === 0 && (
          <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", fontStyle: "italic" }}>
            No active sessions found.
          </p>
        )}
      </div>

      <button
        onClick={handleRevokeAll}
        disabled={isRevoking || sessions.length <= 1}
        style={{ 
          background: "var(--danger)", 
          color: "white",
          border: "none",
          padding: "0.6rem 1rem",
          borderRadius: "6px",
          cursor: isRevoking || sessions.length <= 1 ? "not-allowed" : "pointer",
          fontSize: "0.85rem",
          fontWeight: 600,
          opacity: isRevoking || sessions.length <= 1 ? 0.5 : 1,
          transition: "opacity 0.2s"
        }}
      >
        {isRevoking ? "Logging out..." : "Log out of all other devices"}
      </button>
    </div>
  );
}
