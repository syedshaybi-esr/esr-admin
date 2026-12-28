import { NextResponse, type NextRequest } from "next/server";
import { getSession, isActiveAdmin } from "@/lib/auth";
import { pktDateTime, todayPKT, voucherStatus } from "@/lib/format";
import type { Voucher } from "@/lib/types";
import { voucherQuery } from "@/lib/vouchers";

type Row = Voucher & { restaurants: { name: string } | null };

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote everything; neutralise spreadsheet formulas.
  return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const { supabase, user, profile } = await getSession();
  if (!user || !isActiveAdmin(profile)) return new NextResponse("Not allowed", { status: 403 });

  const sp = request.nextUrl.searchParams;
  const filters = {
    restaurant: sp.get("restaurant") || undefined,
    status: sp.get("status") || undefined,
    from: sp.get("from") || undefined,
    to: sp.get("to") || undefined,
  };
  const { data, error } = await voucherQuery(supabase, filters, "*, restaurants(name)").limit(10000);
  if (error) return new NextResponse(error.message, { status: 500 });

  const now = Date.now();
  const header = ["Code", "Diner", "Restaurant", "Status", "Discount %", "Max discount (PKR)", "Min bill (PKR)", "Bill (PKR)", "Saving (PKR)", "Issued (PKT)", "Verified (PKT)"];
  const lines = ((data ?? []) as unknown as Row[]).map((v) =>
    [
      v.code,
      v.diner_name,
      v.restaurants?.name,
      voucherStatus(v, now),
      v.discount_percent,
      v.max_discount,
      v.min_bill,
      v.bill_amount,
      v.saving,
      pktDateTime(v.issued_at),
      v.verified_at ? pktDateTime(v.verified_at) : "",
    ]
      .map(cell)
      .join(","),
  );
  const csv = "\uFEFF" + [header.map(cell).join(","), ...lines].join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="esr-discounts-${todayPKT()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
