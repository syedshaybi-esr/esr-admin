"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveOffer } from "@/app/actions/offers";
import type { Offer } from "@/lib/types";
import { Combobox, type ComboOption } from "./Combobox";

export type RestaurantOption = ComboOption & { active: boolean };

export function OfferForm({ offer, restaurants, defaultRestaurant, today }: { offer?: Offer; restaurants: RestaurantOption[]; defaultRestaurant?: string; today: string }) {
  const [state, action, pending] = useActionState(saveOffer, null);
  const [rid, setRid] = useState(offer?.restaurant_id ?? defaultRestaurant ?? "");
  const [start, setStart] = useState(offer?.start_date ?? today);
  const [end, setEnd] = useState(offer?.end_date ?? "");
  const selected = restaurants.find((r) => r.value === rid);
  const o = offer;

  return (
    <div className="panel">
      <form action={action}>
        <input type="hidden" name="id" value={o?.id ?? ""} />
        <div className="formgrid">
          <div className="field" style={{ gridColumn: "1/-1" }}>
            Restaurant *
            <Combobox name="restaurant_id" options={restaurants} defaultValue={rid} required onChange={setRid} placeholder="Search restaurants…" />
          </div>
          {selected && !selected.active && (
            <div className="notice" style={{ gridColumn: "1/-1", margin: 0 }}>
              <strong>{selected.label}</strong> is inactive. Diners won’t see this offer until the restaurant is active.{" "}
              <Link href={`/restaurants/${selected.value}`} style={{ textDecoration: "underline" }}>
                Open restaurant
              </Link>
            </div>
          )}
          <label className="field">
            Offer title *
            <input name="title" required maxLength={120} defaultValue={o?.title} placeholder="e.g. 20% off dine-in" />
          </label>
          <label className="field">
            Discount (%) *
            <input name="discount_percent" type="number" required min={1} max={90} step={1} defaultValue={o?.discount_percent ?? 20} />
          </label>
          <label className="field">
            Minimum bill (PKR)
            <input name="min_bill" type="number" required min={0} step={1} defaultValue={o?.min_bill ?? 0} />
          </label>
          <label className="field">
            Maximum discount (PKR) *
            <input name="max_discount" type="number" required min={1} step={1} defaultValue={o?.max_discount ?? 2500} />
          </label>
          <label className="field">
            Valid from (PKT) *
            <input name="start_date" type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="field">
            Valid until (PKT, leave empty for no end date)
            <input name="end_date" type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <label className="field">
            Available days and times
            <input name="available_days" defaultValue={o?.available_days ?? "Every day"} />
          </label>
          <label className="field">
            Status
            <select name="status" defaultValue={o?.status ?? "active"}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
          </label>
          <label className="field" style={{ gridColumn: "1/-1" }}>
            Terms and exclusions
            <textarea name="terms" defaultValue={o?.terms ?? "Dine-in only. Cannot be combined with other promotions."} />
          </label>
        </div>
        <div className="notice">Diners submit a review before receiving a code. Restaurant staff verify the code and enter the bill to calculate savings.</div>
        {end && end < start && <p className="error-text">End date can’t be before the start date.</p>}
        {state && !state.ok && <p className="error-text" role="alert">{state.error}</p>}
        <div className="form-actions">
          <button className="primary" disabled={pending || (!!end && end < start)}>
            {pending ? "Saving…" : o ? "Save changes" : "Publish offer"}
          </button>
          <Link className="outline" href="/offers">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
