import Link from "next/link";
import { HBars, SectionHead } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { firstName, money, offerState, todayPKT } from "@/lib/format";
import { VOUCHER_LITE, countBy, fetchAll, restaurantNames, topN, type VoucherLite } from "@/lib/queries";

export default async function OverviewPage() {
  const { supabase, profile, user } = await requireAdmin();

  const head = { count: "exact" as const, head: true };
  const [{ count: total }, { count: active }, { count: reviews }, offers, vouchers, names] = await Promise.all([
    supabase.from("restaurants").select("id", head),
    supabase.from("restaurants").select("id", head).eq("status", "active"),
    supabase.from("reviews").select("id", head),
    fetchAll<{ status: "active" | "paused"; start_date: string; end_date: string | null; restaurants: { status: string } | null }>(
      supabase,
      "offers",
      "id,status,start_date,end_date,restaurants(status)",
    ),
    fetchAll<VoucherLite>(supabase, "vouchers", VOUCHER_LITE),
    restaurantNames(supabase),
  ]);

  const today = todayPKT();
  const liveOffers = offers.filter((o) => offerState(o, today, o.restaurants?.status === "active") === "live").length;
  const verified = vouchers.filter((v) => v.status === "verified");
  const savings = verified.reduce((s, v) => s + (v.saving ?? 0), 0);
  const inactive = (total ?? 0) - (active ?? 0);
  const top = topN(countBy(vouchers, (v) => v.restaurant_id), 10).map(([id, n]) => ({ label: names.get(id) ?? "Removed restaurant", value: n }));

  const tiles: [string, string | number, string?][] = [
    ["Restaurants", `${active ?? 0} / ${total ?? 0}`, "/restaurants"],
    ["Discounts availed", vouchers.length, "/discounts"],
    ["Verified discounts", verified.length, "/discounts?status=verified"],
    ["Diner savings", money(savings), "/analytics"],
    ["Reviews posted", reviews ?? 0, "/reviews"],
    ["Live offers", liveOffers, "/offers?status=live"],
  ];

  return (
    <>
      <SectionHead kicker="PAKISTAN · PLATFORM OVERVIEW" title={`Welcome, ${firstName(profile.full_name || user.email)}.`} />
      <div className="stats six">
        {tiles.map(([label, value, href]) => (
          <Link key={label} href={href!} className="tile-link">
            <div className="stat">
              <span className="label">{label}</span>
              <strong>{value}</strong>
            </div>
          </Link>
        ))}
      </div>
      {inactive > 0 && (
        <Link href="/restaurants?status=inactive" className="tile-link">
          <div className="stat" style={{ marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <div>
              <span className="label">NEEDS DETAILS</span>
              <strong>{inactive} restaurants</strong>
              <p style={{ margin: "6px 0 0", fontSize: 13 }}>Hidden from diners. Complete the address, phone and photos, then set them Active.</p>
            </div>
            <span className="outline">Review backlog →</span>
          </div>
        </Link>
      )}
      <div className="panel" style={{ marginTop: 18 }}>
        <h2 style={{ marginTop: 0 }}>Discounts by restaurant</h2>
        <p className="muted" style={{ marginTop: -8 }}>Top 10 restaurants by codes claimed, all time.</p>
        <HBars items={top} empty="No discounts claimed yet. Claims appear here once diners avail an offer." />
      </div>
      <div className="band">
        <div>
          <h3>Grow your restaurant network.</h3>
          <p>Add a restaurant, publish an offer and invite its team.</p>
        </div>
        <div className="actions">
          <Link className="primary" href="/restaurants/new">
            Add restaurant →
          </Link>
          <Link className="outline" href="/offers/new">
            Create offer
          </Link>
        </div>
      </div>
    </>
  );
}
