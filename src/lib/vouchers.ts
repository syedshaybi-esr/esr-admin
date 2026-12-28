import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pktDayStartISO } from "./format";

export type VoucherFilters = { restaurant?: string; status?: string; from?: string; to?: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Voucher query with the Discounts page filters. Expiry is computed: awaiting + past expires_at = expired. */
export function voucherQuery(supabase: SupabaseClient, f: VoucherFilters, select: string, count = false) {
  let q = supabase.from("vouchers").select(select, count ? { count: "exact" } : undefined).order("issued_at", { ascending: false });
  const now = new Date().toISOString();
  if (f.restaurant) q = q.eq("restaurant_id", f.restaurant);
  if (f.status === "verified") q = q.eq("status", "verified");
  if (f.status === "awaiting") q = q.eq("status", "awaiting").gt("expires_at", now);
  if (f.status === "expired") q = q.or(`status.eq.expired,and(status.eq.awaiting,expires_at.lte.${now})`);
  if (f.from && DATE.test(f.from)) q = q.gte("issued_at", pktDayStartISO(f.from));
  if (f.to && DATE.test(f.to)) {
    const next = new Date(`${f.to}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    q = q.lt("issued_at", pktDayStartISO(next.toISOString().slice(0, 10)));
  }
  return q;
}
