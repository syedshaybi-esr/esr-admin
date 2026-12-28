import Link from "next/link";
import { OfferToggle } from "@/components/OfferToggle";
import { DataTable, Pill, SectionHead, param, type SearchParams } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { OFFER_LABEL, money, offerState, todayPKT, type OfferState } from "@/lib/format";
import { restaurantOptions } from "@/lib/queries";
import type { Offer } from "@/lib/types";

type Row = Offer & { restaurants: { name: string; status: string } | null };

export default async function OffersPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const restaurant = param(sp, "restaurant");
  const status = param(sp, "status") as OfferState | undefined;

  let query = supabase.from("offers").select("*, restaurants(name,status)").order("published_at", { ascending: false }).limit(1000);
  if (restaurant) query = query.eq("restaurant_id", restaurant);
  const [{ data, error }, options] = await Promise.all([query, restaurantOptions(supabase)]);
  if (error) throw new Error(error.message);

  const today = todayPKT();
  const rows = ((data ?? []) as Row[])
    .map((o) => ({ ...o, state: offerState(o, today) }))
    .filter((o) => !status || o.state === status);

  return (
    <>
      <SectionHead
        kicker="DISCOUNTS THAT BRING PEOPLE TO THE TABLE"
        title="Manage offers"
        action={
          <Link className="primary" href={restaurant ? `/offers/new?restaurant=${restaurant}` : "/offers/new"}>
            ＋ Create offer
          </Link>
        }
      />
      <form className="filters">
        <select name="restaurant" defaultValue={restaurant ?? ""} aria-label="Restaurant" style={{ maxWidth: 320 }}>
          <option value="">All restaurants</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ""} aria-label="Status">
          <option value="">Any status</option>
          <option value="live">Live</option>
          <option value="paused">Paused</option>
          <option value="outside">Outside validity</option>
        </select>
        <button className="outline">Filter</button>
        {(restaurant || status) && (
          <Link href="/offers" className="muted">
            Clear
          </Link>
        )}
      </form>
      <DataTable
        headers={["Offer", "Restaurant", "Discount", "Validity", "Status", "Actions"]}
        empty={restaurant || status ? "No offers match these filters." : "No records yet."}
        rows={rows.map((o) => [
          <span key="t">
            <strong style={{ fontWeight: 600 }}>{o.title}</strong>
            <span className="muted" style={{ display: "block" }}>
              {o.min_bill > 0 ? `Min. bill ${money(o.min_bill)} · ` : ""}cap {money(o.max_discount)}
            </span>
          </span>,
          o.restaurants ? (
            <Link key="r" href={`/restaurants/${o.restaurant_id}`}>
              {o.restaurants.name}
            </Link>
          ) : (
            "—"
          ),
          `${o.discount_percent}%`,
          `${o.start_date} → ${o.end_date}`,
          <span key="s">
            <Pill tone={o.state}>{OFFER_LABEL[o.state]}</Pill>
            {o.state === "live" && o.restaurants?.status === "inactive" && (
              <span className="muted" style={{ display: "block" }}>
                Hidden: restaurant inactive
              </span>
            )}
          </span>,
          <div className="actions" key="a">
            <Link className="outline" href={`/offers/${o.id}`}>
              Edit
            </Link>
            <OfferToggle id={o.id} active={o.status === "active"} />
          </div>,
        ])}
      />
    </>
  );
}
