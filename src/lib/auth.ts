import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

export const NO_ADMIN_ACCESS = "This account doesn’t have admin access.";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id,email,full_name,phone,avatar_url,role,status,created_at")
    .eq("id", user.id)
    .maybeSingle<Profile>();
  return { supabase, user, profile };
});

export const isActiveAdmin = (p: Pick<Profile, "role" | "status"> | null | undefined) =>
  p?.role === "admin" && p.status === "active";

/** For every admin page: a signed-in, active admin, or a redirect to /login. */
export async function requireAdmin() {
  const session = await getSession();
  if (!session.user) redirect("/login");
  if (!isActiveAdmin(session.profile)) redirect("/login?error=no-access");
  return { ...session, user: session.user, profile: session.profile! };
}

/** For server actions: the admin context, or null (the action returns an error instead of redirecting). */
export async function adminContext() {
  const session = await getSession();
  if (!session.user || !isActiveAdmin(session.profile)) return null;
  return { ...session, user: session.user, profile: session.profile! };
}
