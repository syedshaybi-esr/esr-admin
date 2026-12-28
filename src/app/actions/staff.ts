"use server";

import { revalidatePath } from "next/cache";
import { adminContext } from "@/lib/auth";
import { esrAppUrl, plainError } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/types";

const NO_ACCESS = { ok: false as const, error: "Your admin session has ended. Sign in again." };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

export type StaffSaved = { ok: true; id: string; email: string; restaurant: string; status: string } | { ok: false; error: string };

export async function saveStaff(_: StaffSaved | null, form: FormData): Promise<StaffSaved> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;

  const id = str(form, "id");
  const email = str(form, "email").toLowerCase();
  const record = {
    full_name: str(form, "full_name"),
    email,
    phone: str(form, "phone").replace(/^\+92$/, "") || null,
    restaurant_id: str(form, "restaurant_id"),
    status: str(form, "status") === "suspended" ? "suspended" : "active",
  };
  if (!record.full_name) return { ok: false, error: "Enter the person’s full name." };
  if (!EMAIL.test(email)) return { ok: false, error: "Enter a valid email address." };
  if (!record.restaurant_id) return { ok: false, error: "Choose the restaurant this login manages." };

  const { data: restaurant } = await ctx.supabase.from("restaurants").select("name").eq("id", record.restaurant_id).maybeSingle();
  if (!restaurant) return { ok: false, error: "Choose a valid restaurant." };

  const { data, error } = id
    ? await ctx.supabase.from("restaurant_staff").update(record).eq("id", id).select("id").single()
    : await ctx.supabase.from("restaurant_staff").insert(record).select("id").single();

  if (error) {
    if (/duplicate key|unique/i.test(error.message)) {
      const { data: other } = await ctx.supabase
        .from("restaurant_staff")
        .select("restaurants(name)")
        .eq("email", email)
        .maybeSingle<{ restaurants: { name: string } | null }>();
      return { ok: false, error: `This email is already assigned to ${other?.restaurants?.name ?? "another restaurant"}. One email can manage one restaurant.` };
    }
    return { ok: false, error: plainError(error.message) };
  }

  revalidatePath("/restaurant-users");
  return { ok: true, id: data.id, email, restaurant: restaurant.name, status: record.status };
}

export async function setStaffStatus(id: string, status: "active" | "suspended"): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  const { error } = await ctx.supabase.from("restaurant_staff").update({ status }).eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/restaurant-users");
  return { ok: true, message: status === "suspended" ? "Login suspended. Portal access is revoked." : "Login reactivated." };
}

export async function deleteStaff(id: string): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  const { error } = await ctx.supabase.from("restaurant_staff").delete().eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/restaurant-users");
  return { ok: true, message: "Restaurant login removed." };
}

/**
 * Creates a one-time sign-in link to the restaurant portal for an active restaurant login.
 * The link goes straight to the ESR app's /auth/callback with a token hash, so it works whatever the
 * Supabase email template is. It expires with the project's OTP expiry (1 hour by default) and works once.
 */
export async function createStaffSignInLink(id: string): Promise<{ ok: true; url: string; email: string } | { ok: false; error: string }> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;

  const { data: staff } = await ctx.supabase
    .from("restaurant_staff")
    .select("email,status,restaurants(status)")
    .eq("id", id)
    .maybeSingle<{ email: string; status: string; restaurants: { status: string } | null }>();
  if (!staff) return { ok: false, error: "This restaurant login no longer exists." };
  if (staff.status !== "active") return { ok: false, error: "Activate this login before sending a sign-in link." };

  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email: staff.email });
  if (error || !data.properties?.hashed_token) return { ok: false, error: error?.message || "Could not create a sign-in link." };

  const url = new URL("/auth/callback", esrAppUrl());
  url.searchParams.set("token_hash", data.properties.hashed_token);
  // New users get a "signup" token, existing users a "magiclink" token.
  url.searchParams.set("type", data.properties.verification_type);
  url.searchParams.set("next", "/business/overview");
  return { ok: true, url: url.toString(), email: staff.email };
}
