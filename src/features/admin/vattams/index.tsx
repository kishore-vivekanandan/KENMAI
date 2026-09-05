"use client";

import React, { useState, useTransition } from "react";
import { Vattam, createVattam, updateVattam, deleteVattam } from "../vattamActions";
import { VattamTable } from "./components/vattam-table";
import { VattamDialog } from "./components/vattam-dialog";

// Since I don't know if there's a toast/notification system, I'll use window.alert for now.
// Or I'll just rely on the revalidatePath and the user seeing the change.

interface VattamManagementProps {
  initialVattams: Vattam[];
}

export function VattamManagement({ initialVattams }: VattamManagementProps) {
  const [vattams, setVattams] = useState<Vattam[]>(initialVattams);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingVattam, setEditingVattam] = useState<Vattam | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const handleOpenCreate = () => {
    setEditingVattam(undefined);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (vattam: Vattam) => {
    setEditingVattam(vattam);
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this Vattam? This cannot be undone.")) return;

    startTransition(async () => {
      try {
        await deleteVattam(id);
        setVattams((prev) => prev.filter((v) => v.id !== id));
      } catch (err: any) {
        alert(err.message);
      }
    });
  };

  const handleSave = (data: any) => {
    startTransition(async () => {
      try {
        if (editingVattam) {
          await updateVattam(editingVattam.id, data);
          // Instead of full refresh, we can optimistically update or just rely on revalidatePath
          // but since this is client state, we need to refresh it.
          // A simple way is to re-fetch, but since we are in a transition, let's just refresh the page or reload data.
          // For now, a simple refresh is easiest for this demo.
          window.location.reload();
        } else {
          await createVattam(data);
          window.location.reload();
        }
      } catch (err: any) {
        alert(err.message);
      }
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="k-section-title" style={{ margin: 0 }}>Vattams</h2>
        <button
          onClick={handleOpenCreate}
          className="k-btn-primary"
          style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }}
        >
          + Create Vattam
        </button>
      </div>

      <VattamTable
        vattams={vattams}
        onEdit={handleOpenEdit}
        onDelete={handleDelete}
      />

      <VattamDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSave}
        initialData={editingVattam}
        title={editingVattam ? "Edit Vattam" : "Create Vattam"}
      />

      {isPending && (
        <div
          style={{
            position: "fixed",
            bottom: "2rem",
            right: "2rem",
            backgroundColor: "var(--teal)",
            color: "white",
            padding: "0.75rem 1.5rem",
            borderRadius: "var(--radius)",
            boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
            zIndex: 2000,
          }}
        >
          Processing...
        </div>
      )}
    </div>
  );
}
