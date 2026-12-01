# Authentication setup — The Hidden Gems

## Routes

| Route | Purpose |
| --- | --- |
| `/sign-in` | Email/password + Google/GitHub |
| `/sign-up` | Full registration |
| `/forgot-password` | Request reset email |
| `/reset-password` | Set new password from recovery link |
| `/verify-email` | Post-signup confirmation + resend |
| `/auth/callback` | OAuth / email confirmation code exchange |

## Domain status

- Purchased: `thehiddengems.net` (not deployed yet)
- Prefer **HTTPS** in production (`https://thehiddengems.net`). Google OAuth is unreliable on plain `http://` for public domains; `http://localhost` is fine for local dev.

## Google OAuth (step-by-step)

Your Supabase project callback (copy from dashboard):

```text
https://xmpdomdfpxhjvhzvmebo.supabase.co/auth/v1/callback
```

### 1) Google Cloud Console → Create OAuth client

On **Create OAuth client ID** (Web application, name `The Hidden Gems`):

**Authorized JavaScript origins** — add:

```text
http://localhost:3000
https://thehiddengems.net
http://thehiddengems.net
```

(`http://thehiddengems.net` only if you truly serve HTTP; remove once HTTPS is live.)

**Authorized redirect URIs** — add **only** the Supabase callback (not your app URL):

```text
https://xmpdomdfpxhjvhzvmebo.supabase.co/auth/v1/callback
```

Click **Create**. Copy the **Client ID** and **Client Secret**.

### 2) Supabase → Authentication → Providers → Google

1. Toggle **Enable Sign in with Google** ON.
2. Paste **Client ID** into **Client IDs**.
3. Paste **Client Secret** into **Client Secret (for OAuth)**.
4. Leave **Skip nonce checks** OFF (unless you later need a documented iOS exception).
5. Leave **Allow users without an email** OFF.
6. **Save**.

Do **not** put the Google Client Secret in `.env.local` or any Next.js `NEXT_PUBLIC_*` variable.

### 3) Supabase → Authentication → URL Configuration

Until production is live, keep local as primary:

| Field | Value now | After deploy |
| --- | --- | --- |
| **Site URL** | `http://localhost:3000` | `https://thehiddengems.net` |
| **Redirect URLs** | see list below | keep all environments you still use |

**Redirect URLs** (add each line):

```text
http://localhost:3000/auth/callback
http://localhost:3000/reset-password
http://localhost:3000/**
https://thehiddengems.net/auth/callback
https://thehiddengems.net/reset-password
https://thehiddengems.net/**
http://thehiddengems.net/auth/callback
http://thehiddengems.net/reset-password
```

Wildcards (`/**`) help email/OAuth return paths; exact `/auth/callback` paths are what the app uses.

### 4) Test locally (before deploy)

1. `pnpm --filter @hiddengems/web dev`
2. Open `http://localhost:3000/sign-in`
3. **Continue with Google**
4. Expect: Google consent → Supabase callback → app `/auth/callback` → map or `next` path

If Google shows `redirect_uri_mismatch`, the redirect URI in Google Cloud is wrong (must be the Supabase `/auth/v1/callback` URL above).

## After you deploy `thehiddengems.net`

1. Point DNS to your host (Vercel/Netlify/etc.).
2. Enable **HTTPS** on the domain.
3. Set Supabase **Site URL** to `https://thehiddengems.net`.
4. Ensure production redirect URLs are listed (section 3).
5. Add `https://thehiddengems.net` to Google **Authorized JavaScript origins** (already listed above).
6. Set production env vars on the host (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, Mapbox, etc.) — same names as `.env.local`, never service-role on the client.

## GitHub OAuth

### 1) GitHub → OAuth App

1. GitHub (logged in) → **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App**
   - Or: https://github.com/settings/developers
2. Fill:

| Field | Value |
| --- | --- |
| **Application name** | `The Hidden Gems` |
| **Homepage URL** | `http://localhost:3000` (sau deploy đổi / thêm `https://thehiddengems.net`) |
| **Application description** | (optional) |
| **Authorization callback URL** | `https://xmpdomdfpxhjvhzvmebo.supabase.co/auth/v1/callback` |

3. **Register application**.
4. Copy **Client ID**.
5. **Generate a new client secret** → copy ngay (chỉ hiện một lần).

Callback phải là URL Supabase (giống Google), **không** phải `localhost` hay `thehiddengems.net`.

### 2) Supabase → Authentication → Providers → GitHub

1. Enable **GitHub**.
2. Paste **Client ID** + **Client Secret**.
3. **Save**.

Không đưa GitHub Client Secret vào `.env` client.

### 3) Test

`http://localhost:3000/sign-in` → **Continue with GitHub**.

Sau deploy: cập nhật Homepage URL trên GitHub OAuth App thành `https://thehiddengems.net` (callback Supabase giữ nguyên).

