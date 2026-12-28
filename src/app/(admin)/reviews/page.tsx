import Link from "next/link";
import { ReplyButton, ReviewVisibilityButton } from "@/components/ModerationButtons";
import { Pagination, Pill, SectionHead, pageParam, param, type SearchParams } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { pktDate } from "@/lib/format";
import { restaurantOptions } from "@/lib/queries";
import type { Review } from "@/lib/types";

const PAGE_SIZE = 20;
type Row = Review & { restaurants: { name: string } | null };

export default async function ReviewsPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const restaurant = param(sp, "restaurant");
  const rating = Number(param(sp, "rating")) || undefined;
  const status = param(sp, "status");
  const page = pageParam(sp);

  let query = supabase
    .from("reviews")
    .select("*, restaurants(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (restaurant) query = query.eq("restaurant_id", restaurant);
  if (rating && rating >= 1 && rating <= 5) query = query.gte("rating", rating).lt("rating", rating + 1);
  if (status === "published" || status === "hidden") query = query.eq("status", status);

  const [{ data, count, error }, options] = await Promise.all([query, restaurantOptions(supabase)]);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  const filtered = !!(restaurant || rating || status);

  return (
    <>
      <SectionHead kicker="LISTEN TO YOUR DINERS" title="Reviews & responses" />
      <form className="filters">
        <select name="restaurant" defaultValue={restaurant ?? ""} aria-label="Restaurant" style={{ maxWidth: 300 }}>
          <option value="">All restaurants</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select name="rating" defaultValue={rating ? String(rating) : ""} aria-label="Rating">
          <option value="">Any rating</option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} star{n > 1 ? "s" : ""}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ""} aria-label="Status">
          <option value="">Published and hidden</option>
          <option value="published">Published</option>
          <option value="hidden">Hidden</option>
        </select>
        <button className="outline">Filter</button>
        {filtered && (
          <Link href="/reviews" className="muted">
            Clear
          </Link>
        )}
      </form>
      {rows.length === 0 ? (
        <div className="empty">{filtered ? "No reviews match these filters." : "Reviews appear here after diners complete the discount flow."}</div>
      ) : (
        rows.map((r) => (
          <article key={r.id} className={`admin-review${r.status === "hidden" ? " is-hidden" : ""}`}>
            <header>
              <div>
                <h3>
                  {r.author_name} · <Link href={`/restaurants/${r.restaurant_id}`}>{r.restaurants?.name ?? "Unknown restaurant"}</Link>
                </h3>
                <time className="muted">{pktDate(r.created_at)}</time>
              </div>
              <div className="actions">
                <span className="review-score">★ {Number(r.rating).toFixed(1)}</span>
                <Pill tone={r.status}>{r.status === "hidden" ? "Hidden" : "Published"}</Pill>
              </div>
            </header>
            <p className="review-text">{r.body}</p>
            {r.reply && (
              <div className="review-reply">
                <strong>Response{r.replied_at ? ` · ${pktDate(r.replied_at)}` : ""}</strong>
                <p>{r.reply}</p>
              </div>
            )}
            <div className="actions" style={{ marginTop: 14 }}>
              <ReplyButton id={r.id} name={r.author_name} reply={r.reply} />
              <ReviewVisibilityButton id={r.id} hidden={r.status === "hidden"} />
            </div>
          </article>
        ))
      )}
      <Pagination base="/reviews" params={{ restaurant, rating: rating ? String(rating) : undefined, status }} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </>
  );
}
