"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { replyToReview, setProfileRole, setProfileStatus, setReviewStatus } from "@/app/actions/moderation";
import type { ActionResult } from "@/lib/types";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

/** A button that runs one server action, optionally after a confirm(), then toasts and refreshes. */
function ActionButton({ run, label, confirm, className = "outline" }: { run: () => Promise<ActionResult>; label: string; confirm?: string; className?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await run();
          toast(r.ok ? r.message || "Saved." : r.error);
          router.refresh();
        });
      }}
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

export function ReviewVisibilityButton({ id, hidden }: { id: string; hidden: boolean }) {
  return <ActionButton run={() => setReviewStatus(id, hidden ? "published" : "hidden")} label={hidden ? "Unhide" : "Hide"} />;
}

function ReplyForm({ id, reply, onDone }: { id: string; reply: string; onDone: () => void }) {
  const [state, action, pending] = useActionState(replyToReview, null);
  const toast = useToast();
  useEffect(() => {
    if (state?.ok) {
      toast(state.message || "Saved.");
      onDone();
    }
  }, [state, toast, onDone]);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <label className="field">
        Public response (shown under the review as the restaurant’s reply)
        <textarea name="reply" defaultValue={reply} maxLength={1000} required={!reply} />
      </label>
      {reply && <p className="muted">Clear the text and save to remove the response.</p>}
      {state && !state.ok && <p className="error-text">{state.error}</p>}
      <p>
        <button className="primary" disabled={pending}>
          {pending ? "Saving…" : "Publish response"}
        </button>
      </p>
    </form>
  );
}

export function ReplyButton({ id, name, reply }: { id: string; name: string; reply: string | null }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" className="outline" onClick={() => setOpen(true)}>
        {reply ? "Edit response" : "Respond"}
      </button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <h2>Respond to {name}</h2>
        {open && (
          <ReplyForm
            id={id}
            reply={reply || ""}
            onDone={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        )}
      </Modal>
    </>
  );
}

export function ProfileButtons({ id, name, role, status, isSelf }: { id: string; name: string; role: string; status: string; isSelf: boolean }) {
  return (
    <div className="actions">
      {!isSelf && (
        <ActionButton
          run={() => setProfileStatus(id, status === "active" ? "suspended" : "active")}
          label={status === "active" ? "Suspend" : "Activate"}
          confirm={status === "active" ? `Suspend ${name}? They won’t be able to sign in to the ESR app or claim offers.` : undefined}
        />
      )}
      <ActionButton
        run={() => setProfileRole(id, role === "admin" ? "diner" : "admin")}
        label={role === "admin" ? "Remove admin" : "Make admin"}
        confirm={
          role === "admin"
            ? isSelf
              ? "Remove your own admin access? You’ll be signed out of the admin app."
              : `Remove admin access from ${name}?`
            : `Give ${name} full admin access to the ESR network?`
        }
      />
    </div>
  );
}
