"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import { deletePost, updatePost } from "./actions";
import { RichTextToolbar } from "./rich-text-toolbar";
import type { VattamTag } from "@/lib/types/posts";
import type { Vattam } from "@/lib/types/vattam";

const POST_MAX = 3000;

export function PostMenu({
  postId,
  currentBody,
  currentVattamTags = [],
  allVattams = [],
}: {
  postId: string;
  currentBody: string;
  currentVattamTags?: VattamTag[];
  allVattams?: Vattam[];
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"menu" | "edit" | "delete">("menu");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(currentVattamTags.map((v) => v.id))
  );
  const menuRef = useRef<HTMLDivElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
    ],
    content: currentBody,
    immediatelyRender: false,
  });

  useEffect(() => {
    if (mode === "edit" && editor) {
      editor.commands.setContent(currentBody);
      setSelectedIds(new Set(currentVattamTags.map((v) => v.id)));
    }
  }, [mode, editor, currentBody, currentVattamTags]);

  // Close menu on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  function handleShare() {
    const url = `${window.location.origin}/p/${postId}`;
    navigator.clipboard.writeText(url).catch(() => {
      const el = document.createElement("input");
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    });
    setOpen(false);
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deletePost(postId);
      if (result.error) setError(result.error);
      else setMode("menu");
    });
  }

  function handleSave() {
    if (!editor) return;
    const html = editor.getHTML();
    const text = editor.getText().trim();
    if (!text) { setError("Write something first."); return; }
    if (text.length > POST_MAX) { setError(`Post exceeds ${POST_MAX} characters.`); return; }
    setError(null);
    startTransition(async () => {
      const result = await updatePost(postId, html, [...selectedIds]);
      if (result.error) { setError(result.error); return; }
      setMode("menu");
    });
  }

  if (mode === "edit") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", width: "100%" }}>
        <div className="k-rte-wrap">
          <RichTextToolbar editor={editor} />
          <EditorContent editor={editor} />
        </div>
        {allVattams.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
            {allVattams.map((v) => {
              const selected = selectedIds.has(v.id);
              return (
                <button key={v.id} type="button"
                  onClick={() => setSelectedIds((prev) => { const n = new Set(prev); n.has(v.id) ? n.delete(v.id) : n.add(v.id); return n; })}
                  style={{ fontSize: "0.75rem", fontWeight: selected ? 600 : 400, fontFamily: "inherit", cursor: "pointer", border: `1px solid ${selected ? "rgba(13,148,136,0.5)" : "var(--card-border)"}`, borderRadius: "999px", padding: "0.2rem 0.6rem", background: selected ? "rgba(13,148,136,0.1)" : "transparent", color: selected ? "var(--teal)" : "var(--text-muted)", transition: "all 0.12s" }}>
                  {v.emoji} {v.name}
                </button>
              );
            })}
          </div>
        )}
        {error && <p role="alert" style={{ fontSize: "0.78rem", color: "#dc2626", margin: 0 }}>{error}</p>}
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="button" onClick={handleSave} disabled={isPending} className="k-btn-primary" style={{ height: "32px", fontSize: "0.8rem" }}>
            {isPending ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={() => { setMode("menu"); setError(null); }} disabled={isPending} className="k-btn-outline" style={{ height: "32px", fontSize: "0.8rem" }}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: "relative", flexShrink: 0 }} ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Post options"
        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: "0.1rem 0.3rem", borderRadius: "6px", lineHeight: 1, fontSize: "1.1rem", fontFamily: "inherit" }}
      >
        ···
      </button>

      {open && (
        <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, zIndex: 50, background: "#fff", border: "1.5px solid var(--card-border)", borderRadius: "10px", boxShadow: "0 8px 24px rgba(0,0,0,0.10)", minWidth: 140, overflow: "hidden" }}>
          <button type="button" onClick={() => { setOpen(false); setMode("edit"); }}
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%", padding: "0.6rem 0.85rem", background: "none", border: "none", cursor: "pointer", fontSize: "0.85rem", color: "var(--text-primary)", fontFamily: "inherit", textAlign: "left" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Edit
          </button>
          <button type="button" onClick={handleShare}
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%", padding: "0.6rem 0.85rem", background: "none", border: "none", cursor: "pointer", fontSize: "0.85rem", color: "var(--text-primary)", fontFamily: "inherit", textAlign: "left" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
            Copy link
          </button>
          <div style={{ height: "1px", background: "var(--card-border)", margin: "0.1rem 0" }} />
          <button type="button" onClick={handleDelete} disabled={isPending}
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%", padding: "0.6rem 0.85rem", background: "none", border: "none", cursor: "pointer", fontSize: "0.85rem", color: "#dc2626", fontFamily: "inherit", textAlign: "left" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            {isPending ? "Deleting…" : "Delete"}
          </button>
          {error && <p role="alert" style={{ fontSize: "0.75rem", color: "#dc2626", margin: "0 0.85rem 0.6rem" }}>{error}</p>}
        </div>
      )}
    </div>
  );
}
