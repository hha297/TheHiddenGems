# Web MVP Roadmap — The Hidden Gems

**Audience:** engineering execution for a production-ready **web** MVP.  
**Scope:** `apps/web` + `supabase/` + shared packages used by web. Mobile is out of scope except as a non-blocker.  
**Method:** static code inspection of routes, libs, migrations, CI, and tests (2026-03-02). Runtime against live Supabase/Mapbox/Cloudinary is marked **Needs verification** unless proven.

**Status vocabulary**

| Status | Meaning |
| --- | --- |
| **Implemented** | End-to-end code path exists and is wired. |
| **Needs verification** | Code exists; runtime/security not proven in this pass. |
| **Incomplete** | Meaningful partial work; important gaps remain. |
| **Missing** | No meaningful implementation. |
| **Broken** | Concrete defect or high-risk inconsistency. |

Companion reference (historical detail): [`docs/IMPLEMENTATIONS.MD`](./IMPLEMENTATIONS.MD). Prefer **this file** for MVP execution order.

---

## 0. Executive summary

The web app already has a strong core: map-first discovery, place create/detail, collections/saves/likes, social (follow/block/feed/notifications), and signed Cloudinary uploads. Gaps that block “production-ready MVP” are concentrated in:

1. **Security hardening** — rate limits started; orphan media cleanup, bootstrap/migration drift, live RLS proof remain.
2. **Moderation depth** — hide/restore + audit log foundation; filters/audit UI incomplete.
3. **Account privacy** — delete account / data export missing.
4. **Contribution/comment ownership UX** — delete wired; edit still missing; public collection URLs missing.
5. **Production web polish** — SEO beyond place pages, `error.tsx`/`sitemap`/`robots`, legal pages, monitoring, E2E.
6. **Testing** — unit tests exist; Playwright E2E missing; no live RLS integration suite.

Parallel audits informing this plan: [Web routes](0a7a5d51-37df-48d1-b093-c0585944c862), [Supabase RLS](e77dde4a-23e3-4bbd-bbf9-277a242345d6), [Tests/CI/docs](3db16b3d-60ec-41b0-aef0-482100ff70f9).

---

## 1. Feature matrix (audit)

### 1.1 Auth & session

| Feature | Status | Paths / notes |
| --- | --- | --- |
| Email/password sign-up, sign-in | **Implemented** | `apps/web/app/(auth)/*`, `AuthProvider` |
| Email verify / reset | **Needs verification** | Depends on Supabase email templates |
| OAuth Google/GitHub | **Needs verification** | `SocialAuthButtons`, `/auth/callback`; dashboard redirect URLs external |
| Session refresh middleware | **Implemented** | `apps/web/middleware.ts` — refreshes cookies; does **not** gate routes |
| Account route gate | **Incomplete** | `(account)/layout.tsx` client redirect only — flash/leak risk vs server gate |
| Duplicate signup guidance | **Implemented** | `/api/auth/sign-up` + account-providers helpers |
| Rate limit auth endpoints | **Implemented** | In-memory limiter on `/api/auth/sign-up` (multi-instance → Redis later) |
| Server gate for account routes | **Implemented** | Middleware redirects unauthenticated `/profile|/saved|/collections|/settings|/feed|/notifications|/admin` |

### 1.2 Map & discovery

| Feature | Status | Paths / notes |
| --- | --- | --- |
| Full-map landing `/` | **Implemented** | `DiscoveryShell`, `DiscoveryMap` |
| Styles / zoom / locate / projection | **Implemented** | `MapControls`, `map-interactions.ts` |
| Clustering + category markers | **Implemented** | `DiscoveryMap` GeoJSON cluster |
| Viewport RPC | **Needs verification** | `places_in_viewport` (+ own drafts via `…007`) |
| List browse | **Implemented** | `DiscoveryListView` + `browse_places` |
| Category + geo filters | **Implemented** | `DiscoveryToolbar`, `/api/geo/*`, `SearchableSelect` |
| Community + Mapbox search | **Implemented** | `search_places` RPC + Mapbox search |
| Map focus deep-link `/?focusPlace=` | **Implemented** | `lib/map-focus.ts`, `DiscoveryShell` focus effect; prefetch from detail |
| Place detail interactive map | **Implemented** | `PlaceDetailMap` (DOM pin survives style swap) |
| Offline / PWA | **Missing** | — |

