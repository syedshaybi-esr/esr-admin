"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveRestaurant } from "@/app/actions/restaurants";
import { CATEGORIES, CITIES } from "@/lib/format";
import type { Restaurant } from "@/lib/types";
import { ImageManager } from "./ImageManager";

export function RestaurantForm({ r, isNew }: { r: Restaurant; isNew: boolean }) {
  const [state, action, pending] = useActionState(saveRestaurant, null);
  return (
    <div className="panel">
      <form action={action}>
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="is_new" value={isNew ? "1" : "0"} />
        <div className="formgrid">
          <label className="field">
            Restaurant name *
            <input name="name" required maxLength={120} defaultValue={r.name} />
          </label>
          <label className="field">
            City *
            <select name="city" required defaultValue={r.city || "Karachi"}>
              {CITIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Area / neighbourhood *
            <input name="area" required defaultValue={r.area} placeholder="e.g. Gulberg III" />
          </label>
          <label className="field">
            Status
            <select name="status" defaultValue={r.status}>
              <option value="active">Active (visible to diners)</option>
              <option value="inactive">Inactive (hidden)</option>
            </select>
          </label>
          <fieldset className="field wide" style={{ border: 0, padding: 0, margin: 0, gridColumn: "1/-1" }}>
            <legend>Categories * (at least one)</legend>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
              {CATEGORIES.map((c) => (
                <label key={c} className="chip" style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                  <input style={{ width: "auto", margin: 0 }} type="checkbox" name="categories" value={c} defaultChecked={r.categories.includes(c)} />
                  {c}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field" style={{ gridColumn: "1/-1" }}>
            Full street address
            <input name="address" defaultValue={r.address} placeholder="Shop no., street, block — saving an address marks the listing as verified" />
          </label>
          <label className="field">
            Latitude
            <input name="lat" type="number" step="any" min={-90} max={90} defaultValue={r.lat ?? ""} />
          </label>
          <label className="field">
            Longitude
            <input name="lng" type="number" step="any" min={-180} max={180} defaultValue={r.lng ?? ""} />
          </label>
          <label className="field">
            Restaurant phone
            <input name="phone" type="tel" defaultValue={r.phone || "+92 "} />
          </label>
          <label className="field">
            Contact email
            <input name="email" type="email" defaultValue={r.email ?? ""} />
          </label>
          <label className="field">
            Website
            <input name="website" type="url" placeholder="https://" defaultValue={r.website ?? ""} />
          </label>
          <label className="field">
            Average spend per person (PKR)
            <input name="price_per_person" type="number" min={0} step={50} defaultValue={r.price_per_person ?? ""} />
          </label>
          <label className="field">
            Opening hours (PKT)
            <input name="hours" placeholder="e.g. 12:00–00:00" defaultValue={r.hours ?? ""} />
          </label>
          <label className="field">
            Amenities
            <input name="amenities" placeholder="Halal, Family seating, Parking" defaultValue={r.amenities} />
          </label>
          <label className="field" style={{ gridColumn: "1/-1" }}>
            Description
            <textarea name="description" defaultValue={r.description} />
          </label>
          <div style={{ gridColumn: "1/-1" }}>
            <ImageManager restaurantId={r.id} initial={r.images} />
          </div>
        </div>
        {state && !state.ok && <p className="error-text" role="alert">{state.error}</p>}
        <div className="form-actions">
          <button className="primary" disabled={pending}>
            {pending ? "Saving…" : isNew ? "Create restaurant" : "Save restaurant"}
          </button>
          <Link className="outline" href="/restaurants">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
