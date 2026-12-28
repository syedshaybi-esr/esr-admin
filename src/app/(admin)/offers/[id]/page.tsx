import { notFound } from "next/navigation";
import { OfferForm } from "@/components/OfferForm";
import { SectionHead } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { todayPKT } from "@/lib/format";
import { restaurantOptions } from "@/lib/queries";
import type { Offer } from "@/lib/types";

export default async function EditOfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ data: offer }, restaurants] = await Promise.all([
    supabase.from("offers").select("*").eq("id", id).maybeSingle<Offer>(),
    restaurantOptions(supabase),
  ]);
  if (!offer) notFound();
  return (
    <>
      <SectionHead kicker="BUILD A CLEAR, REDEEMABLE DEAL" title="Edit offer" />
      <OfferForm offer={offer} restaurants={restaurants} today={todayPKT()} />
    </>
  );
}