## Email / database

- Enable Email provider; **Confirm email** ON for production (see Resend guide below).
- Apply migration `supabase/migrations/20260327000001_profile_from_user_metadata.sql` so profiles get `full_name` / OAuth name + avatar.
- Phone/address from registration stay in auth user metadata (not public `profiles`).

## Remember Me / resend

- Remember Me: persistent cookies when checked; ephemeral browser-session preference when unchecked (see app code).
- Resend verification: 60s cooldown via `supabase.auth.resend`.

---

## Resend + Supabase Auth emails (A–Z)

Supabase’s built-in mailer is **dev-only** (≈2 emails/hour, only to team members). Production confirm / forgot-password / resend need **custom SMTP**. Use **Resend**.

This app uses **8-digit email codes** (OTP / `{{ .Token }}`), not “click to confirm” links:

| Flow | App routes | Supabase API |
| --- | --- | --- |
| Sign up → confirm | `/sign-up` → `/verify-email` → enter `{{ .Token }}` | `signUp` → `verifyOtp({ type: 'signup' })` |
| Resend code | `/verify-email` | `auth.resend({ type: 'signup' })` |
| Forgot password | `/forgot-password` → `/reset-password?email=` | `resetPasswordForEmail` |
| Enter reset code | `/reset-password` | `verifyOtp({ type: 'recovery' })` then `updateUser({ password })` |

Paste branded OTP templates from `docs/emails/` (large `{{ .Token }}`). Emails are **sent by Supabase Auth** through Resend SMTP — not from Next.js.

### A) Create Resend account

1. Open https://resend.com → **Sign up** (GitHub/Google is fine).
2. Complete onboarding until you reach the dashboard.

### B) Add + verify sending domain

Use your real domain (you own `thehiddengems.net`). Prefer a **subdomain** for auth mail so root DNS stays clean:

| Recommended | Example From address |
| --- | --- |
| Subdomain | `auth.thehiddengems.net` → `noreply@auth.thehiddengems.net` |
| Or root | `thehiddengems.net` → `noreply@thehiddengems.net` |

Steps:

1. Resend → **Domains** → **Add Domain**.
2. Enter `auth.thehiddengems.net` (or `thehiddengems.net`).
3. Resend shows DNS records (typically **SPF**, **DKIM**, sometimes **MX**/tracking). Copy each into your DNS host (Cloudflare / Namecheap / registrar).
4. Wait until Resend shows **Verified** (often 5–30 minutes; can take longer).
5. Do **not** skip verification — unverified domains cannot send to real inboxes.

Optional but recommended later: add a **DMARC** TXT on the same domain (`v=DMARC1; p=none; …`) once SPF/DKIM pass.

### C) Create a Resend API key

1. Resend → **API Keys** → **Create API Key**.
2. Name: `The Hidden Gems Supabase SMTP`.
3. Permission: **Sending access** is enough.
4. Copy the key once (`re_…`). Store it in a password manager — this becomes the SMTP **password**.

Do **not** put this key in `NEXT_PUBLIC_*` or commit it to git. Supabase stores it in Auth SMTP settings (server-side).

### D) Configure SMTP in Supabase

1. Supabase Dashboard → your project (`xmpdomdfpxhjvhzvmebo`).
2. **Authentication** → **Emails** (or **Notifications** → **Email**) → **SMTP Settings**.
3. Enable **Custom SMTP**.
4. Fill:

| Field | Value |
| --- | --- |
| **Sender email** | `noreply@auth.thehiddengems.net` (must be on the **verified** Resend domain) |
| **Sender name** | `The Hidden Gems` |
| **Host** | `smtp.resend.com` |
| **Port** | `465` |
| **Username** | `resend` |
| **Password** | your Resend API key (`re_…`) |

5. **Save**.

Alternate path: Resend → **Integrations** → **Supabase** → connect project / domain (auto-fills SMTP). Still confirm Sender name/email in Supabase afterward.

### E) Auth email provider settings

Supabase → **Authentication** → **Providers** → **Email**:

1. **Enable Email** ON.
2. **Confirm email** → **ON** (required for production; signup without a session until the link is clicked).
3. Leave magic link / OTP off unless you add those product flows later.
4. **Save**.

### F) URL Configuration (required for links in emails)

Supabase → **Authentication** → **URL Configuration** — same list as OAuth section above. Minimum for Auth emails:

```text
Site URL (local now):  http://localhost:3000
Site URL (prod later): https://thehiddengems.net

Redirect URLs:
http://localhost:3000/auth/callback
http://localhost:3000/reset-password
http://localhost:3000/**
https://thehiddengems.net/auth/callback
https://thehiddengems.net/reset-password
https://thehiddengems.net/**
```

App redirect targets used in code:

