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
  const [text, setText] = useState("");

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
    onUpdate({ editor }) {
      setText(editor.getText().trim());
    },
    immediatelyRender: false,
  });

  function submit() {
    if (!editor || !text) return;
    const html = editor.getHTML();
    setError(null);
    startTransition(async () => {
      const result = await addComment(postId, html);
      if (result.error) setError(result.error);
      else { editor.commands.clearContent(); setText(""); }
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
          disabled={isPending || !text}
          className="k-btn-primary"
          style={{ height: "36px", fontSize: "0.82rem" }}
        >
          {isPending ? "Posting…" : "Comment"}
        </button>
      </div>
    </div>
  );
}
