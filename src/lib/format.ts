import type { Offer, Voucher, VoucherStatus } from "./types";

export const CITIES = ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta"];
export const CATEGORIES = ["Pakistani", "BBQ", "Burgers", "Pizza", "Continental", "Chinese", "Seafood", "Buffet", "Cafés"];

export const TZ = "Asia/Karachi";

export const money = (n: number | null | undefined) => "PKR " + Number(n ?? 0).toLocaleString("en-PK");

/** "Area, City" without dangling commas when the area is unknown. */
export const placeLabel = (r: { area: string; city: string }) => [r.area, r.city].filter(Boolean).join(", ");

/** Today's date in Pakistan as YYYY-MM-DD. */
export function todayPKT(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}

export type OfferState = "live" | "paused" | "outside";

export const OFFER_LABEL: Record<OfferState, string> = { live: "Live", paused: "Paused", outside: "Outside validity" };

/** Live = active, within its PKT validity dates, and (when known) its restaurant is active. */
export function offerState(
  o: Pick<Offer, "status" | "start_date" | "end_date">,
  today = todayPKT(),
  restaurantActive = true,
): OfferState {
  if (o.status !== "active") return "paused";
  return o.start_date <= today && (o.end_date === null || o.end_date >= today) && restaurantActive ? "live" : "outside";
}

/** An awaiting voucher past its expiry is shown as expired (nothing flips it in the database). */
export function voucherStatus(v: Pick<Voucher, "status" | "expires_at">, now = Date.now()): VoucherStatus {
  return v.status === "awaiting" && Date.parse(v.expires_at) <= now ? "expired" : v.status;
}

export const VOUCHER_LABEL: Record<VoucherStatus, string> = {
  awaiting: "Awaiting",
  verified: "Verified",
  expired: "Expired",
};

export function pktDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Date(iso).toLocaleDateString("en-PK", { timeZone: TZ, ...opts });
}

export function pktDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-PK", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Start of a PKT calendar day (YYYY-MM-DD) as an ISO timestamp. Pakistan has no DST: UTC+5. */
export const pktDayStartISO = (day: string) => new Date(`${day}T00:00:00+05:00`).toISOString();

/** Monday (PKT) of the week containing the given instant, as YYYY-MM-DD. */
export function pktWeekStart(iso: string) {
  const day = todayPKT(new Date(iso));
  const d = new Date(`${day}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

export function firstName(name: string | null | undefined) {
  return (name || "").trim().split(/\s+/)[0] || "there";
}

const trimSlash = (s: string) => s.replace(/\/$/, "");
export const siteUrl = () => trimSlash(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001");
export const esrAppUrl = () => trimSlash(process.env.NEXT_PUBLIC_ESR_APP_URL || "http://localhost:3000");

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined, fallback = "/overview") {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

/** Turns raw Postgres / Supabase error text into something an admin can act on. */
export function plainError(message: string | undefined | null) {
  const m = message || "";
  if (/permission denied|row-level security/i.test(m)) return "You don’t have permission to do that. Check that you’re still signed in as an admin.";
  if (/duplicate key/i.test(m)) return "That record already exists.";
  if (/violates check constraint/i.test(m)) return "One of the values is out of range. Check the form and try again.";
  if (/violates foreign key/i.test(m)) return "The linked record no longer exists. Refresh and try again.";
  if (/JWT|session/i.test(m)) return "Your session has expired. Sign in again.";
  return m || "Something went wrong. Please try again.";
}

/** Offers imported from the partner list have no maximum saving; they store this sentinel instead. */
export const NO_CAP = 1_000_000;

/** "Minimum bill PKR 500 · Maximum saving PKR 2,500", leaving out the parts that don't apply. */
export function offerLimits(o: { min_bill: number; max_discount: number }, cap = "Maximum saving") {
  const parts = [];
  if (o.min_bill > 0) parts.push(`Minimum bill ${money(o.min_bill)}`);
  if (o.max_discount < NO_CAP) parts.push(`${cap} ${money(o.max_discount)}`);
  return parts.join(" · ");
}
