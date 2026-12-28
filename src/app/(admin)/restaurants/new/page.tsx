import { RestaurantForm } from "@/components/RestaurantForm";
import { SectionHead } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import type { Restaurant } from "@/lib/types";

export default async function NewRestaurantPage() {
  await requireAdmin();
  // The id is generated up front so photos can be uploaded into restaurant-images/<id>/ before the row exists.
  const blank: Restaurant = {
    id: crypto.randomUUID(),
    name: "",
    city: "Karachi",
    area: "",
    address: "",
    lat: null,
    lng: null,
    phone: "",
    email: null,
    description: "",
    price_per_person: null,
    hours: null,
    website: null,
    source_urls: [],
    verified: false,
    amenities: "",
    categories: [],
    images: [],
    status: "inactive",
    created_at: "",
    updated_at: "",
  };
  return (
    <>
      <SectionHead kicker="RESTAURANT DETAILS" title="Add a restaurant" />
      <div className="notice">New restaurants start as Inactive. Diners see them only after you set them Active.</div>
      <RestaurantForm r={blank} isNew />
    </>
  );
}