**Risks:** focus flow race (map ready vs markers) mitigated in code but **Needs verification** on cold load; list vs map filter parity is intentional (list uses DB browse).

### 1.3 Places lifecycle

| Feature | Status | Paths / notes |
| --- | --- | --- |
| Map pin + reverse geocode + quick-add | **Implemented** | `QuickAddPanel`, `MapSpotCard` |
| Draft / publish via `create_place_bundle` | **Needs verification** | Auto-approve on publish (`…008`) |
| Duplicate detection RPC | **Needs verification** | `find_nearby_places` + client fallback |
| Edit / archive own place | **Needs verification** | `PlaceEditPanel`, `place-edit.ts` |
| Delete own place | **Needs verification** | `deleteOwnedPlace` from card menu |
| Media signed upload | **Implemented** | `/api/cloudinary/sign` + folder lock |
| Orphan Cloudinary cleanup | **Incomplete** | Error may surface `orphan_media=`; no delete job |
| Video upload | **Incomplete** | Schema allows; UI image-focused |

### 1.4 Contributions, comments, collections

| Feature | Status | Paths / notes |
| --- | --- | --- |
| Create contribution on place | **Implemented** | `submitContribution` |
| Edit/delete own contribution | **Incomplete** | Delete wired (`deleteOwnContribution` + UI); edit still missing |
| Like place/post | **Implemented** | likes table + UI |
| Create comment | **Implemented** | `submitComment` |
| Edit/delete own comment | **Incomplete** | Delete wired (`deleteOwnComment` + UI); edit still missing |
| Nested replies | **Incomplete** | `parent_id` in schema; UI flat |
| Collections CRUD + style | **Implemented** | Save dialog, `/collections/[id]` |
| Public collection share page | **Incomplete** | Visibility flag exists; dedicated public route unclear/missing |
| Private collection secrecy | **Needs verification** | RLS must be proven with User A/B |

### 1.5 Profile & social

| Feature | Status | Paths / notes |
| --- | --- | --- |
| Unified profile (owner + public) | **Implemented** | `ProfileView`, `/profile`, `/users/[username]` |
| Follow / unfollow / suggested | **Implemented** | `user_follows`, `/feed` |
| Block / report user | **Implemented** | settings + profile overflow |
| Notifications + prefs | **Implemented** | `/notifications`, migration `…012` |
| Notification preferences completeness | **Needs verification** | UI exists; event coverage matrix incomplete |

### 1.6 Moderation & admin

| Feature | Status | Paths / notes |
| --- | --- | --- |
| User reports (place/post/comment/user) | **Implemented** | `ReportDialog` |
| Admin report inbox | **Implemented** | `/admin/moderation` — dual Report/Content status; Resolve / Dismiss / Hide / Restore |
| Hide / restore content | **Implemented** | Mandatory `message_to_owner`; statuses stay independent of reports (`…017`) |
| Report finalize | **Implemented** | Reviewing / Resolve / Dismiss with mandatory `message_to_reporter` |
| Reporter + owner notifications | **Implemented** | Admin message in notification payload; deduped by audit `source_event_id` |
| Ban / suspend users | **Missing** | — |
| Moderation history / internal notes | **Not implemented** (by design) | Simplified flow — no history UI or internal notes |
| Admin auth model | **Implemented** | `profiles.role` enum `user\|tester\|admin`; APIs check DB role; service role only for RLS bypass |

### 1.7 Privacy & account

| Feature | Status | Paths / notes |
| --- | --- | --- |
| Password change / locale / blocked list | **Implemented** | settings page |
| Delete account | **Implemented** | `/api/account/delete` + multi-step confirm in Settings |
| Export personal data | **Implemented** | `/api/account/export` JSON download |
| Legal pages (privacy/terms) | **Missing** | README still links deleted `docs/SECURITY.md` |
| Connected providers management | **Incomplete** | signup messaging only |

### 1.8 SEO, reliability, a11y, monitoring

