"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createStaffSignInLink, deleteStaff, saveStaff, setStaffStatus, type StaffSaved } from "@/app/actions/staff";
import type { Staff } from "@/lib/types";
import { Combobox, type ComboOption } from "./Combobox";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

type Editing = Partial<Staff> | null;

function StaffForm({ staff, restaurants, onSaved }: { staff: Partial<Staff>; restaurants: ComboOption[]; onSaved: (s: Extract<StaffSaved, { ok: true }>) => void }) {
  const [state, action, pending] = useActionState(saveStaff, null);
  useEffect(() => {
    if (state?.ok) onSaved(state);
  }, [state, onSaved]);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={staff.id ?? ""} />
      <div className="formgrid">
        <label className="field">
          Full name *
          <input name="full_name" required defaultValue={staff.full_name ?? ""} />
        </label>
        <label className="field">
          Email *
          <input name="email" type="email" required defaultValue={staff.email ?? ""} autoComplete="off" />
        </label>
        <label className="field">
          Mobile (+92)
          <input name="phone" type="tel" defaultValue={staff.phone || "+92 "} />
        </label>
        <label className="field">
          Account status
          <select name="status" defaultValue={staff.status ?? "active"}>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </label>
        <div className="field" style={{ gridColumn: "1/-1" }}>
          Assigned restaurant *
          <Combobox name="restaurant_id" options={restaurants} defaultValue={staff.restaurant_id} required placeholder="Search restaurants…" />
        </div>
      </div>
      <p className="notice">The restaurant team signs in to the Business workspace with an email magic link. One email can manage one restaurant.</p>
      {state && !state.ok && <p className="error-text" role="alert">{state.error}</p>}
      <button className="primary" disabled={pending}>
        {pending ? "Saving…" : "Save restaurant user"}
      </button>
    </form>
  );
}

export function SignInLinkButton({ id, label = "Send sign-in link", className = "outline" }: { id: string; label?: string; className?: string }) {
  const [link, setLink] = useState<{ url: string; email: string } | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await createStaffSignInLink(id);
            if (r.ok) setLink(r);
            else toast(r.error);
          })
        }
      >
        {pending ? "Creating…" : label}
      </button>
      <Modal open={!!link} onClose={() => setLink(null)}>
        <span className="label">ONE-TIME SIGN-IN LINK</span>
        <h2>Share this with {link?.email}</h2>
        <p>
          Send it to the restaurant directly (for example by WhatsApp or email). It signs them in to their Business workspace, works once, and
          expires in about an hour.
        </p>
        <div className="copybox">
          <input readOnly value={link?.url ?? ""} onFocus={(e) => e.target.select()} aria-label="Sign-in link" />
          <button
            type="button"
            className="primary"
            onClick={() => {
              navigator.clipboard.writeText(link?.url ?? "").then(
                () => toast("Link copied."),
                () => toast("Couldn’t copy. Select the link and copy it."),
              );
            }}
          >
            Copy
          </button>
        </div>
        <p className="muted">Anyone with this link can sign in as this restaurant until it’s used or expires. Share it only with the restaurant.</p>
      </Modal>
    </>
  );
}

export function StaffStatusButton({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <button
      type="button"
      className="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await setStaffStatus(id, active ? "suspended" : "active");
          toast(r.ok ? r.message || "Saved." : r.error);
          router.refresh();
        })
      }
    >
      {active ? "Suspend" : "Activate"}
    </button>
  );
}

export function StaffDeleteButton({ id, email }: { id: string; email: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <button
      type="button"
      className="link-button"
      style={{ display: "inline", width: "auto", padding: 0, color: "#a32d3d", fontSize: 12 }}
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Remove the restaurant login for ${email}? They will lose portal access. Their restaurant and its data are kept.`)) return;
        start(async () => {
          const r = await deleteStaff(id);
          toast(r.ok ? r.message || "Removed." : r.error);
          router.refresh();
        });
      }}
    >
      Remove
    </button>
  );
}

/** "Create restaurant user" / "Edit" buttons, the form modal, and the confirmation that follows a save. */
export function StaffEditor({ staff, restaurants, esrAppUrl, label, className = "outline" }: { staff?: Staff; restaurants: ComboOption[]; esrAppUrl: string; label: string; className?: string }) {
  const [editing, setEditing] = useState<Editing>(null);
  const [saved, setSaved] = useState<Extract<StaffSaved, { ok: true }> | null>(null);
  const router = useRouter();
  return (
    <>
      <button type="button" className={className} onClick={() => setEditing(staff ?? {})}>
        {label}
      </button>
      <Modal open={!!editing} onClose={() => setEditing(null)}>
        <h2>{editing?.id ? "Edit" : "Create"} restaurant user</h2>
        <p>Assign a restaurant to give its team access to its own reviews, offers, profile and code verification.</p>
        {editing && (
          <StaffForm
            staff={editing}
            restaurants={restaurants}
            onSaved={(s) => {
              setEditing(null);
              setSaved(s);
              router.refresh();
            }}
          />
        )}
      </Modal>
      <Modal open={!!saved} onClose={() => setSaved(null)}>
        <span className="label">RESTAURANT USER SAVED</span>
        <h2>{saved?.status === "active" ? "Ready to sign in." : "Saved as suspended."}</h2>
        {saved?.status === "active" ? (
          <>
            <p>
              <strong>{saved.email}</strong> can now sign in to <strong>{saved.restaurant}</strong> at{" "}
              <a href={`${esrAppUrl}/business`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
                {esrAppUrl}/business
              </a>
              .
            </p>
            <p className="muted">They can request their own sign-in email there, or you can create a one-time link to send them now.</p>
            <SignInLinkButton id={saved.id} className="primary" label="Create sign-in link →" />
          </>
        ) : (
          <p>
            <strong>{saved?.email}</strong> is assigned to <strong>{saved?.restaurant}</strong> but can’t sign in until you activate the login.
          </p>
        )}
      </Modal>
    </>
  );
}
