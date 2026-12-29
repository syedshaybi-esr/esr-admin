"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminContext } from "@/lib/auth";
import { plainError } from "@/lib/format";
import type { ActionResult } from "@/lib/types";

const NO_ACCESS: ActionResult = { ok: false, error: "Your admin session has ended. Sign in again." };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const int = (form: FormData, key: string) => {
  const raw = str(form, key);
  return raw === "" ? NaN : Math.round(Number(raw));
};

export async function saveOffer(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;

  const id = str(form, "id");
  const record = {
    restaurant_id: str(form, "restaurant_id"),
    title: str(form, "title"),
    discount_percent: int(form, "discount_percent"),
    min_bill: int(form, "min_bill"),
    max_discount: int(form, "max_discount"),
    status: str(form, "status") === "paused" ? "paused" : "active",
    start_date: str(form, "start_date"),
    end_date: str(form, "end_date") || null,
    available_days: str(form, "available_days") || "Every day",
    terms: str(form, "terms"),
  };
  if (!record.restaurant_id) return { ok: false, error: "Choose a restaurant." };
  if (!record.title) return { ok: false, error: "Enter an offer title." };
  if (!(record.discount_percent >= 1 && record.discount_percent <= 90)) return { ok: false, error: "Discount must be between 1% and 90%." };
  if (!(record.min_bill >= 0)) return { ok: false, error: "Minimum bill must be PKR 0 or more." };
  if (!(record.max_discount >= 1)) return { ok: false, error: "Maximum discount must be at least PKR 1." };
  if (!DATE.test(record.start_date)) return { ok: false, error: "Choose the start date." };
  if (record.end_date && !DATE.test(record.end_date)) return { ok: false, error: "Enter a valid end date, or leave it empty." };
  if (record.end_date && record.end_date < record.start_date) return { ok: false, error: "End date can’t be before the start date." };

  const { data: restaurant } = await ctx.supabase.from("restaurants").select("id").eq("id", record.restaurant_id).maybeSingle();
  if (!restaurant) return { ok: false, error: "Choose a valid restaurant." };

  const now = new Date().toISOString();
  if (id) {
    const { data: before } = await ctx.supabase.from("offers").select("status").eq("id", id).maybeSingle();
    if (!before) return { ok: false, error: "This offer no longer exists." };
    // Re-activating a paused offer moves it to the top of "Latest discounts".
    const reactivated = before.status !== "active" && record.status === "active";
    const { error } = await ctx.supabase
      .from("offers")
      .update(reactivated ? { ...record, published_at: now } : record)
      .eq("id", id);
    if (error) return { ok: false, error: plainError(error.message) };
  } else {
    const { error } = await ctx.supabase.from("offers").insert({ ...record, published_at: now });
    if (error) return { ok: false, error: plainError(error.message) };
  }

  revalidatePath("/", "layout");
  redirect(`/offers?${id ? "saved" : "created"}=1`);
}

export async function toggleOffer(id: string): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  const { data: offer } = await ctx.supabase.from("offers").select("status").eq("id", id).maybeSingle();
  if (!offer) return { ok: false, error: "This offer no longer exists." };
  const activating = offer.status !== "active";
  const { error } = await ctx.supabase
    .from("offers")
    .update(activating ? { status: "active", published_at: new Date().toISOString() } : { status: "paused" })
    .eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/", "layout");
  return { ok: true, message: activating ? "Offer activated." : "Offer paused. Diners no longer see it." };
}