| Feature | Status | Paths / notes |
| --- | --- | --- |
| Place `generateMetadata` | **Implemented** | `places/[slug]/page.tsx` |
| Profile / feed / collection OG | **Missing / Incomplete** | — |
| Sitemap / robots | **Missing** | — |
| Error boundaries / global error UX | **Incomplete** | No systematic `error.tsx` inventory |
| Sentry / PostHog | **Missing** | — |
| Rate limiting | **Incomplete** | APIs covered; no Redis / edge shared store yet |

### 1.9 Database & security (cross-cutting)

| Item | Status | Notes |
| --- | --- | --- |
| Migration chain `…001`–`…012` | **Needs verification** | Fresh `supabase db reset` not run in this pass |
| `bootstrap.sql` vs migrations | **Broken** (process risk) | Bootstrap **drifts** (omits social tables etc.). Prefer migrations only |
| RLS approved-only public reads | **Implemented** (SQL) | **Needs verification** with anon / User A / User B |
| Privilege column freeze triggers | **Implemented** (SQL) | `moderation_status` client-locked |
| `SECURITY DEFINER` + `search_path=public` | **Implemented** (pattern) | Present on key defs; still audit each grant |
| Service role in browser | **Implemented** (safe) | Admin client server-only; `.env.example` warns |
| Live RLS test suite | **Missing** | Blocked without isolated test DB in CI |
| Anon `activity_events` leak | **Fixed (SQL)** | Migration `…014` — revoke anon select; authenticated + block filter. **Needs `db push`** |
| Comments vs post moderation | **Fixed (SQL)** | `…013` select + `…014` insert require approved posts. **Needs `db push`** |
| `bootstrap.sql` drift | **Broken** (process) | Must not use bootstrap alone — migrations only |

### 1.10 Tests & CI

| Item | Status | Paths |
| --- | --- | --- |
| Unit tests (packages + web libs) | **Incomplete** | ~12 `*.test.ts` files; no Playwright |
| CI typecheck/lint/test/build | **Implemented** | `.github/workflows/ci.yml` |
| E2E journeys | **Missing** | — |
| Production build in CI | **Implemented** | with placeholder env |

---

## 2. Bugs & technical risks

| ID | Severity | Issue | Mitigation plan |
| --- | --- | --- | --- |
| R1 | High | `bootstrap.sql` ≠ migration chain | Document “migrations only”; optionally deprecate bootstrap or regenerate |
| R2 | High | Rate limits (in-memory only) | Done for key APIs; Redis for multi-instance later |
| R3 | High | Account delete/export missing | Phase 4 |
| R4 | Medium | Admin content hide | Hide/restore/remove + notifications done (`…013`/`…016`); user ban still missing |
| R12 | High | Anon readable `activity_events` | Fixed in `…014` (push required) |
| R13 | Medium | `create_place_bundle` accepts arbitrary media URLs | Validate folder prefix in RPC or app before insert |
| R5 | Medium | Orphan Cloudinary assets after failed create | Signed destroy API + cleanup queue/job |
| R6 | Medium | Account layout auth is client-only | Server layout `getUser()` redirect |
| R7 | Medium | Contribution/comment edit-delete missing | Phase 2 |
| R8 | Medium | README references removed `docs/SECURITY.md` | Restore condensed security doc or fix links (Phase 9) |
| R9 | Medium | Auto-approve publish policy is intentional but undocumented for ops | Document in roadmap + admin hide path |
| R10 | Low | Nested comments unused | Defer unless product asks |
| R11 | Low | Mobile unfinished | Out of web MVP scope |

---

## 3. Dependencies between workstreams

```text
Phase 1 (DB/RLS/API security)
    ├─→ Phase 2 (core product gaps need stable authz)
    ├─→ Phase 3 (moderation actions need safe admin RPCs)
    └─→ Phase 4 (delete/export needs careful FK + media rules)
Phase 2 ─→ Phase 5 (map deep-links already largely done; polish after CRUD)
Phase 3 ─→ Phase 7 (E2E admin journeys)
Phase 5/6 ─→ Phase 7 (E2E map/place journeys)
Phase 7 ─→ Phase 8 (launch confidence)
Docs (Phase 9) continuous after each phase
```

---

## 4. Recommended implementation order

### Phase 1 — Database, security, stability (NOW)

