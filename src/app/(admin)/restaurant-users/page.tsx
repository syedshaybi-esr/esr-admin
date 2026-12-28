import Link from "next/link";
import { SignInLinkButton, StaffDeleteButton, StaffEditor, StaffStatusButton } from "@/components/StaffManager";
import { DataTable, Pill, SectionHead, param, type SearchParams } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { esrAppUrl } from "@/lib/format";
import { cleanSearch } from "@/lib/search";
import type { Staff } from "@/lib/types";

type Row = Staff & { restaurants: { name: string; status: string } | null };

export default async function RestaurantUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q");
  const restaurant = param(sp, "restaurant");
  const status = param(sp, "status");

  let query = supabase.from("restaurant_staff").select("*, restaurants(name,status)").order("created_at", { ascending: false }).limit(500);
  const term = cleanSearch(q);
  if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
  if (restaurant) query = query.eq("restaurant_id", restaurant);
  if (status === "active" || status === "suspended") query = query.eq("status", status);

  const [{ data, error }, { data: rs }] = await Promise.all([
    query,
    supabase.from("restaurants").select("id,name,city,area,status").order("name").limit(2000),
  ]);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  const options = (rs ?? []).map((r) => ({
    value: r.id as string,
    label: r.name as string,
    hint: [r.area, r.city].filter(Boolean).join(", ") + (r.status === "inactive" ? " · inactive" : ""),
  }));
  const app = esrAppUrl();
  const filteredName = restaurant ? options.find((o) => o.value === restaurant)?.label : null;

  return (
    <>
      <SectionHead
        kicker="GIVE RESTAURANTS THEIR OWN SPACE"
        title="Restaurant users"
        action={<StaffEditor restaurants={options} esrAppUrl={app} label="＋ Create restaurant user" className="primary" />}
      />
      <form className="filters" role="search">
        <input type="search" name="q" defaultValue={q} placeholder="Search by name or email" aria-label="Search restaurant users" />
        <select name="status" defaultValue={status ?? ""} aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        {restaurant && <input type="hidden" name="restaurant" value={restaurant} />}
        <button className="outline">Filter</button>
        {(q || status || restaurant) && (
          <Link href="/restaurant-users" className="muted">
            Clear{filteredName ? ` (${filteredName})` : ""}
          </Link>
        )}
      </form>
      <DataTable
        headers={["Name", "Email", "Restaurant", "Status", "Signed in yet?", "Actions"]}
        rows={rows.map((s) => [
          <span key="n">
            {s.full_name}
            {s.phone && <span className="muted" style={{ display: "block" }}>{s.phone}</span>}
          </span>,
          s.email,
          s.restaurants ? (
            <Link key="r" href={`/restaurants/${s.restaurant_id}`}>
              {s.restaurants.name}
              {s.restaurants.status === "inactive" && <span className="muted"> · inactive</span>}
            </Link>
          ) : (
            "—"
          ),
          <Pill key="s" tone={s.status}>
            {s.status === "active" ? "Active" : "Suspended"}
          </Pill>,
          s.user_id ? "Yes" : "Not yet",
          <div className="actions" key="a">
            <StaffEditor staff={s} restaurants={options} esrAppUrl={app} label="Edit" />
            <StaffStatusButton id={s.id} active={s.status === "active"} />
            {s.status === "active" && <SignInLinkButton id={s.id} />}
            <StaffDeleteButton id={s.id} email={s.email} />
          </div>,
        ])}
      />
      <p className="muted">
        Restaurant teams sign in at{" "}
        <a href={`${app}/business`} target="_blank" rel="noreferrer">
          {app}/business
        </a>
        . Suspending a login revokes portal access on their next request.
      </p>
    </>
  );
}
