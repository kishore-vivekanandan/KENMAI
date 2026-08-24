"use client";

import { useActionState, useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { createPost, type ActionResult } from "./actions";
import { RichTextToolbar } from "./rich-text-toolbar";
import type { Vattam } from "@/lib/types/vattam";

const POST_MAX = 3000;
const initialState: ActionResult | undefined = undefined;

export function PostComposer({ vattams }: { vattams: Vattam[] }) {
  const [state, formAction, isPending] = useActionState(createPost, initialState);
  const [bodyHtml, setBodyHtml] = useState("");
  const [selectedVattamId, setSelectedVattamId] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Share something with your Kaenmai…" }),
    ],
    onUpdate({ editor }) {
      setBodyHtml(editor.getHTML());
    },
    immediatelyRender: false,
  });

  // Clear editor and vattam selection on successful post
  useEffect(() => {
    if (state?.error === null && editor) {
      editor.commands.clearContent();
      setBodyHtml("");
      setSelectedVattamId("");
    }
  }, [state, editor]);

  const textLength = editor?.getText().length ?? 0;
  const isOver = textLength > POST_MAX;

  return (
    <form
      action={formAction}
      className="k-card"
      style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
    >
      {/* Hidden inputs carry body and vattam_id to the server action */}
      <input type="hidden" name="body" value={bodyHtml} />
      <input type="hidden" name="vattam_id" value={selectedVattamId} />

      <div className="k-rte-wrap">
        <RichTextToolbar editor={editor} />
        <EditorContent editor={editor} />
        {textLength > 0 && (
          <div className={`k-rte-char-count${isOver ? " over" : ""}`}>
            {textLength} / {POST_MAX}
          </div>
        )}
      </div>

      {/* Vattam picker + submit row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap" }}>
        {vattams.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <select
              value={selectedVattamId}
              onChange={(e) => setSelectedVattamId(e.target.value)}
              style={{
                fontSize: "0.8rem",
                color: selectedVattamId ? "var(--teal)" : "var(--text-muted)",
                background: selectedVattamId ? "rgba(13,148,136,0.06)" : "var(--surface)",
                border: `1px solid ${selectedVattamId ? "rgba(13,148,136,0.35)" : "var(--card-border)"}`,
                borderRadius: "999px",
                padding: "0.25rem 0.65rem",
                cursor: "pointer",
                outline: "none",
              }}
            >
              <option value="">Tag a Vattam…</option>
              {vattams.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.emoji} {v.name}
                </option>
              ))}
            </select>
            {selectedVattamId && (
              <button
                type="button"
                onClick={() => setSelectedVattamId("")}
                style={{
                  background: "none", border: "none", cursor: "pointer",
                  fontSize: "0.78rem", color: "var(--text-muted)", padding: 0,
                }}
                aria-label="Remove vattam tag"
              >
                ✕
              </button>
            )}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginLeft: "auto" }}>
          {state?.error && (
            <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>
              {state.error}
            </span>
          )}
          <button
            type="submit"
            disabled={isPending || isOver || textLength === 0}
            className="k-btn-primary"
            style={{ height: "38px", fontSize: "0.85rem" }}
          >
            {isPending ? "Posting…" : "Post"}
          </button>
        </div>
      </div>
    </form>
  );
}
