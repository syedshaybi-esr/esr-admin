import Link from "next/link";
import { RestaurantStatusButton } from "@/components/RestaurantButtons";
import { DataTable, Pagination, Pill, SectionHead, pageParam, param, type SearchParams } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { CITIES, esrAppUrl } from "@/lib/format";
import { cleanSearch } from "@/lib/search";
import type { Restaurant } from "@/lib/types";

const PAGE_SIZE = 25;

export default async function RestaurantsPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q");
  const city = param(sp, "city");
  const status = param(sp, "status");
  const verified = param(sp, "verified");
  const page = pageParam(sp);

  let query = supabase
    .from("restaurants")
    .select("id,name,city,area,categories,verified,status", { count: "exact" })
    .order("name")
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const term = cleanSearch(q);
  if (term) query = query.or(`name.ilike.%${term}%,area.ilike.%${term}%`);
  if (city && CITIES.includes(city)) query = query.eq("city", city);
  if (status === "active" || status === "inactive") query = query.eq("status", status);
  if (verified === "yes" || verified === "no") query = query.eq("verified", verified === "yes");

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Pick<Restaurant, "id" | "name" | "city" | "area" | "categories" | "verified" | "status">[];

  return (
    <>
      <SectionHead
        kicker="YOUR PARTNER NETWORK"
        title="Restaurants"
        action={
          <Link className="primary" href="/restaurants/new">
            ＋ Add restaurant
          </Link>
        }
      />
      <form className="filters" role="search">
        <input type="search" name="q" defaultValue={q} placeholder="Search by name or area" aria-label="Search restaurants" />
        <select name="city" defaultValue={city ?? ""} aria-label="City">
          <option value="">All cities</option>
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ""} aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select name="verified" defaultValue={verified ?? ""} aria-label="Address status">
          <option value="">Any address</option>
          <option value="yes">Verified</option>
          <option value="no">Unconfirmed</option>
        </select>
        <button className="outline">Filter</button>
        {(q || city || status || verified) && (
          <Link href="/restaurants" className="muted">
            Clear
          </Link>
        )}
      </form>
      <DataTable
        headers={["Restaurant", "City / Area", "Category", "Address status", "Status", "Actions"]}
        empty={q || city || status || verified ? "No restaurants match these filters." : "No records yet."}
        rows={rows.map((r) => [
          <Link key="n" href={`/restaurants/${r.id}`} style={{ fontWeight: 600 }}>
            {r.name}
          </Link>,
          `${r.city} / ${r.area || "—"}`,
          r.categories.join(", ") || "—",
          <Pill key="v" tone={r.verified ? "verified" : "unconfirmed"}>
            {r.verified ? "Verified" : "Unconfirmed"}
          </Pill>,
          <Pill key="s" tone={r.status}>
            {r.status === "active" ? "Active" : "Inactive"}
          </Pill>,
          <div className="actions" key="a">
            <Link className="outline" href={`/restaurants/${r.id}`}>
              Edit
            </Link>
            <RestaurantStatusButton id={r.id} active={r.status === "active"} />
            <a href={`${esrAppUrl()}/restaurants/${r.id}`} target="_blank" rel="noreferrer">
              View ↗
            </a>
          </div>,
        ])}
      />
      <Pagination base="/restaurants" params={{ q, city, status, verified }} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </>
  );
}
