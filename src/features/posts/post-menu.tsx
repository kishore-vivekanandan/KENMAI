"use client";

import { useState, useTransition, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Mention from "@tiptap/extension-mention";
import { deletePost, updatePost } from "./actions";
import { RichTextToolbar } from "./rich-text-toolbar";
import { buildMentionSuggestion } from "./mention-suggestion";
import { buildVattamSuggestion } from "./vattam-tag-suggestion";
import { buildTopicSuggestion, type TopicItem } from "./topic-tag-suggestion";
import { extractVattamIds, extractTopicTags, parentVattamIds as parentVattamIdsOf } from "./extract-tags";
import { ReportModal } from "@/features/reports/report-modal";
import type { VattamTag } from "@/lib/types/posts";
import type { Vattam } from "@/lib/types/vattam";

import { POST_MAX } from "./constants";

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

export function PostMenu({
  postId,
  currentBody,
  currentVattamTags = [],
  allVattams = [],
  myVattamIds = [],
  isMine = true,
}: {
  postId: string;
  currentBody: string;
  currentVattamTags?: VattamTag[];
  allVattams?: Vattam[];
  myVattamIds?: string[];
  isMine?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [mode, setMode] = useState<"menu" | "edit">("menu");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [bodyHtml, setBodyHtml] = useState(currentBody);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const joinedVattams = useMemo(
    () => allVattams.filter((v) => myVattamIds.includes(v.id)).map((v) => ({ id: v.id, name: v.name, emoji: v.emoji, slug: v.slug })),
    [allVattams, myVattamIds]
  );
  const vattamSuggestion = useMemo(() => buildVattamSuggestion(joinedVattams), [joinedVattams]);

  const joinedTopics = useMemo<TopicItem[]>(
    () =>
      allVattams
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
    [allVattams, myVattamIds]
  );
  const topicSuggestion = useMemo(() => buildTopicSuggestion(joinedTopics), [joinedTopics]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Mention.configure({
        HTMLAttributes: { class: "k-mention" },
        renderText: ({ node }) => `@${node.attrs.label}`,
        suggestion: buildMentionSuggestion(),
      }),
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
    content: currentBody,
    onUpdate({ editor }) { setBodyHtml(editor.getHTML()); },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (mode === "edit" && editor) {
      editor.commands.setContent(currentBody);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBodyHtml(currentBody);
    }
  }, [mode, editor, currentBody]);

  // Close menu on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  function handleShare() {
    const url = `${window.location.origin}/p/${postId}`;
    navigator.clipboard.writeText(url).catch(() => {
      const el = document.createElement("input");
      el.value = url; document.body.appendChild(el); el.select();
      document.execCommand("copy"); document.body.removeChild(el);
    });
    setOpen(false);
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const result = await deletePost(postId);
      if (result.error) {
        setError(result.error);
        return;
      }
      // The post is gone; on /feed/[id] staying here would 404. Route back to
      // the feed either way — a benign refresh on the feed, graceful on detail.
      router.push("/feed");
    });
  }

  function handleSave() {
    if (!editor) return;
    const text = editor.getText().trim();
    if (!text) { setError("Write something first."); return; }
    if (text.length > POST_MAX) { setError(`Post exceeds ${POST_MAX} characters.`); return; }
    const vattamIds = parentVattamIdsOf(bodyHtml);
    if (vattamIds.length === 0) { setError("Tag at least one Vattam with # or a topic with ##."); return; }
    const topicTags = extractTopicTags(bodyHtml);
    setError(null);
    startTransition(async () => {
      const result = await updatePost(postId, bodyHtml, vattamIds, topicTags);
      if (result.error) { setError(result.error); return; }
      setMode("menu");
    });
  }

  if (mode === "edit") {
    const explicitVattamIds = extractVattamIds(bodyHtml);
    const topicTags = extractTopicTags(bodyHtml);
    const vattamIds = parentVattamIdsOf(bodyHtml);
    const hasVattam = vattamIds.length > 0;
    const taggedLabels = [
      ...explicitVattamIds.map((id) => joinedVattams.find((v) => v.id === id)?.name ?? id),
      ...topicTags.map((t) => `##${t.label}`),
    ];
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", width: "100%" }}>
        <div className="k-rte-wrap">
          <RichTextToolbar editor={editor} />
          <EditorContent editor={editor} />
        </div>
        <p style={{ fontSize: "0.78rem", margin: 0, color: hasVattam ? "var(--teal)" : "var(--text-muted)" }}>
          {hasVattam
            ? `✓ Tagged: ${taggedLabels.join(", ")}`
            : "Type # to tag a Vattam or ## to tag a topic — required"}
        </p>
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
      <button type="button" onClick={() => setOpen((v) => !v)} aria-label="Post options"
        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: "0.1rem 0.3rem", borderRadius: "6px", lineHeight: 1, fontSize: "1.1rem", fontFamily: "inherit" }}>
        ···
      </button>
      {open && (
        <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, zIndex: 50, background: "#fff", border: "1.5px solid var(--card-border)", borderRadius: "10px", boxShadow: "0 8px 24px rgba(0,0,0,0.10)", minWidth: 140, overflow: "hidden" }}>
          {isMine ? (
            <>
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
            </>
          ) : (
            <button type="button" onClick={() => { setOpen(false); setReporting(true); }}
              style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%", padding: "0.6rem 0.85rem", background: "none", border: "none", cursor: "pointer", fontSize: "0.85rem", color: "var(--text-primary)", fontFamily: "inherit", textAlign: "left" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
              Report post
            </button>
          )}
          {error && <p role="alert" style={{ fontSize: "0.75rem", color: "#dc2626", margin: "0 0.85rem 0.6rem" }}>{error}</p>}
        </div>
      )}
      {reporting && (
        <ReportModal target={{ type: "post", id: postId }} onClose={() => setReporting(false)} />
      )}
    </div>
  );
}
