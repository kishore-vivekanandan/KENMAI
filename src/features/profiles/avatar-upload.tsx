"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

const MAX_BYTES = 5 * 1024 * 1024;

function IconCamera() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
      <circle cx="12" cy="13" r="4"/>
    </svg>
  );
}

export function AvatarUpload({
  currentUrl,
  displayName,
}: {
  currentUrl: string | null;
  displayName: string | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayUrl = preview ?? currentUrl;
  const initial = (displayName ?? "?").charAt(0).toUpperCase();

  async function handleFile(file: File) {
    setError(null);

    if (file.size > MAX_BYTES) {
      setError("Image must be under 5 MB.");
      return;
    }

    // Show local preview immediately
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setUploading(true);

    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
      const json = await res.json() as { url?: string; error?: string };

      if (!res.ok || json.error) {
        setError(json.error ?? "Upload failed. Please try again.");
        setPreview(null);
        return;
      }

      // Refresh server component to pick up the new avatar_url from the DB
      router.refresh();
    } catch {
      setError("Upload failed. Please try again.");
      setPreview(null);
    } finally {
      setUploading(false);
      URL.revokeObjectURL(objectUrl);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.5rem" }}>
      <div style={{ position: "relative", width: 72, height: 72, flexShrink: 0 }}>
        {/* Avatar image or fallback */}
        {displayUrl ? (
          <Image
            src={displayUrl}
            alt=""
            width={72}
            height={72}
            style={{ borderRadius: "999px", border: "3px solid rgba(13,148,136,0.20)", objectFit: "cover", width: 72, height: 72 }}
          />
        ) : (
          <div
            className="k-avatar-fallback"
            style={{ width: 72, height: 72, fontSize: "1.6rem" }}
          >
            {initial}
          </div>
        )}

        {/* Uploading spinner overlay */}
        {uploading && (
          <div style={{
            position: "absolute", inset: 0, borderRadius: "999px",
            background: "rgba(0,0,0,0.45)", display: "flex",
            alignItems: "center", justifyContent: "center",
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83">
                <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="0.8s" repeatCount="indefinite"/>
              </path>
            </svg>
          </div>
        )}

        {/* Camera button overlay — shown on hover when not uploading */}
        {!uploading && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Change profile picture"
            style={{
              position: "absolute", inset: 0, borderRadius: "999px",
              background: "rgba(0,0,0,0)", border: "none", cursor: "pointer",
              display: "flex", alignItems: "flex-end", justifyContent: "flex-end",
              padding: "2px", transition: "background 0.15s",
            }}
            onMouseOver={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(0,0,0,0.35)"; }}
            onMouseOut={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(0,0,0,0)"; }}
          >
            <span style={{
              width: 22, height: 22, borderRadius: "999px",
              background: "var(--navy)", border: "2px solid #fff",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#fff", flexShrink: 0,
            }}>
              <IconCamera />
            </span>
          </button>
        )}

        {/* Hidden file input */}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />
      </div>

      {error && (
        <p role="alert" style={{ fontSize: "0.78rem", color: "#dc2626", margin: 0, maxWidth: 200 }}>
          {error}
        </p>
      )}
    </div>
  );
}
