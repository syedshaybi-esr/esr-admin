import { redirect } from "next/navigation";
import { sendAdminMagicLink, signInWithGoogle } from "@/app/actions/auth";
import { DevSignIn } from "@/components/DevSignIn";
import { MagicLinkForm } from "@/components/MagicLinkForm";
import { getSession, isActiveAdmin, NO_ADMIN_ACCESS } from "@/lib/auth";
import { safeNext } from "@/lib/format";
import { googleSignInEnabled } from "@/lib/providers";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : undefined);
  const raw = typeof params.error === "string" ? params.error : null;
  const error = raw === "no-access" ? NO_ADMIN_ACCESS : raw;

  const { user, profile } = await getSession();
  if (user && isActiveAdmin(profile)) redirect(next);

  const google = await googleSignInEnabled();

  return (
    <main className="wrap">
      <section className="login">
        <span className="label">ESR ADMIN</span>
        <h1 style={{ fontSize: 44 }}>Run the ESR network.</h1>
        <p>Sign in with the email of your ESR admin account. We’ll email you a secure link. No password needed.</p>
        <div className="panel">
          {error && <div className="notice">{error}</div>}
          {user && !isActiveAdmin(profile) && (
            <div className="notice">
              You’re signed in as <strong>{user.email}</strong>, which {profile?.status === "suspended" ? "is suspended" : "isn’t an admin account"}.
              <form action="/auth/signout" method="post" style={{ marginTop: 8 }}>
                <button className="outline">Sign out</button>
              </form>
            </div>
          )}
          <MagicLinkForm action={sendAdminMagicLink} label="Admin email address" next={next} destination="admin workspace" />
          {google && (
            <>
              <p style={{ textAlign: "center" }}>or</p>
              <form action={signInWithGoogle}>
                <input type="hidden" name="next" value={next} />
                <button className="outline" style={{ width: "100%" }}>
                  <span className="google-icon">G</span> &nbsp; Continue with Google
                </button>
              </form>
            </>
          )}
          <p style={{ fontSize: 12 }}>Only ESR team members with admin access can sign in here. Restaurant teams use the Business workspace in the ESR app.</p>
        </div>
        <DevSignIn next={next} defaultEmail="" />
      </section>
    </main>
  );
}
