"use client";

import React, { useState } from "react";

interface TopicInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
}

export function TopicInput({ value, onChange, placeholder = "Add topic..." }: TopicInputProps) {
  const [inputValue, setInputValue] = useState("");

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const trimmed = inputValue.trim();
      if (trimmed && !value.includes(trimmed)) {
        onChange([...value, trimmed]);
        setInputValue("");
      }
    } else if (e.key === "Backspace" && !inputValue && value.length > 0) {
      e.preventDefault();
      onChange(value.slice(0, -1));
    }
  };

  const removeTopic = (topicToRemove: string) => {
    onChange(value.filter((t) => t !== topicToRemove));
  };

  return (
    <div
      className="k-input-wrap"
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.5rem",
        padding: "0.5rem",
        border: "1px solid var(--input-border)",
        borderRadius: "var(--radius)",
        backgroundColor: "var(--input-bg)",
        minHeight: "40px",
        alignItems: "center",
      }}
    >
      {value.map((topic) => (
        <span
          key={topic}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.25rem",
            backgroundColor: "var(--teal-subtle)",
            color: "var(--teal)",
            padding: "0.25rem 0.5rem",
            borderRadius: "var(--radius)",
            fontSize: "0.85rem",
            fontWeight: "500",
          }}
        >
          {topic}
          <button
            type="button"
            onClick={() => removeTopic(topic)}
            style={{
              border: "none",
              background: "none",
              color: "var(--teal)",
              cursor: "pointer",
              padding: "0",
              fontSize: "1rem",
              lineHeight: "1",
            }}
          >
            ×
          </button>
        </span>
      ))}
      <input
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={value.length === 0 ? placeholder : ""}
        style={{
          flex: "1",
          minWidth: "120px",
          border: "none",
          outline: "none",
          backgroundColor: "transparent",
          fontSize: "0.85rem",
          color: "var(--text-primary)",
          padding: "0.25rem",
        }}
      />
    </div>
  );
}
