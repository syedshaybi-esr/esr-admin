"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminContext } from "@/lib/auth";
import { CATEGORIES, CITIES, plainError } from "@/lib/format";
import { BUCKET, ownPath } from "@/lib/storage";
import type { ActionResult } from "@/lib/types";

const NO_ACCESS: ActionResult = { ok: false, error: "Your admin session has ended. Sign in again." };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

export async function saveRestaurant(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;

  const id = str(form, "id");
  const isNew = str(form, "is_new") === "1";
  if (!UUID.test(id)) return { ok: false, error: "This restaurant form is invalid. Reload the page and try again." };

  const city = str(form, "city");
  if (!CITIES.includes(city)) return { ok: false, error: "Choose a city." };
  const categories = form.getAll("categories").map(String).filter((c) => CATEGORIES.includes(c));
  if (!categories.length) return { ok: false, error: "Choose at least one category." };

  let images: string[];
  try {
    images = JSON.parse(str(form, "images") || "[]");
  } catch {
    return { ok: false, error: "The image list is invalid. Reload the page and try again." };
  }
  if (!Array.isArray(images) || images.some((x) => typeof x !== "string" || !/^https:\/\//.test(x))) {
    return { ok: false, error: "Image URLs must begin with https://" };
  }
  if (images.length > 10) return { ok: false, error: "Keep it to 10 images or fewer." };

  const latRaw = str(form, "lat");
  const lngRaw = str(form, "lng");
  if ((latRaw === "") !== (lngRaw === "")) return { ok: false, error: "Enter both latitude and longitude, or neither." };
  const lat = latRaw === "" ? null : Number(latRaw);
  const lng = lngRaw === "" ? null : Number(lngRaw);
  if (lat !== null && !(Math.abs(lat) <= 90)) return { ok: false, error: "Latitude must be between -90 and 90." };
  if (lng !== null && !(Math.abs(lng) <= 180)) return { ok: false, error: "Longitude must be between -180 and 180." };

  const priceRaw = str(form, "price_per_person");
  const price = priceRaw === "" ? null : Math.round(Number(priceRaw));
  if (price !== null && !(price >= 0)) return { ok: false, error: "Average spend must be a positive amount." };

  const website = str(form, "website") || null;
  if (website && !/^https?:\/\//.test(website)) return { ok: false, error: "Website must begin with https://" };
  const email = str(form, "email").toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid contact email." };

  const address = str(form, "address");
  const record = {
    name: str(form, "name"),
    city,
    area: str(form, "area"),
    address,
    lat,
    lng,
    phone: str(form, "phone").replace(/^\+92$/, ""),
    email,
    website,
    price_per_person: price,
    hours: str(form, "hours") || null,
    amenities: str(form, "amenities"),
    description: str(form, "description"),
    status: str(form, "status") === "active" ? "active" : "inactive",
    // A confirmed street address is what makes a listing "verified".
    verified: address.length > 0,
    categories,
    images,
  };
  if (!record.name) return { ok: false, error: "Enter the restaurant name." };
  if (!record.area) return { ok: false, error: "Enter the area or neighbourhood." };

  let removed: string[] = [];
  if (isNew) {
    const { error } = await ctx.supabase.from("restaurants").insert({ id, ...record });
    if (error) return { ok: false, error: plainError(error.message) };
  } else {
    const { data: before } = await ctx.supabase.from("restaurants").select("images").eq("id", id).maybeSingle();
    if (!before) return { ok: false, error: "This restaurant no longer exists." };
    const { error } = await ctx.supabase.from("restaurants").update(record).eq("id", id);
    if (error) return { ok: false, error: plainError(error.message) };
    removed = (before.images as string[]).filter((u) => !images.includes(u));
  }

  // Tidy up photos the admin removed (only files in this restaurant's own folder; never shared stock photos).
  const paths = removed.map((u) => ownPath(u, id)).filter((p): p is string => !!p);
  if (paths.length) await ctx.supabase.storage.from(BUCKET).remove(paths);

  revalidatePath("/", "layout");
  redirect(`/restaurants/${id}?${isNew ? "created" : "saved"}=1`);
}

export async function setRestaurantStatus(id: string, status: "active" | "inactive"): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  const { error } = await ctx.supabase.from("restaurants").update({ status }).eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };
  revalidatePath("/", "layout");
  return { ok: true, message: status === "active" ? "Restaurant is now active and visible to diners." : "Restaurant deactivated and hidden from diners." };
}

/** Hard delete. Cascades to offers, menu, staff logins, reviews and vouchers. The admin must type the name. */
export async function deleteRestaurant(id: string, typedName: string): Promise<ActionResult> {
  const ctx = await adminContext();
  if (!ctx) return NO_ACCESS;
  const { data: r } = await ctx.supabase.from("restaurants").select("name").eq("id", id).maybeSingle();
  if (!r) return { ok: false, error: "This restaurant no longer exists." };
  if (typedName.trim().toLowerCase() !== String(r.name).trim().toLowerCase()) {
    return { ok: false, error: "The name you typed doesn’t match." };
  }

  const { error } = await ctx.supabase.from("restaurants").delete().eq("id", id);
  if (error) return { ok: false, error: plainError(error.message) };

  // Best effort: remove the restaurant's own photos (top folder and menu/ folder).
  const storage = ctx.supabase.storage.from(BUCKET);
  for (const folder of [id, `${id}/menu`]) {
    const { data: files } = await storage.list(folder, { limit: 1000 });
    const paths = (files ?? []).filter((f) => f.id).map((f) => `${folder}/${f.name}`);
    if (paths.length) await storage.remove(paths);
  }

  revalidatePath("/", "layout");
  redirect("/restaurants?deleted=1");
}
