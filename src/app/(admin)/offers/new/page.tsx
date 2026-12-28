import { OfferForm } from "@/components/OfferForm";
import { SectionHead, param, type SearchParams } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { todayPKT } from "@/lib/format";
import { restaurantOptions } from "@/lib/queries";

export default async function NewOfferPage({ searchParams }: { searchParams: SearchParams }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const restaurants = await restaurantOptions(supabase);
  return (
    <>
      <SectionHead kicker="BUILD A CLEAR, REDEEMABLE DEAL" title="Create a new offer" />
      <OfferForm restaurants={restaurants} defaultRestaurant={param(sp, "restaurant")} today={todayPKT()} />
    </>
  );
}
