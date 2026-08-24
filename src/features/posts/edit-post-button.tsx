"use client";

import { useState, useTransition, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import { updatePost } from "./actions";
import { RichTextToolbar } from "./rich-text-toolbar";

const POST_MAX = 3000;

export function EditPostButton({
  postId,
  currentBody,
}: {
  postId: string;
  currentBody: string;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
    ],
    content: currentBody,
    immediatelyRender: false,
  });

  // Reset editor content when opening
  useEffect(() => {
    if (editing && editor) {
      editor.commands.setContent(currentBody);
    }
  }, [editing, editor, currentBody]);

  function handleSave() {
    if (!editor) return;
    const html = editor.getHTML();
    const text = editor.getText().trim();
    if (!text) { setError("Write something first."); return; }
    if (text.length > POST_MAX) { setError(`Post exceeds ${POST_MAX} characters.`); return; }
    setError(null);
    startTransition(async () => {
      const result = await updatePost(postId, html);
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
          fontFamily: "inherit", padding: "0.1rem 0.25rem",
          lineHeight: 1,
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
      {error && (
        <p role="alert" style={{ fontSize: "0.78rem", color: "#dc2626", margin: 0 }}>{error}</p>
      )}
      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button
          type="button"
          onClick={handleSave}
          disabled={isPending}
          className="k-btn-primary"
          style={{ height: "32px", fontSize: "0.8rem" }}
        >
          {isPending ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => { setEditing(false); setError(null); }}
          disabled={isPending}
          className="k-btn-outline"
          style={{ height: "32px", fontSize: "0.8rem" }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