1. Confirm migration apply path; warn against bootstrap-only.
2. Server-side auth gate for `(account)` + admin pages.
3. Rate limit: `/api/auth/sign-up`, `/api/cloudinary/sign`, `/api/admin/reports`, `/api/geo/*`.
4. Harden Cloudinary sign (MIME allowlist at upload client + document max size; optional unsigned reject).
5. Add moderation content actions + `moderation_audit_log` (foundation for Phase 3).
6. Script or doc for RLS smoke checks (anon / user A / user B / admin).

### Phase 2 — Core product gaps

1. Edit/delete own contributions and comments (RLS + UI).
2. Public collection page for `is_public` collections.
3. Failed-upload / orphan media cleanup.
4. Harden place create error states (already mostly present).

### Phase 3 — Moderation

1. Dual report/content status + Hide/Restore with owner messages. **Done** (`…017`)
2. Resolve/Dismiss with mandatory reporter messages. **Done**
3. Block new reports on hidden/deleted content. **Done**
4. No moderation history UI / internal notes (intentional simplification).
5. Remaining: user ban/suspend; Playwright admin E2E.

### Phase 4 — Privacy

1. Delete account (confirm + anonymize/delete policy).
2. Export JSON of profile, places, posts, comments, collections.
3. Legal pages + footer links.

### Phase 5 — Map quality

1. Verify focusPlace E2E; back/forward.
2. Preview like/save hydration gaps.
3. Performance pass on viewport + marker sync.

### Phase 6 — Production web UX

1. Metadata for profiles/collections; sitemap/robots.
2. Responsive/a11y sweep on auth, detail, admin, list.
3. Error boundaries + toast consistency.

### Phase 7 — Testing & CI

1. Expand unit tests for authz helpers / rate limit / moderation.
2. Playwright smoke suite (register → create place → map focus → report → admin).
3. Optional Supabase local job in CI later.

### Phase 8 — Monitoring & launch

1. Sentry + PostHog (opt-in).
2. Production env checklist (OAuth, email, token restrictions).

### Phase 9 — Documentation

1. Keep this roadmap updated per phase.
2. Sync `IMPLEMENTATIONS.MD` + README; restore security/setup notes.

---

## 5. External configuration required (not code)

| Service | Required for MVP |
| --- | --- |
| Supabase project | URL, anon key, service role (server only), Auth email + OAuth redirects |
| Mapbox | Public token with URL restrictions |
| Cloudinary | Cloud name, API key/secret; unsigned upload disabled |
| Hosting (Vercel) | Env vars, HTTPS domain |
| Admin role | `profiles.role = 'admin'` (seed: `admin@thehiddengems.net`) |

---

## 6. Progress log

| Date | Change |
| --- | --- |
| 2026-03-02 | Phase 0 audit → created this roadmap from code inspection. |
| 2026-03-02 | Phase 1 start: in-memory rate limits on sign-up / Cloudinary sign / admin reports / geo APIs; middleware server redirects for account/feed/notifications/admin; README doc links fixed. |
| 2026-03-02 | Phase 1/3: migration `20260329000013_moderation_audit_log.sql` (comment moderation_status + audit log); admin hide/restore API + moderation UI actions. **Needs `supabase db push`.** |
| 2026-03-02 | Phase 2: owners can delete own contributions and comments from place detail (ConfirmDialog). |
| 2026-03-02 | Follow-up from audits: migration `…014` locks down `activity_events` + comment insert moderation parity. |
| 2026-03-02 | DB roles (`user\|tester\|admin`) + seeded admin; admin APIs use `profiles.role`; removed root `scripts/`; pushed `…013`–`…015` remote. |

---

## 7. Definition of done (Web MVP)

- [ ] Fresh DB from **migrations** only succeeds; RLS smoke documented.
- [ ] Sensitive APIs rate-limited; no service-role in client.
- [ ] Core place + social flows work with loading/error/empty states.
- [ ] Admins can triage reports **and** hide harmful content with audit trail.
- [ ] Users can delete account and export data.
- [ ] Map focus + discovery remain reliable on desktop and mobile browsers.
- [ ] CI green; critical E2E paths automated.
- [ ] Docs match reality; secrets and bootstrap pitfalls documented.
