"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TypeaheadResults } from "./typeahead-results";
import type { SearchResults } from "@/lib/types/search";

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
    </svg>
  );
}

const EMPTY: SearchResults = { people: [], posts: [], orgs: [], vattams: [] };

export function SearchInput() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced typeahead
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (abortRef.current) abortRef.current.abort();

    const q = query.trim();
    if (q.length < 2) { 
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOpen(false); 
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults(EMPTY); 
      return; 
    }

    timerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch(`/api/search/typeahead?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        setResults(data);
        setOpen(true);
      } catch { /* aborted */ }
    }, 250);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  function handleClose() {
    setOpen(false);
    setExpanded(false);
    setQuery("");
  }

  return (
    <div ref={wrapRef} className="k-search-wrap">
      {/* Mobile icon — only shown below 640px */}
      {!expanded && (
        <button
          type="button"
          className="k-search-icon-btn"
          onClick={() => setExpanded(true)}
          aria-label="Search"
        >
          <IconSearch />
        </button>
      )}

      {/* Input form — always visible on desktop, conditionally on mobile */}
      <form
        onSubmit={handleSubmit}
        className={`k-search-form${expanded ? " expanded" : ""}`}
      >
        <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
          <span style={{ position: "absolute", left: "0.65rem", color: "rgba(255,255,255,0.38)", pointerEvents: "none" }}>
            <IconSearch />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => { if (results.people.length || results.posts.length || results.orgs.length || results.vattams.length) setOpen(true); }}
            placeholder="Search people, posts, orgs…"
            className="k-search-input"
            autoComplete="off"
            autoFocus={expanded}
          />
        </div>
        {expanded && (
          <button type="button" onClick={handleClose} className="k-search-clear" aria-label="Close search">
            ✕
          </button>
        )}
      </form>

      {open && (
        <TypeaheadResults
          results={results}
          query={query}
          onClose={handleClose}
        />
      )}
    </div>
  );
}
