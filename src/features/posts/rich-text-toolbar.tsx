"use client";

import { useState } from "react";
import type { Editor } from "@tiptap/react";

function IconBold() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>;
}

function IconItalic() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>;
}

function IconUnderline() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" y1="20" x2="20" y2="20"/></svg>;
}

function IconLink() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>;
}

function IconBulletList() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="0.75" fill="currentColor" stroke="none"/><circle cx="3.5" cy="12" r="0.75" fill="currentColor" stroke="none"/><circle cx="3.5" cy="18" r="0.75" fill="currentColor" stroke="none"/></svg>;
}

function IconOrderedList() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-1.5 2-2.5C6 14.5 4.5 15 4 15"/></svg>;
}

function IconUnlink() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18.84 12.25l1.72-1.71h-.02a5.004 5.004 0 0 0-.12-7.07 5.006 5.006 0 0 0-6.95 0l-1.72 1.71"/><path d="M5.17 11.75l-1.71 1.71a5.004 5.004 0 0 0 .12 7.07 5.006 5.006 0 0 0 6.95 0l1.71-1.71"/><line x1="8" y1="2" x2="8" y2="5"/><line x1="2" y1="8" x2="5" y2="8"/><line x1="16" y1="19" x2="16" y2="22"/><line x1="19" y1="16" x2="22" y2="16"/></svg>;
}

export function RichTextToolbar({ editor }: { editor: Editor | null }) {
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  if (!editor) return <div className="k-rte-toolbar" style={{ minHeight: 42 }} />;

  const e = editor; // narrowed — editor is non-null past this point
  const isLinkActive = e.isActive("link");

  function handleLinkToggle() {
    if (isLinkActive) {
      e.chain().focus().unsetLink().run();
      setShowLinkInput(false);
      setLinkUrl("");
      return;
    }
    const existing = e.getAttributes("link").href as string | undefined;
    setLinkUrl(existing ?? "https://");
    setShowLinkInput(true);
  }

  function applyLink() {
    const url = linkUrl.trim();
    if (!url || url === "https://") {
      e.chain().focus().unsetLink().run();
    } else {
      e.chain().focus().setLink({ href: url, target: "_blank" }).run();
    }
    setShowLinkInput(false);
    setLinkUrl("");
  }

  function handleLinkKeyDown(ev: React.KeyboardEvent<HTMLInputElement>) {
    if (ev.key === "Enter") { ev.preventDefault(); applyLink(); }
    if (ev.key === "Escape") { setShowLinkInput(false); setLinkUrl(""); e.chain().focus().run(); }
  }

  return (
    <>
      <div className="k-rte-toolbar">
        <button
          type="button"
          className={`k-rte-btn${e.isActive("bold") ? " active" : ""}`}
          onClick={() => e.chain().focus().toggleBold().run()}
          title="Bold"
          aria-label="Bold"
        >
          <IconBold />
        </button>
        <button
          type="button"
          className={`k-rte-btn${e.isActive("italic") ? " active" : ""}`}
          onClick={() => e.chain().focus().toggleItalic().run()}
          title="Italic"
          aria-label="Italic"
        >
          <IconItalic />
        </button>
        <button
          type="button"
          className={`k-rte-btn${e.isActive("underline") ? " active" : ""}`}
          onClick={() => e.chain().focus().toggleUnderline().run()}
          title="Underline"
          aria-label="Underline"
        >
          <IconUnderline />
        </button>
        <div className="k-rte-divider" />
        <button
          type="button"
          className={`k-rte-btn${e.isActive("bulletList") ? " active" : ""}`}
          onClick={() => e.chain().focus().toggleBulletList().run()}
          title="Bullet list"
          aria-label="Bullet list"
        >
          <IconBulletList />
        </button>
        <button
          type="button"
          className={`k-rte-btn${e.isActive("orderedList") ? " active" : ""}`}
          onClick={() => e.chain().focus().toggleOrderedList().run()}
          title="Numbered list"
          aria-label="Numbered list"
        >
          <IconOrderedList />
        </button>
        <div className="k-rte-divider" />
        <button
          type="button"
          className={`k-rte-btn${isLinkActive ? " active" : ""}`}
          onClick={handleLinkToggle}
          title={isLinkActive ? "Remove link" : "Add link"}
          aria-label={isLinkActive ? "Remove link" : "Add link"}
        >
          {isLinkActive ? <IconUnlink /> : <IconLink />}
        </button>
      </div>

      {showLinkInput && (
        <div className="k-rte-link-row">
          <input
            type="url"
            value={linkUrl}
            onChange={(ev) => setLinkUrl(ev.target.value)}
            onKeyDown={handleLinkKeyDown}
            placeholder="https://example.com"
            className="k-rte-link-input"
            autoFocus
          />
          <button type="button" className="k-btn-primary" style={{ height: 28, fontSize: "0.75rem", padding: "0 0.75rem" }} onClick={applyLink}>
            Apply
          </button>
          <button type="button" className="k-rte-btn" style={{ flexShrink: 0 }} onClick={() => { setShowLinkInput(false); setLinkUrl(""); }}>
            ✕
          </button>
        </div>
      )}
    </>
  );
}
