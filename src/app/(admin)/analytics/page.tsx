import Link from "next/link";
import { DataTable, HBars, PairedColumns, SectionHead } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { money, pktDate, pktWeekStart, todayPKT } from "@/lib/format";
import { VOUCHER_LITE, countBy, fetchAll, restaurantNames, topN, type VoucherLite } from "@/lib/queries";

const WEEKS = 12;

export default async function AnalyticsPage() {
  const { supabase } = await requireAdmin();
  const [vouchers, reviews, offers, names] = await Promise.all([
    fetchAll<VoucherLite>(supabase, "vouchers", VOUCHER_LITE),
    fetchAll<{ restaurant_id: string; rating: number; status: string }>(supabase, "reviews", "id,restaurant_id,rating,status"),
    fetchAll<{ id: string; title: string; restaurant_id: string; discount_percent: number }>(supabase, "offers", "id,title,restaurant_id,discount_percent"),
    restaurantNames(supabase),
  ]);
  const name = (id: string) => names.get(id) ?? "Removed restaurant";

  // Claims vs verified, by PKT week (Monday start), last 12 weeks.
  const thisWeek = pktWeekStart(new Date(`${todayPKT()}T12:00:00+05:00`).toISOString());
  const weeks: string[] = [];
  for (let i = WEEKS - 1; i >= 0; i--) {
    const d = new Date(`${thisWeek}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - i * 7);
    weeks.push(d.toISOString().slice(0, 10));
  }
  const claimsByWeek = countBy(vouchers, (v) => pktWeekStart(v.issued_at));
  const verifiedByWeek = countBy(
    vouchers.filter((v) => v.status === "verified"),
    (v) => pktWeekStart(v.issued_at),
  );
  const weekly = weeks.map((w) => ({
    label: pktDate(`${w}T12:00:00+05:00`, { day: "numeric", month: "short" }),
    a: claimsByWeek.get(w) ?? 0,
    b: verifiedByWeek.get(w) ?? 0,
  }));
  const recentClaims = weekly.reduce((s, w) => s + w.a, 0);

  const verified = vouchers.filter((v) => v.status === "verified");
  const savingsBy = countBy(verified, (v) => v.restaurant_id, (v) => v.saving ?? 0);
  const claimsBy = countBy(vouchers, (v) => v.restaurant_id);
  const verifiedBy = countBy(verified, (v) => v.restaurant_id);

  // Ratings over published reviews.
  const published = reviews.filter((r) => r.status === "published");
  const ratingSum = countBy(published, (r) => r.restaurant_id, (r) => Number(r.rating));
  const ratingCount = countBy(published, (r) => r.restaurant_id);
  const byRating = [...ratingCount.entries()]
    .map(([id, n]) => ({ id, n, avg: (ratingSum.get(id) ?? 0) / n }))
    .sort((a, b) => b.avg - a.avg || b.n - a.n)
    .slice(0, 10);

  // Offer conversion: verified ÷ claims.
  const offerClaims = countBy(vouchers, (v) => v.offer_id);
  const offerVerified = countBy(verified, (v) => v.offer_id);
  const offerRows = offers
    .filter((o) => offerClaims.has(o.id))
    .map((o) => ({ ...o, claims: offerClaims.get(o.id) ?? 0, verified: offerVerified.get(o.id) ?? 0 }))
    .sort((a, b) => b.claims - a.claims);

  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  const totalSavings = verified.reduce((s, v) => s + (v.saving ?? 0), 0);

  return (
    <>
      <SectionHead kicker="HOW THE NETWORK IS PERFORMING" title="Analytics" />
      <div className="stats">
        <div className="stat">
          <span className="label">Claims, all time</span>
          <strong>{vouchers.length}</strong>
        </div>
        <div className="stat">
          <span className="label">Verified</span>
          <strong>{verified.length}</strong>
        </div>
        <div className="stat">
          <span className="label">Conversion</span>
          <strong>{pct(verified.length, vouchers.length)}</strong>
        </div>
        <div className="stat">
          <span className="label">Diner savings</span>
          <strong>{money(totalSavings)}</strong>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <h2 style={{ marginTop: 0 }}>Claims and verified discounts by week</h2>
        <p className="muted" style={{ marginTop: -8 }}>
          Last {WEEKS} weeks (PKT, weeks start Monday) · {recentClaims} claims in this period.
        </p>
        <PairedColumns items={weekly} labels={["Claims", "Verified"]} />
      </div>

      <div className="grid2">
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Savings by restaurant</h3>
          <HBars items={topN(savingsBy, 10).map(([id, v]) => ({ label: name(id), value: v }))} format={money} empty="No verified discounts yet." />
        </div>
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Top restaurants by claims</h3>
          <HBars items={topN(claimsBy, 10).map(([id, v]) => ({ label: name(id), value: v }))} empty="No claims yet." />
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Top restaurants by rating</h3>
          <DataTable
            headers={["Restaurant", "Average", "Reviews"]}
            empty="No published reviews yet."
            rows={byRating.map((r) => [
              <Link key="n" href={`/reviews?restaurant=${r.id}`}>
                {name(r.id)}
              </Link>,
              `★ ${r.avg.toFixed(1)}`,
              r.n,
            ])}
          />
        </div>
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Conversion by restaurant</h3>
          <DataTable
            headers={["Restaurant", "Claims", "Verified", "Conversion"]}
            empty="No claims yet."
            rows={topN(claimsBy, 10).map(([id, n]) => [name(id), n, verifiedBy.get(id) ?? 0, pct(verifiedBy.get(id) ?? 0, n)])}
          />
        </div>
      </div>

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Offer conversion</h3>
        <p className="muted" style={{ marginTop: -8 }}>Share of claimed codes that were verified at the restaurant.</p>
        <DataTable
          headers={["Offer", "Restaurant", "Discount", "Claims", "Verified", "Conversion"]}
          empty="No offer has been claimed yet."
          rows={offerRows.map((o) => [
            <Link key="t" href={`/offers/${o.id}`}>
              {o.title}
            </Link>,
            name(o.restaurant_id),
            `${o.discount_percent}%`,
            o.claims,
            o.verified,
            pct(o.verified, o.claims),
          ])}
        />
      </div>
    </>
  );
}
