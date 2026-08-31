"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Mention from "@tiptap/extension-mention";
import { createPost, type ActionResult } from "./actions";
import { RichTextToolbar } from "./rich-text-toolbar";
import { buildMentionSuggestion } from "./mention-suggestion";
import { buildVattamSuggestion } from "./vattam-tag-suggestion";
import type { Vattam } from "@/lib/types/vattam";

const POST_MAX = 3000;
const initialState: ActionResult | undefined = undefined;

function extractVattamIds(html: string): string[] {
  // Match spans that have data-type="vattam-tag" anywhere in their opening tag,
  // then separately extract data-id — attribute order varies by TipTap version.
  const ids: string[] = [];
  const spanRe = /<span([^>]*)>/g;
  let span: RegExpExecArray | null;
  while ((span = spanRe.exec(html)) !== null) {
    const attrs = span[1];
    if (!attrs.includes('data-type="vattam-tag"')) continue;
    const idMatch = attrs.match(/data-id="([^"]+)"/);
    if (idMatch) ids.push(idMatch[1]);
  }
  return [...new Set(ids)];
}

export function PostComposer({
  vattams,
  myVattamIds = [],
}: {
  vattams: Vattam[];
  myVattamIds?: string[];
}) {
  const [state, formAction, isPending] = useActionState(createPost, initialState);
  const [bodyHtml, setBodyHtml] = useState("");
  const [intent, setIntent] = useState<"" | "ask" | "offer" | "share">("");

  // Only allow tagging Vattams the user has joined
  const joinedVattams = useMemo(
    () => vattams.filter((v) => myVattamIds.includes(v.id)).map((v) => ({ id: v.id, name: v.name, emoji: v.emoji, slug: v.slug })),
    [vattams, myVattamIds]
  );
  const vattamSuggestion = useMemo(() => buildVattamSuggestion(joinedVattams), [joinedVattams]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Share something with your Kaenmai — tag people via @ and a Vattam via #" }),
      Mention.configure({
        HTMLAttributes: { class: "k-mention" },
        renderText: ({ node }) => `@${node.attrs.label}`,
        suggestion: buildMentionSuggestion(),
      }),
      Mention.extend({ name: "vattam-tag" }).configure({
        HTMLAttributes: { class: "k-vattam-tag" },
        renderText: ({ node }) => `#${node.attrs.label}`,
        suggestion: vattamSuggestion,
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
      setIntent("");
    }
  }, [state, editor]);

  const textLength = editor?.getText().length ?? 0;
  const isOver = textLength > POST_MAX;
  const vattamIds = extractVattamIds(bodyHtml);
  const hasVattam = vattamIds.length > 0;
  const canSubmit = !isPending && !isOver && textLength > 0 && hasVattam;

  return (
    <form action={formAction} className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <input type="hidden" name="body" value={bodyHtml} />
      <input type="hidden" name="vattam_ids" value={vattamIds.join(",")} />
      <input type="hidden" name="intent" value={intent} />

      <div className="k-rte-wrap">
        <RichTextToolbar editor={editor} />
        <EditorContent editor={editor} />
        {textLength > 0 && (
          <div className={`k-rte-char-count${isOver ? " over" : ""}`}>
            {textLength} / {POST_MAX}
          </div>
        )}
      </div>

      <p style={{ fontSize: "0.78rem", margin: 0, color: hasVattam ? "var(--teal)" : "var(--text-muted)" }}>
        {hasVattam
          ? `✓ Tagged: ${vattamIds.map(id => joinedVattams.find(v => v.id === id)?.name ?? id).join(", ")}`
          : "Type # to tag a Vattam — required before posting"}
      </p>

      {/* Kalam intent — only relevant once the post is tagged to a Vattam. */}
      {hasVattam && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>In the Kalam, this is a…</span>
          {([
            { key: "ask", label: "Ask" },
            { key: "offer", label: "Offer" },
            { key: "share", label: "Share" },
          ] as const).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setIntent((cur) => (cur === opt.key ? "" : opt.key))}
              className={intent === opt.key ? "k-chip active" : "k-chip"}
              aria-pressed={intent === opt.key}
              style={{ cursor: "pointer" }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.75rem" }}>
        {state?.error && (
          <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>{state.error}</span>
        )}
        <button
          type="submit"
          disabled={!canSubmit}
          className="k-btn-primary"
          style={{ height: "38px", fontSize: "0.85rem" }}
        >
          {isPending ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}
