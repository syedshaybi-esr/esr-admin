"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { googleSignInEnabled } from "@/lib/providers";
import { safeNext, siteUrl } from "@/lib/format";
import type { ActionResult } from "@/lib/types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const callback = (next: string) => `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;

/** Admin sign-in by email magic link. Non-admins can request a link but are turned away at the callback. */
export async function sendAdminMagicLink(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") || "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, error: "Enter a valid email address." };
  const next = safeNext(String(form.get("next") || ""));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    // Don't create accounts from the admin app: admins are existing ESR accounts promoted to admin.
    options: { shouldCreateUser: false, emailRedirectTo: callback(next) },
  });
  if (error) {
    if (/signups not allowed|not found/i.test(error.message)) {
      return { ok: false, error: "No ESR account uses this email. Sign up in the ESR app first, then ask an admin for access." };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true, message: email };
}

export async function signInWithGoogle(form: FormData) {
  const next = safeNext(String(form.get("next") || ""));
  if (!(await googleSignInEnabled())) {
    redirect(`/login?error=${encodeURIComponent("Google sign-in isn’t available yet. Use an email link instead.")}`);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback(next) },
  });
  if (error || !data.url) redirect(`/login?error=${encodeURIComponent(error?.message || "Google sign-in failed.")}`);
  redirect(data.url);
}