| Email type | `redirectTo` / `emailRedirectTo` |
| --- | --- |
| Confirm signup | `{origin}/auth/callback?next=…` |
| Resend confirm | `{origin}/auth/callback?next=/verify-email` |
| Reset password | `{origin}/auth/callback?next=/reset-password` |

`/auth/callback` exchanges the `code` for a session, then redirects to `next`.

### G) Customize email templates (dashboard)

Branded OTP HTML (forest green, inline logo, large `{{ .Token }}`) lives in:

| Template | File | Subject |
| --- | --- | --- |
| Confirm sign up | [`docs/emails/confirm-signup.html`](emails/confirm-signup.html) | `Confirm your The Hidden Gems account` |
| Reset password | [`docs/emails/reset-password.html`](emails/reset-password.html) | `Reset your The Hidden Gems password` |

1. Supabase → **Authentication** → **Email Templates**.
2. Open **Confirm sign up** / **Reset password**.
3. Set the **Subject** from the table above.
4. Paste the HTML body from the matching file (from `<!DOCTYPE html>`).
5. **Save**. Keep `{{ .Token }}`, `{{ .Email }}`, and `{{ .SiteURL }}`.

Users enter the code in-app (`/verify-email`, `/reset-password`). Link-based confirm is not required for this product flow.

After SMTP is on, templates are still rendered by **Supabase**; Resend only delivers.

### H) Raise Auth email rate limit

After custom SMTP is saved:

1. Supabase → **Authentication** → **Rate Limits** (or Auth settings rate limit section).
2. Increase **Email sent** hourly limit from the default post-SMTP cap (often 30/hour) to something sane for launch (e.g. 100–500/hour). Adjust as traffic grows.

### I) Local test — confirm email (A→Z)

1. Ensure Site URL / Redirect URLs include `http://localhost:3000/...`.
2. `pnpm --filter @hiddengems/web dev` → `http://localhost:3000/sign-up`.
3. Register with a **real inbox you control** (Gmail etc.).
4. Expect: app may send you to `/verify-email` (no session until confirmed).
5. Open the Resend dashboard → **Emails** — message should appear as **Delivered** (or bounce/fail with a reason).
6. Open the inbox → click **Confirm**.
7. Browser should hit `http://localhost:3000/auth/callback?code=…&next=…` → land signed in.
8. On `/verify-email`, test **Resend** (60s cooldown). Second email should also show in Resend.

### J) Local test — forgot / reset password

1. Sign out (or use another browser profile).
2. `/forgot-password` → enter the confirmed email → submit.
3. Check Resend + inbox for **Reset password**.
4. Click the link → `/auth/callback?next=/reset-password` → `/reset-password`.
5. Set a new password that passes app rules → success → sign in with the new password.

### K) Production checklist (`thehiddengems.net`)

1. Domain verified in Resend (DNS green).
2. SMTP sender uses that domain.
3. Supabase **Site URL** = `https://thehiddengems.net`.
4. Production redirect URLs listed (section F / OAuth URL table).
5. Confirm email still ON.
6. Host env has the same `NEXT_PUBLIC_SUPABASE_*` as local (no Resend key needed in Vercel for Auth SMTP — it lives in Supabase).
7. Send one confirm + one reset on production and confirm Resend delivery + non-spam placement.

### L) Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| No email; Supabase error “not authorized” | Still on default SMTP — only team emails allowed. Finish section D. |
| Resend shows nothing | SMTP not saved, wrong API key, or Supabase Auth never triggered (check Auth logs). |
| Resend: domain not verified | DNS incomplete / not propagated — fix section B. |
| Email in spam | Missing SPF/DKIM/DMARC; From domain ≠ link domain; warm up slowly. Prefer custom domain + matching Site URL. |
| Link opens Supabase then fails app | Redirect URL not allow-listed, or Site URL wrong. |
| Link works but wrong page | `next` query missing/blocked — app uses `/auth/callback?next=…`. |
| “Email rate limit exceeded” | Raise Auth email rate limit (section H). |
| Confirm works, reset doesn’t | Check **Reset password** template still has `{{ .ConfirmationURL }}`; Redirect URLs include callback. |
| Local works, prod doesn’t | Prod Site URL / HTTPS redirects / DNS for Resend domain. |

### M) What you do **not** need for Auth emails

- No `RESEND_API_KEY` in `apps/web/.env.local` for confirm/reset (SMTP is configured in Supabase).
- No Edge Function / Send Email Hook unless you later want fully custom React Email templates. SMTP + dashboard templates is enough for launch.
- Do not send password-reset mail from the Next.js server yourself — keep using `resetPasswordForEmail` so tokens stay inside Supabase Auth.

### N) Optional later upgrades

1. **Resend ↔ Supabase integration** UI for one-click SMTP.
2. **Send Email Auth Hook** + React Email for fully designed templates (more moving parts).
3. Custom Supabase Auth domain so links in the email match your brand domain (helps deliverability).

## Map notes

Auth pages do **not** initialize Mapbox.
