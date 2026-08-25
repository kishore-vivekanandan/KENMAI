"use client";

import { useState, useTransition } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";
import { addComment } from "./actions";
import { buildMentionSuggestion } from "./mention-suggestion";

export function CommentComposer({ postId }: { postId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: "Add a comment…" }),
      Mention.configure({
        HTMLAttributes: { class: "k-mention" },
        renderText: ({ node }) => `@${node.attrs.label}`,
        suggestion: buildMentionSuggestion(),
      }),
    ],
    immediatelyRender: false,
  });

  function submit() {
    if (!editor) return;
    const html = editor.getHTML();
    const text = editor.getText().trim();
    if (!text) return;
    setError(null);
    startTransition(async () => {
      const result = await addComment(postId, html);
      if (result.error) setError(result.error);
      else editor.commands.clearContent();
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
      <div className="k-rte-wrap" style={{ minHeight: "2.5rem" }}>
        <EditorContent editor={editor} />
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.6rem" }}>
        {error && (
          <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={isPending || !editor?.getText().trim()}
          className="k-btn-primary"
          style={{ height: "36px", fontSize: "0.82rem" }}
        >
          {isPending ? "Posting…" : "Comment"}
        </button>
      </div>
    </div>
  );
}
