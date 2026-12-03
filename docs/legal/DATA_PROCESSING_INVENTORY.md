# Data processing inventory — The Hidden Gems (web)

Based on codebase inspection (April 2026). **UNRESOLVED** items must not be filled with guesses in public copy.

## Categories

| Data category | Source | Purpose | Likely GDPR basis (draft) | Recipients | Retention / deletion | User control |
| --- | --- | --- | --- | --- | --- | --- |
| Account credentials & auth identifiers | Email/password sign-up; Google/GitHub OAuth | Authenticate users | Contract (Art. 6(1)(b)); security may also rely on legitimate interests | Supabase Auth | Until account deletion (Auth user deleted via Admin API) | Sign-out; delete account |
| Email address | Registration / OAuth | Account, security, transactional auth email | Contract | Supabase Auth (email delivery via Auth/project SMTP) | Until account deletion | Change via Auth flows where supported; delete account |
| Username, display name, bio, avatar URL | Profile / settings | Identify users; public profiles | Contract / legitimate interests (community features) | Supabase DB; public to visitors for public profile fields | Until account deletion | Edit in Settings; delete account |
| Optional sign-up metadata (phone, address line, city, postcode) | Sign-up form → Auth `user_metadata` | Collected at registration | **UNRESOLVED** necessity — currently stored in metadata, not on `profiles`, not in export | Supabase Auth metadata | **UNRESOLVED** — not cleared by profile UI | Prefer minimizing; delete account removes Auth user |
| Place records (name, description, locality, region, country, categories, status) | User create/edit | Discovery map | Contract | Supabase; public when published+approved | Owner delete / account delete removes owned places | Edit/archive/delete own places |
| Place coordinates (`geography`) | User pin / create flow | Map display | Contract | Supabase; exposed on public place/map UIs | Same as place | Edit location if owner tools allow; delete place |
| Posts / contributions, comments | User create | Community experiences | Contract | Supabase; public when published+public+approved | Owner delete; account delete removes owned posts/comments | Edit/delete own where UI supports |
| Media rows (Cloudinary id/URL, dimensions) | Signed upload | Illustrate places/posts | Contract | Cloudinary (storage/CDN); Supabase metadata | DB rows deleted on account delete; **Cloudinary binaries may remain (gap)** | Delete media/place/account |
| Likes, saved places, collections, follows, blocks | User actions | Social / personal curation | Contract / legitimate interests | Supabase | Removed on account delete (own rows) | Unlike/unsave/unfollow/unblock; delete account |
| Notification prefs & notifications | System + user prefs | Product messaging; moderation outcomes always delivered | Contract / legitimate interests | Supabase | Prefs/notifications deleted on account delete | Settings toggles (except mandatory moderation notices) |
| Reports | Reporter submit | Safety / illegal content / guidelines | Legitimate interests; legal obligation where applicable | Supabase; admins via service role | Reporter’s reports deleted on account delete; reports *about* user/content may remain (**review**) | Submit reports; limited “own reports” read |
| Moderation audit log | Admin actions | Accountability | Legitimate interests / legal obligation | Supabase (admin) | **Not cleared by account delete** | N/A to end users |
| Support / contact messages | Contact form → optional webhook | Support | Legitimate interests / pre-contract | Destination of `CONTACT_WEBHOOK_URL` only if configured | **UNRESOLVED** (webhook owner) | Contact channel |
| Browser geolocation | `navigator.geolocation` after permission | Center map / locate user | Consent (browser permission) | Processed in browser; last fix optionally in **localStorage** (`hiddengems.lastUserLocation`) | User clears site data / revokes permission | Browser settings; clear site data |
| Theme, locale, location opt-in, intro dismissed | localStorage | Preferences | Legitimate interests / consent for non-essential prefs | Local device only | Until cleared | UI controls / clear site data |
| Auth return path | sessionStorage | Post-login redirect | Legitimate interests | Local device | Session | Cleared after use |
| Map search / draft session keys | sessionStorage | UX continuity | Legitimate interests | Local device | Session | Cleared with tab/session |
| Technical logs (IP, UA) | Hosting / Supabase / Mapbox / Cloudinary as configured | Security, abuse, delivery | Legitimate interests / legal obligation | Those providers | **UNRESOLVED** provider defaults | Rights requests via controller |

## Providers verified in repo

| Provider | Role | Notes |
| --- | --- | --- |
| Supabase | Auth, Postgres, RLS, (local realtime) | Processor for controller; region **UNRESOLVED** in production |
| Mapbox | Maps / tiles / geocoding as used by app | Independent terms; token is public Mapbox token |
| Cloudinary | Media storage/delivery via signed uploads | Processor; unsigned mobile preset is separate concern |
| countriesnow.space | Region/city reference lists (server fetch) | Not used for personal profiles |
| Vercel (named in README) | Possible hosting | Confirm production host |
| Google / GitHub | OAuth IdPs | Independent controllers for their accounts |
| Analytics / ads / Sentry | **Not shipped** in current web product | Cookie policy must not claim them |

## Transfers

International transfers depend on production regions for Supabase, Cloudinary, Mapbox, OAuth, and host. **UNRESOLVED** until production settings are confirmed. Public pages must not claim “all data stays in the EU/EEA” without verification.

Last updated: 2026-04-02
