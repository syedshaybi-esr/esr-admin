import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/format";

/**
 * Handles magic links and Google OAuth for the admin app.
 *  - PKCE flow (default): ?code=...
 *  - Token-hash links (dev login, custom email templates): ?token_hash=...&type=magiclink
 * Only active admins get through; anyone else is signed out again.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const fail = (error: string) => NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error)}`);

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const supabase = await createClient();

  let error: string | null = searchParams.get("error_description");
  if (!error && code) {
    error = (await supabase.auth.exchangeCodeForSession(code)).error?.message ?? null;
  } else if (!error && tokenHash && type) {
    error = (await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error?.message ?? null;
  } else if (!error) {
    error = "This sign-in link is invalid.";
  }
  if (error) return fail(error);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role,status").eq("id", user.id).maybeSingle()
    : { data: null };

  if (profile?.role !== "admin" || profile.status !== "active") {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=no-access`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
