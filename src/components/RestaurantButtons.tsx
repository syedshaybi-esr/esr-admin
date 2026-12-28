"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteRestaurant, setRestaurantStatus } from "@/app/actions/restaurants";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

export function RestaurantStatusButton({ id, active, className = "outline" }: { id: string; active: boolean; className?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setRestaurantStatus(id, active ? "inactive" : "active");
          toast(r.ok ? r.message || "Saved." : r.error);
          router.refresh();
        })
      }
    >
      {pending ? "Saving…" : active ? "Deactivate" : "Set active"}
    </button>
  );
}

export function DeleteRestaurantButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" className="danger" onClick={() => setOpen(true)}>
        Delete permanently…
      </button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <span className="label">THIS CAN’T BE UNDONE</span>
        <h2>Delete {name}?</h2>
        <p>
          This permanently removes the restaurant <strong>and all of its offers, menu, restaurant logins, reviews and discount history</strong>. Diners
          lose their claim records for it. To just hide it from diners, use <em>Deactivate</em> instead.
        </p>
        <label className="field">
          Type the restaurant name to confirm
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={name} />
        </label>
        {error && <p className="error-text">{error}</p>}
        <div className="form-actions">
          <button
            type="button"
            className="danger"
            disabled={pending || typed.trim().toLowerCase() !== name.trim().toLowerCase()}
            onClick={() =>
              start(async () => {
                const r = await deleteRestaurant(id, typed);
                if (r && !r.ok) setError(r.error);
              })
            }
          >
            {pending ? "Deleting…" : "Delete restaurant and its data"}
          </button>
          <button type="button" className="outline" onClick={() => setOpen(false)}>
            Keep it
          </button>
        </div>
      </Modal>
    </>
  );
}
