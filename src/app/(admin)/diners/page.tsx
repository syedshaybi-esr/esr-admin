import Link from "next/link";
import { ProfileButtons } from "@/components/ModerationButtons";
import { DataTable, Pagination, Pill, SectionHead, pageParam, param, type SearchParams } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { pktDate } from "@/lib/format";
import { cleanSearch } from "@/lib/search";
import type { Profile } from "@/lib/types";

const PAGE_SIZE = 50;

const tally = (rows: { user_id: string | null }[] | null) => {
  const m = new Map<string, number>();
  (rows ?? []).forEach((r) => r.user_id && m.set(r.user_id, (m.get(r.user_id) ?? 0) + 1));
  return m;
};

export default async function DinersPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase, user } = await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q");
  const role = param(sp, "role");
  const status = param(sp, "status");
  const page = pageParam(sp);

  let query = supabase
    .from("profiles")
    .select("id,email,full_name,phone,role,status,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const term = cleanSearch(q);
  if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
  if (role === "admin" || role === "diner") query = query.eq("role", role);
  if (status === "active" || status === "suspended") query = query.eq("status", status);

  const { data, count, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Profile[];
  const ids = rows.map((r) => r.id);

  const [{ data: vouchers }, { data: reviews }] = ids.length
    ? await Promise.all([
        supabase.from("vouchers").select("user_id").in("user_id", ids).limit(10000),
        supabase.from("reviews").select("user_id").in("user_id", ids).limit(10000),
      ])
    : [{ data: [] }, { data: [] }];
  const claims = tally(vouchers);
  const reviewCount = tally(reviews);
  const filtered = !!(q || role || status);

  return (
    <>
      <SectionHead kicker="THE PEOPLE AT THE TABLE" title="Diners & accounts" />
      <form className="filters" role="search">
        <input type="search" name="q" defaultValue={q} placeholder="Search by name or email" aria-label="Search accounts" />
        <select name="role" defaultValue={role ?? ""} aria-label="Role">
          <option value="">Any role</option>
          <option value="diner">Diner</option>
          <option value="admin">Admin</option>
        </select>
        <select name="status" defaultValue={status ?? ""} aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <button className="outline">Filter</button>
        {filtered && (
          <Link href="/diners" className="muted">
            Clear
          </Link>
        )}
      </form>
      <DataTable
        headers={["Name", "Email", "Role", "Status", "Joined", "Claims", "Reviews", "Actions"]}
        empty={filtered ? "No accounts match these filters." : "No records yet."}
        rows={rows.map((p) => {
          const isSelf = p.id === user.id;
          const name = p.full_name || p.email;
          return [
            <span key="n">
              {p.full_name || "—"}
              {isSelf && <span className="muted"> (you)</span>}
            </span>,
            p.email,
            <Pill key="r" tone={p.role === "admin" ? "admin" : undefined}>
              {p.role === "admin" ? "Admin" : "Diner"}
            </Pill>,
            <Pill key="s" tone={p.status}>
              {p.status === "active" ? "Active" : "Suspended"}
            </Pill>,
            pktDate(p.created_at),
            claims.get(p.id) ?? 0,
            reviewCount.get(p.id) ?? 0,
            <ProfileButtons key="a" id={p.id} name={name} role={p.role} status={p.status} isSelf={isSelf} />,
          ];
        })}
      />
      <Pagination base="/diners" params={{ q, role, status }} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </>
  );
}
