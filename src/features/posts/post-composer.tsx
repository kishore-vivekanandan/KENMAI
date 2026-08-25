"use client";

import { useActionState, useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";
import { createPost, type ActionResult } from "./actions";
import { RichTextToolbar } from "./rich-text-toolbar";
import { buildMentionSuggestion } from "./mention-suggestion";
import type { Vattam } from "@/lib/types/vattam";

const POST_MAX = 3000;
const initialState: ActionResult | undefined = undefined;

export function PostComposer({
  vattams,
  myVattamIds = [],
}: {
  vattams: Vattam[];
  myVattamIds?: string[];
}) {
  const [state, formAction, isPending] = useActionState(createPost, initialState);
  const [bodyHtml, setBodyHtml] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Share something with your Kaenmai…" }),
      Mention.configure({
        HTMLAttributes: { class: "k-mention" },
        renderText: ({ node }) => `@${node.attrs.label}`,
        suggestion: buildMentionSuggestion(),
      }),
    ],
    onUpdate({ editor }) {
      setBodyHtml(editor.getHTML());
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (state?.error === null && editor) {
      editor.commands.clearContent();
      setBodyHtml("");
      setSelectedIds(new Set());
      setShowAll(false);
    }
  }, [state, editor]);

  function toggleVattam(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const mySet = new Set(myVattamIds);
  const joined = vattams.filter((v) => mySet.has(v.id));
  const others = vattams.filter((v) => !mySet.has(v.id));
  // Visible: always show joined + any selected-from-others; show rest only when expanded
  const selectedOthers = others.filter((v) => selectedIds.has(v.id));
  const unselectedOthers = others.filter((v) => !selectedIds.has(v.id));
  const visibleVattams = [
    ...joined,
    ...selectedOthers,
    ...(showAll ? unselectedOthers : []),
  ];
  const hiddenCount = showAll ? 0 : unselectedOthers.length;

  const textLength = editor?.getText().length ?? 0;
  const isOver = textLength > POST_MAX;

  return (
    <form
      action={formAction}
      className="k-card"
      style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
    >
      <input type="hidden" name="body" value={bodyHtml} />
      <input type="hidden" name="vattam_ids" value={[...selectedIds].join(",")} />

      <div className="k-rte-wrap">
        <RichTextToolbar editor={editor} />
        <EditorContent editor={editor} />
        {textLength > 0 && (
          <div className={`k-rte-char-count${isOver ? " over" : ""}`}>
            {textLength} / {POST_MAX}
          </div>
        )}
      </div>

      {vattams.length > 0 && (
        <div>
          <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0 0 0.4rem", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Tag Vattams
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center" }}>
            {visibleVattams.map((v) => {
              const selected = selectedIds.has(v.id);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => toggleVattam(v.id)}
                  style={{
                    fontSize: "0.78rem",
                    fontWeight: selected ? 600 : 400,
                    fontFamily: "inherit",
                    cursor: "pointer",
                    border: `1px solid ${selected ? "rgba(13,148,136,0.5)" : "var(--card-border)"}`,
                    borderRadius: "999px",
                    padding: "0.2rem 0.65rem",
                    background: selected ? "rgba(13,148,136,0.1)" : "transparent",
                    color: selected ? "var(--teal)" : "var(--text-secondary)",
                    transition: "all 0.12s",
                  }}
                >
                  {v.emoji} {v.name}
                </button>
              );
            })}
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                style={{
                  fontSize: "0.75rem", fontFamily: "inherit", cursor: "pointer",
                  border: "1px dashed var(--card-border)", borderRadius: "999px",
                  padding: "0.2rem 0.65rem", background: "transparent",
                  color: "var(--text-muted)", transition: "all 0.12s",
                }}
              >
                + {hiddenCount} more
              </button>
            )}
            {showAll && others.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAll(false)}
                style={{
                  fontSize: "0.75rem", fontFamily: "inherit", cursor: "pointer",
                  border: "none", background: "transparent",
                  color: "var(--text-muted)", padding: "0.2rem 0.3rem",
                }}
              >
                Show less
              </button>
            )}
          </div>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.75rem" }}>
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
    </form>
  );
}
