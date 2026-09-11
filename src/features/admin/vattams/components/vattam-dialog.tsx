"use client";

import React from "react";
import { VattamForm } from "./vattam-form";
import { Vattam, CreateVattamInput, UpdateVattamInput } from "../vattamActions";

interface VattamDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CreateVattamInput | UpdateVattamInput) => void;
  initialData?: Vattam;
  title: string;
}

export function VattamDialog({ isOpen, onClose, onSave, initialData, title }: VattamDialogProps) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        backdropFilter: "blur(4px)",
      }}
      onClick={onClose}
    >
      <div
        className="k-card"
        style={{
          width: "100%",
          maxWidth: "500px",
          maxHeight: "90vh",
          overflowY: "auto",
          padding: "2rem",
          position: "relative",
          backgroundColor: "var(--surface)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="k-page-title" style={{ marginBottom: "1.5rem" }}>{title}</h2>
        <VattamForm
          initialData={initialData}
          onSubmit={onSave}
          onCancel={onClose}
        />
      </div>
    </div>
  );
}
