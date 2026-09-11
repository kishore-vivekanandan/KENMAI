"use client";

import React, { useState, useEffect } from "react";
import { CreateVattamInput, UpdateVattamInput, Vattam } from "../vattamActions";
import { TopicInput } from "./vattam-tag-input";

interface VattamFormProps {
  initialData?: Vattam;
  onSubmit: (data: CreateVattamInput | UpdateVattamInput) => void;
  onCancel: () => void;
}

export function VattamForm({ initialData, onSubmit, onCancel }: VattamFormProps) {
  const [name, setName] = useState(initialData?.name || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [emoji, setEmoji] = useState(initialData?.emoji || "");
  const [topics, setTopics] = useState<string[]>(initialData?.topics || []);
  const [disclaimer, setDisclaimer] = useState(initialData?.disclaimer || "");

  // Auto-generate slug
  useEffect(() => {
    if (!initialData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSlug(name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""));
    }
  }, [name, initialData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: CreateVattamInput | UpdateVattamInput = { name, slug, description, emoji, topics, disclaimer };
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <label className="k-label" style={{ fontWeight: "600" }}>Name</label>
        <input
          required
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="k-input"
          placeholder="e.g. Philosophy"
        />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <label className="k-label" style={{ fontWeight: "600" }}>Slug (URL)</label>
        <input
          required
          type="text"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          className="k-input"
          placeholder="e.g. philosophy"
        />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <label className="k-label" style={{ fontWeight: "600" }}>Emoji</label>
        <input
          type="text"
          value={emoji}
          onChange={(e) => setEmoji(e.target.value)}
          className="k-input"
          placeholder="e.g. 🧠"
          style={{ width: "60px", textAlign: "center", fontSize: "1.5rem" }}
        />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <label className="k-label" style={{ fontWeight: "600" }}>Description</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="k-input"
          style={{ resize: "vertical" }}
          placeholder="A brief description of this circle..."
        />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <label className="k-label" style={{ fontWeight: "600" }}>Topics</label>
        <TopicInput value={topics} onChange={setTopics} placeholder="Type a topic and press Enter" />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <label className="k-label" style={{ fontWeight: "600" }}>Disclaimer (Optional)</label>
        <textarea
          rows={3}
          value={disclaimer}
          onChange={(e) => setDisclaimer(e.target.value)}
          className="k-input"
          style={{ resize: "vertical", fontSize: "0.85rem", color: "var(--text-secondary)" }}
          placeholder="Add a fine-print caveat if needed..."
        />
      </div>

      <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
        <button
          type="button"
          onClick={onCancel}
          className="k-btn-ghost"
          style={{ flex: 1 }}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="k-btn-primary"
          style={{ flex: 2 }}
        >
          {initialData ? "Save Changes" : "Create Vattam"}
        </button>
      </div>
    </form>
  );
}
