"use client";

import { useState, useTransition, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import { updatePost } from "./actions";
import { RichTextToolbar } from "./rich-text-toolbar";
import type { VattamTag } from "@/lib/types/posts";
import type { Vattam } from "@/lib/types/vattam";

const POST_MAX = 3000;

export function EditPostButton({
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
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(currentVattamTags.map((v) => v.id))
  );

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
    if (editing && editor) {
      editor.commands.setContent(currentBody);
      setSelectedIds(new Set(currentVattamTags.map((v) => v.id)));
    }
  }, [editing, editor, currentBody, currentVattamTags]);

  function toggleVattam(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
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
      setEditing(false);
    });
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        style={{
          background: "none", border: "none", cursor: "pointer",
          color: "var(--text-muted)", fontSize: "0.78rem",
          fontFamily: "inherit", padding: "0.1rem 0.25rem", lineHeight: 1,
        }}
        aria-label="Edit post"
        title="Edit"
      >
        ✏️
      </button>
    );
  }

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
              <button
                key={v.id}
                type="button"
                onClick={() => toggleVattam(v.id)}
                style={{
                  fontSize: "0.75rem", fontWeight: selected ? 600 : 400,
                  fontFamily: "inherit", cursor: "pointer",
                  border: `1px solid ${selected ? "rgba(13,148,136,0.5)" : "var(--card-border)"}`,
                  borderRadius: "999px", padding: "0.2rem 0.6rem",
                  background: selected ? "rgba(13,148,136,0.1)" : "transparent",
                  color: selected ? "var(--teal)" : "var(--text-muted)",
                  transition: "all 0.12s",
                }}
              >
                {v.emoji} {v.name}
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <p role="alert" style={{ fontSize: "0.78rem", color: "#dc2626", margin: 0 }}>{error}</p>
      )}
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button type="button" onClick={handleSave} disabled={isPending} className="k-btn-primary" style={{ height: "32px", fontSize: "0.8rem" }}>
          {isPending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => { setEditing(false); setError(null); }} disabled={isPending} className="k-btn-outline" style={{ height: "32px", fontSize: "0.8rem" }}>
          Cancel
        </button>
      </div>
    </div>
  );
}
