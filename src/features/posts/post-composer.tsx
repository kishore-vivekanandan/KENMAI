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
import { buildTopicSuggestion, type TopicItem } from "./topic-tag-suggestion";
import { extractVattamIds, extractTopicTags, parentVattamIds as parentVattamIdsOf } from "./extract-tags";
import { POST_MAX } from "./constants";
import type { Vattam } from "@/lib/types/vattam";

const initialState: ActionResult | undefined = undefined;

/** Adds the `data-vattam-slug` attribute so a topic tag can link to its parent. */
const TopicTag = Mention.extend({
  name: "topic-tag",
  addAttributes() {
    return {
      ...this.parent?.(),
      vattamSlug: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-vattam-slug"),
        renderHTML: (attrs: { vattamSlug?: string | null }) =>
          attrs.vattamSlug ? { "data-vattam-slug": attrs.vattamSlug } : {},
      },
    };
  },
});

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

  // Topics from joined Vattams only (mirrors the # join-scope rule).
  const joinedTopics = useMemo<TopicItem[]>(
    () =>
      vattams
        .filter((v) => myVattamIds.includes(v.id))
        .flatMap((v) =>
          (v.topics ?? []).map((topic) => ({
            topic,
            vattamId: v.id,
            vattamName: v.name,
            vattamSlug: v.slug,
            emoji: v.emoji,
          }))
        ),
    [vattams, myVattamIds]
  );
  const topicSuggestion = useMemo(() => buildTopicSuggestion(joinedTopics), [joinedTopics]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Share something with your Kaenmai — tag people via @, a Vattam via #, a topic via ##" }),
      Mention.configure({
        HTMLAttributes: { class: "k-mention" },
        renderText: ({ node }) => `@${node.attrs.label}`,
        suggestion: buildMentionSuggestion(),
      }),
      // `##` topic instance registered before the `#` Vattam instance — a
      // secondary guard alongside the Vattam suggester's findSuggestionMatch.
      TopicTag.configure({
        HTMLAttributes: { class: "k-topic-tag" },
        renderText: ({ node }) => `##${node.attrs.label}`,
        suggestion: topicSuggestion,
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
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBodyHtml("");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIntent("");
    }
  }, [state, editor]);

  const textLength = editor?.getText().length ?? 0;
  const isOver = textLength > POST_MAX;
  // A `##topic` implies its parent Vattam, so both `#` and `##` tags count
  // toward the "must tag a Vattam" gate. The union is the parent-Vattam set.
  const topicTags = extractTopicTags(bodyHtml);
  const vattamIds = parentVattamIdsOf(bodyHtml);
  const hasVattam = vattamIds.length > 0;
  const canSubmit = !isPending && !isOver && textLength > 0 && hasVattam;

  const explicitVattamIds = extractVattamIds(bodyHtml);
  const taggedLabels = [
    ...explicitVattamIds.map((id) => joinedVattams.find((v) => v.id === id)?.name ?? id),
    ...topicTags.map((t) => `##${t.label}`),
  ];

  return (
    <form action={formAction} className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <input type="hidden" name="body" value={bodyHtml} />
      <input type="hidden" name="vattam_ids" value={vattamIds.join(",")} />
      <input type="hidden" name="topics" value={JSON.stringify(topicTags)} />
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
          ? `✓ Tagged: ${taggedLabels.join(", ")}`
          : "Type # to tag a Vattam or ## to tag a topic — required before posting"}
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
