import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteRestaurantButton, RestaurantStatusButton } from "@/components/RestaurantButtons";
import { RestaurantForm } from "@/components/RestaurantForm";
import { Pill, SectionHead } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { esrAppUrl, pktDate } from "@/lib/format";
import type { Restaurant } from "@/lib/types";

export default async function EditRestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: r }, { count: offers }, { count: staff }] = await Promise.all([
    supabase.from("restaurants").select("*").eq("id", id).maybeSingle<Restaurant>(),
    supabase.from("offers").select("id", { count: "exact", head: true }).eq("restaurant_id", id),
    supabase.from("restaurant_staff").select("id", { count: "exact", head: true }).eq("restaurant_id", id),
  ]);
  if (!r) notFound();

  return (
    <>
      <SectionHead
        kicker="RESTAURANT DETAILS"
        title={r.name}
        action={
          <div className="actions">
            <RestaurantStatusButton id={r.id} active={r.status === "active"} className={r.status === "active" ? "outline" : "primary"} />
            <a className="outline" href={`${esrAppUrl()}/restaurants/${r.id}`} target="_blank" rel="noreferrer">
              View ↗
            </a>
          </div>
        }
      />
      <p className="actions" style={{ marginTop: -10 }}>
        <Pill tone={r.status}>{r.status === "active" ? "Active" : "Inactive"}</Pill>
        <Pill tone={r.verified ? "verified" : "unconfirmed"}>{r.verified ? "Address verified" : "Address unconfirmed"}</Pill>
        <span className="muted">
          Added {pktDate(r.created_at)} · <Link href={`/offers?restaurant=${r.id}`}>{offers ?? 0} offers</Link> ·{" "}
          <Link href={`/restaurant-users?restaurant=${r.id}`}>{staff ?? 0} restaurant logins</Link>
        </span>
      </p>
      {r.status === "inactive" && (
        <div className="notice">This restaurant is hidden from diners. Complete the address, phone and photos, then set it Active.</div>
      )}
      <RestaurantForm key={r.updated_at} r={r} isNew={false} />
      {r.source_urls.length > 0 && (
        <div className="panel sources">
          <h3 style={{ marginTop: 0 }}>Where this listing came from</h3>
          {r.source_urls.map((u) => (
            <a key={u} href={u} target="_blank" rel="noreferrer">
              {u}
            </a>
          ))}
        </div>
      )}
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Remove restaurant</h3>
        <p>Prefer <em>Deactivate</em>: it hides the restaurant from diners and keeps its history. Deleting is permanent.</p>
        <DeleteRestaurantButton id={r.id} name={r.name} />
      </div>
    </>
  );
}
