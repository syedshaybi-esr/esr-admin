import Link from "next/link";
import { DataTable, Pagination, Pill, SectionHead, hrefWith, pageParam, param, type SearchParams } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { VOUCHER_LABEL, money, pktDateTime, voucherStatus } from "@/lib/format";
import { restaurantOptions } from "@/lib/queries";
import type { Voucher } from "@/lib/types";
import { voucherQuery } from "@/lib/vouchers";

const PAGE_SIZE = 50;
type Row = Voucher & { restaurants: { name: string } | null };

export default async function DiscountsPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const filters = { restaurant: param(sp, "restaurant"), status: param(sp, "status"), from: param(sp, "from"), to: param(sp, "to") };
  const page = pageParam(sp);

  const [{ data, count, error }, options] = await Promise.all([
    voucherQuery(supabase, filters, "*, restaurants(name)", true).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    restaurantOptions(supabase),
  ]);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <SectionHead
        kicker="EVERY CLAIM, IN ONE PLACE"
        title="Discount activity"
        action={
          <a className="outline" href={hrefWith("/discounts/export", filters, {})}>
            Export CSV
          </a>
        }
      />
      <form className="filters">
        <label>
          Restaurant
          <select name="restaurant" defaultValue={filters.restaurant ?? ""} style={{ maxWidth: 280 }}>
            <option value="">All restaurants</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={filters.status ?? ""}>
            <option value="">Any status</option>
            <option value="awaiting">Awaiting</option>
            <option value="verified">Verified</option>
            <option value="expired">Expired</option>
          </select>
        </label>
        <label>
          Issued from (PKT)
          <input type="date" name="from" defaultValue={filters.from} />
        </label>
        <label>
          to
          <input type="date" name="to" defaultValue={filters.to} />
        </label>
        <button className="outline">Filter</button>
        {filtered && (
          <Link href="/discounts" className="muted" style={{ alignSelf: "center" }}>
            Clear
          </Link>
        )}
      </form>
      <DataTable
        headers={["Diner / Code", "Restaurant", "Status", "Bill", "Saving", "Issued (PKT)"]}
        empty={filtered ? "No claims match these filters." : "No records yet."}
        rows={rows.map((v) => {
          const s = voucherStatus(v);
          return [
            <span key="d">
              {v.diner_name}
              <br />
              <code>{v.code}</code>
            </span>,
            v.restaurants?.name ?? "—",
            <Pill key="s" tone={s}>
              {VOUCHER_LABEL[s]}
            </Pill>,
            v.bill_amount != null ? money(v.bill_amount) : "—",
            v.saving != null ? money(v.saving) : "—",
            pktDateTime(v.issued_at),
          ];
        })}
      />
      <Pagination base="/discounts" params={filters} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </>
  );
}
