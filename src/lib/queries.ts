import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RestaurantOption } from "@/components/OfferForm";

/** All restaurants as picker options (name, place, active flag). */
export async function restaurantOptions(supabase: SupabaseClient): Promise<RestaurantOption[]> {
  const { data } = await supabase.from("restaurants").select("id,name,city,area,status").order("name").limit(2000);
  return (data ?? []).map((r) => ({
    value: r.id,
    label: r.name,
    hint: [r.area, r.city].filter(Boolean).join(", ") + (r.status === "inactive" ? " · inactive" : ""),
    active: r.status === "active",
  }));
}

/** Reads every row of a select in pages of 1,000 (Supabase's default response cap). */
export async function fetchAll<T>(supabase: SupabaseClient, table: string, select: string, max = 50_000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await supabase.from(table).select(select).order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export type VoucherLite = { id: string; restaurant_id: string; offer_id: string | null; status: "awaiting" | "verified" | "expired"; saving: number | null; issued_at: string; expires_at: string };
export const VOUCHER_LITE = "id,restaurant_id,offer_id,status,saving,issued_at,expires_at";

/** id → name for every restaurant. */
export async function restaurantNames(supabase: SupabaseClient) {
  const rows = await fetchAll<{ id: string; name: string }>(supabase, "restaurants", "id,name");
  return new Map(rows.map((r) => [r.id, r.name]));
}

export function countBy<T>(rows: T[], key: (r: T) => string | null | undefined, value: (r: T) => number = () => 1) {
  const m = new Map<string, number>();
  rows.forEach((r) => {
    const k = key(r);
    if (k) m.set(k, (m.get(k) ?? 0) + value(r));
  });
  return m;
}

export const topN = (m: Map<string, number>, n: number) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
