# ESR Admin

The internal admin app for **ESR (Eat Sleep Repeat)**. ESR admins use it to manage restaurants, restaurant logins,
offers, discount claims, review moderation and diner accounts. It shares one Supabase project with the diner app and
restaurant portal (`esr-app`), and that repo owns the database schema.

The full product and data brief is in `docs/context.md`. That file is git-ignored because it contains live keys.

## Run it

```bash
cp .env.example .env.local   # then fill in the keys (ask the project owner)
npm install
npm run dev                  # http://localhost:3001  (esr-app runs on :3000)
```

Checks: `npm run typecheck`, `npm run lint`, `npm run build`.

## One-time setup

1. **Redirect URLs.** In the Supabase dashboard, open **Authentication → URL Configuration** and add
   `http://localhost:3001/auth/callback` and `https://<admin-domain>/auth/callback`. Keep the Site URL pointing at the
   diner app.
2. **First admin.** The person signs in once (to the ESR app, or here with Google) so that their profile exists. Then run:
   ```sql
   update public.profiles set role = 'admin' where email = 'owner@example.com';
   ```
   After that, admins can grant or remove admin access from **Diners**.
3. **Email.** Supabase's built-in mailer allows only a few emails per hour. Set up custom SMTP before you invite real
   restaurants.

In development, the login page has a quick sign-in box (`/dev/login`) that skips the email step. It returns 404 in
production.

## How it works

- **Auth:** email magic link (`shouldCreateUser: false`) or Google. `/auth/callback` accepts both a PKCE `code` and a
  `token_hash`. Anyone who isn't an active admin is signed out and sees "This account doesn't have admin access."
  `src/proxy.ts` enforces this on every request, and `requireAdmin()` / `adminContext()` check again in every page and
  server action.
- **Data access:** pages and actions run as the signed-in admin with the anon key, so RLS (`is_admin()`) applies and
  every change is tied to an admin account. The service-role key is used only for `auth.admin.generateLink`, in the
  dev login and in restaurant sign-in links (`src/lib/supabase/admin.ts` is `server-only`).
- **Restaurant sign-in links:** _Send sign-in link_ creates a one-time link to
  `${ESR_APP_URL}/auth/callback?token_hash=…&next=/business/overview`, which the admin copies to the restaurant. The
  app doesn't email it from the server. A server-sent magic link would fail at esr-app's callback, because a PKCE code
  needs a verifier cookie in the restaurant's browser, and the default email template puts implicit-flow tokens in the
  URL hash. Restaurants can also request their own email link at `${ESR_APP_URL}/business`.
- **Computed state:** a voucher is shown as Expired when it is `awaiting` and past `expires_at`. An offer is Live when
  it is active, today (PKT) falls between its dates, and its restaurant is active. `published_at` is set when an offer
  is created or re-activated. Admin replies set `replied_at` themselves, because the review trigger stamps it only for
  non-admins.
- **Photos:** uploaded from the browser to `restaurant-images/<restaurant_id>/<uuid>.<ext>`. New restaurants get their
  id before they're saved, so photos can be uploaded first. When you remove a photo and save, the file is deleted from
  storage. Shared `stock/` photos are never deleted.
- **Deleting:** prefer _Deactivate_. A hard delete requires typing the restaurant's name, and it cascades to offers,
  menu, staff logins, reviews and vouchers.

No schema changes were needed. If one is ever needed, add a migration to **both** repos (see `docs/context.md` §3).

## Before launch

- Remove the test accounts (`villa@esr.test` restaurant login, the `*@esr.test` profiles).
- Configure custom SMTP and the production redirect URL.
