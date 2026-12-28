"use server";

import { revalidatePath } from "next/cache";
import { adminContext } from "@/lib/auth";
import { plainError } from "@/lib/format";
import type { ActionResult } from "@/lib/types";

const NO_ACCESS: ActionResult = { ok: false, error: "Your admin session has ended. Sign in again." };

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

/** Sets (or clears, when empty) the public response. Admin updates skip the trigger that stamps replied_at, so set it here. */
export async function replyToReview(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  const id = String(form.get("id") ?? "");
  const reply = String(form.get("reply") ?? "").trim();
  if (reply.length > 1000) return { ok: false, error: "Keep the response under 1,000 characters." };

  const { error } = await ctx.supabase
    .from("reviews")
    .update(reply ? { reply, replied_at: new Date().toISOString() } : { reply: null, replied_at: null })
    .eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/reviews");
  return { ok: true, message: reply ? "Response published." : "Response removed." };
}

export async function setReviewStatus(id: string, status: "published" | "hidden"): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  const { error } = await ctx.supabase.from("reviews").update({ status }).eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/reviews");
  return { ok: true, message: status === "hidden" ? "Review hidden from diners." : "Review published again." };
}

// ---------------------------------------------------------------------------
// Diners (profiles)
// ---------------------------------------------------------------------------

async function activeAdminCount(ctx: NonNullable<Awaited<ReturnType<typeof adminContext>>>) {
  const { count } = await ctx.supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin").eq("status", "active");
  return count ?? 0;
}

export async function setProfileStatus(id: string, status: "active" | "suspended"): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  if (id === ctx.user.id && status === "suspended") return { ok: false, error: "You can’t suspend your own account." };

  const { data: target } = await ctx.supabase.from("profiles").select("role,status").eq("id", id).maybeSingle();
  if (!target) return { ok: false, error: "This account no longer exists." };
  if (status === "suspended" && target.role === "admin" && target.status === "active" && (await activeAdminCount(ctx)) <= 1) {
    return { ok: false, error: "This is the last active admin. Make someone else an admin first." };
  }

  const { error } = await ctx.supabase.from("profiles").update({ status }).eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/diners");
  return { ok: true, message: status === "suspended" ? "Account suspended. They can’t sign in or claim offers." : "Account reactivated." };
}

export async function setProfileRole(id: string, role: "admin" | "diner"): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;

  const { data: target } = await ctx.supabase.from("profiles").select("role,status").eq("id", id).maybeSingle();
  if (!target) return { ok: false, error: "This account no longer exists." };
  if (role === "diner" && target.role === "admin" && target.status === "active" && (await activeAdminCount(ctx)) <= 1) {
    return { ok: false, error: "This is the last active admin. Make someone else an admin first." };
  }

  const { error } = await ctx.supabase.from("profiles").update({ role }).eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/diners");
  return { ok: true, message: role === "admin" ? "Admin access granted." : "Admin access removed." };
}
