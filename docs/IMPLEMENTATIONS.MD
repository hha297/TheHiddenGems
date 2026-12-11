# The Hidden Gems — Implementation Reference

This document is the long-term engineering reference for what exists in the repository today: how it is wired, what is incomplete, and what should be built next. It is based on static inspection of the monorepo source, migrations, packages, CI, and available product docs.

**Inspection date:** 2026-12-01 (updated 2026-12-04: discovery map sync, brand markers, collections discovery)  
**Repository state:** local working tree of The Hidden Gems (pnpm + Turborepo monorepo).  
**Method:** read routes, libs, components, migrations, package exports, CI workflow, and tests. Runtime behavior against a live Supabase/Mapbox/Cloudinary project is marked **Needs Verification** where not proven from code alone.

### Social community (Phases 1–3) — 2026-12-01

| Item | Status | Evidence |
| --- | --- | --- |
| Follows / unfollow + RLS | **Implemented** (apply migrations) | `user_follows`, `follow_user` / `unfollow_user`; `FollowButton` |
| Public profiles | **Implemented** | `/users/[username]`, `PublicProfileView`, place creator links |
| Following feed | **Implemented** | `/feed`, `following_feed` RPC, `ActivityFeed` |
| Notifications | **Implemented** | bell + `/notifications` + prefs; activity notify migration `…012` |
| Blocks / report user | **Implemented** | settings blocked list; profile block/report; `ReportDialog` `user` |
| Moderation lifecycle | **Implemented** (apply `…017`) | Dual report/content status; Hide/Restore + Resolve/Dismiss with mandatory user messages; no history/internal-notes UI. Admin auth via `profiles.role` |
| Suggested people | **Partially Implemented** | popularity via `suggested_people` (not deep personalization) |

Migrations to apply on remote: `20260329000011_social_community.sql`, `20260329000012_followed_activity_notifications.sql`.

### Phase 0 progress (2026-12-01)

| Item | Status | Evidence |
| --- | --- | --- |
| Public place/post visibility requires `published` + `approved` | **Implemented** (applied remote 2026-12-01) | Migration `20260329000001_security_visibility_and_rpcs.sql` pushed to `thehiddengems` |
| Freeze client updates to `moderation_status` | **Implemented** (applied remote) | Triggers `places_enforce_privilege_columns` / `posts_enforce_privilege_columns` |
| Tighten `media` insert ownership | **Implemented** (applied remote) | Updated `media_insert_own` + place/post ownership checks |
| Transactional place create RPC | **Implemented** (applied remote) | `create_place_bundle`; web `createPlaceFromDraft` wired — **Needs Verification** via create flow |
| Server-side duplicate detection | **Implemented** (applied remote) | `find_nearby_places`; web `findNearbyDuplicatesRemote` — **Needs Verification** via create flow |
| Cloudinary folder lock | **Implemented and Verified** (unit) | `constrainCloudinaryFolder` + sign route; `.env.example` signed-only |
| CLI config for Supabase v3 | **Implemented** | `[inbucket]` → `[local_smtp]` in `supabase/config.toml` |
| RLS/integration tests against live DB | **Blocked** | No linked remote / local DB in this session |

**Status vocabulary used throughout:**

| Status                    | Meaning                                                                          |
| ------------------------- | -------------------------------------------------------------------------------- |
| **Implemented**           | Concrete code paths exist and are connected end-to-end in the inspected sources. |
| **Partially Implemented** | Meaningful pieces work, but important gaps remain.                               |
| **Foundation Only**       | Schema, scaffolding, UI shell, or stubs exist without a complete product flow.   |
| **Not Implemented**       | No meaningful implementation found.                                              |
| **Needs Verification**    | Code exists; runtime/security/correctness not proven by this inspection.         |
| **Broken / Known Issue**  | A concrete defect or high-risk gap identified from code.                         |

Docs consulted when present: `README.md`, `AGENTS.md`, `docs/TECH_STACK.MD`, `docs/DESIGN.MD`, `docs/BUSINESS_PLAN.MD`. At inspection time, `docs/SECURITY.md`, `docs/AUTH_SETUP.MD`, and `docs/COMPONENT_SYNC.MD` were **not present** on disk (an empty `docs/IMPLEMENTATIONS.MD` stub existed; this root file is canonical). `docs/SECURITY.md` may still exist in git history; security notes below combine migration/API evidence with `AGENTS.md` and that historical SECURITY guidance where recoverable.

---

## 1. Project Architecture

### 1.1 Monorepo layout

| Path                       | Role                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| `apps/web`                 | Next.js 15 App Router web client (`@hiddengems/web`)                                                    |
| `apps/mobile`              | Expo Router mobile client (`@hiddengems/mobile`)                                                        |
| `packages/*`               | Shared domain packages (types, schemas, api, core, i18n, categories, design-tokens, config)             |
| `supabase/`                | PostgreSQL/PostGIS migrations, bootstrap/seed, config; Edge Functions folder is empty (`.gitkeep` only) |
| `.github/workflows/ci.yml` | CI: install, package build, typecheck, lint, test, web build                                            |

Workspace definition: `pnpm-workspace.yaml` (`apps/*`, `packages/*`). Orchestration: `turbo.json` (dev depends on `^build` so package dist is available).

### 1.2 Runtime architecture (as implemented)

```mermaid
flowchart LR
  subgraph clients [Clients]
    Web[apps/web Next.js]
    Mobile[apps/mobile Expo]
  end
  subgraph shared [Shared packages]
    Types["@hiddengems/types"]
    Schemas["@hiddengems/schemas"]
    Api["@hiddengems/api"]
    Core["@hiddengems/core"]
    I18n["@hiddengems/i18n"]
    Cats["@hiddengems/categories"]
    Tokens["@hiddengems/design-tokens"]
  end
  subgraph external [External services]
    SB[(Supabase Auth + Postgres + PostGIS)]
    MB[Mapbox GL / Search]
    CL[Cloudinary]
  end
  Web --> Types
  Web --> Schemas
  Web --> Api
  Web --> Core
  Web --> I18n
  Web --> Cats
  Web --> Tokens
  Mobile --> Types
  Mobile --> Api
  Mobile --> I18n
  Mobile --> Tokens
  Web -->|anon key + RLS| SB
  Web -->|GL JS + Search| MB
  Web -->|signed upload via /api/cloudinary/sign| CL
  Mobile -->|Mapbox native when present| MB
  Mobile -.->|minimal / not wired for places| SB
```

**Source of truth for data and auth** is Supabase (`AGENTS.md`). Clients use the publishable/anon key and rely on RLS. There is **no** dedicated FastAPI/Python service in this repository.

**Shared vs platform-specific:** Domain types, Zod schemas, Mapbox provider config, geo/password helpers, category catalog, i18n JSON, and design tokens are shared. UI is **not** shared across web/native (per `AGENTS.md`). Web owns most product flows; mobile is largely map scaffolding.

### 1.3 Technology stack in use

| Layer       | Actual stack                                                                                                                 |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Web         | Next.js App Router, React client components, Mapbox GL JS, Tailwind v4 + design tokens, next/font (JetBrains Mono + Tiny5) |
| Mobile      | Expo Router, React Native, `@rnmapbox/maps` (dev build required), Manrope fonts (not yet aligned with web JetBrains Mono)  |
| Backend     | Supabase Auth + PostgreSQL + PostGIS + RLS                                                                                   |
| Media       | Cloudinary (web: signed upload route; package helpers for delivery URLs)                                                     |
| Maps/search | Mapbox (`@hiddengems/api` mapbox provider + search; web DiscoveryShell/DiscoveryMap)                                         |
| Tooling     | pnpm, Turborepo, TypeScript, Vitest (packages), GitHub Actions CI, EAS config on mobile                                      |

---

## 2. Feature Implementation Overview

| Feature                    | Web                   | Mobile          | Backend               | Status                    | Explanation                                                                                                  |
| -------------------------- | --------------------- | --------------- | --------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Auth email/password        | Implemented           | Implemented     | Implemented           | **Implemented**           | Web + mobile email sign-up/in/forgot; mobile SecureStore session. Mobile OAuth still pending.               |
| Auth OAuth (Google/GitHub) | Implemented           | Not Implemented | Needs Verification    | **Needs Verification**    | `AuthProvider.signInWithOAuth` + `/auth/callback` exist; provider dashboard config not verified here.        |
| User profiles              | Implemented           | Not Implemented | Implemented           | **Implemented** (web)     | Unified `ProfileView` for `/profile` + `/users/[username]`; owner tabs Saved/Collections; edit dialog.       |
| Map discovery              | Implemented           | Implemented     | Implemented           | **Implemented**           | Web + mobile viewport RPC, markers, clusters, filters, search (mobile needs native Mapbox build).            |
| Geolocation                | Implemented           | Implemented     | N/A                   | **Implemented**           | Web opt-in + persistence; mobile `UserLocation` / follow on Explore.                                         |
| Place create (quick-add)   | Implemented           | Implemented     | Implemented           | **Implemented**           | Web map modal + mobile `/create/place` (signed Cloudinary via web API).                                      |
| Duplicate detection        | Partially Implemented | Not Implemented | Not Implemented       | **Partially Implemented** | Client-side proximity/name check on loaded viewport places only (`findNearbyDuplicates`).                    |
| Place detail               | Implemented           | Implemented     | Implemented           | **Implemented**           | Web + mobile `/places/[slug]` with like/save/directions/share/contributions.                                 |
| Media gallery/upload       | Partially Implemented | Not Implemented | Partially Implemented | **Partially Implemented** | Images via signed Cloudinary; video kind exists in DB/enum but upload path is image-focused.                 |
| Posts / contributions      | Implemented           | Not Implemented | Implemented           | **Partially Implemented** | Create + list on place detail; account Contributions page is title-only stub.                                |
| Categories / filters       | Implemented           | Not Implemented | Implemented           | **Implemented** (web+DB)  | Catalog in `@hiddengems/categories` + DB seed; toolbar + QuickAdd.                                           |
| Search / geocoding         | Implemented           | Not Implemented | N/A (Mapbox)          | **Implemented** (web)     | Mapbox search via `@hiddengems/api` + `SearchField`.                                                         |
| Likes                      | Implemented           | Not Implemented | Implemented           | **Implemented**           | Optimistic like/unlike on place cards + detail; auth gate; count hydration on account lists.                 |
| Saves                      | Implemented           | Not Implemented | Implemented           | **Implemented**           | Save opens multi-collection modal; `saved_places` synced with collection membership; Saved account page.     |
| Comments                   | Implemented           | Not Implemented | Implemented           | **Partially Implemented** | On posts in place detail; nested `parent_id` supported in schema.                                            |
| Collections                | Implemented           | Partial         | Implemented           | **Implemented**           | Multi-select save modal + create; My Collections; public discovery at `/collections` + `browse_collections` RPC; mobile discovery/detail read/share. |
| Reports                    | Implemented           | Not Implemented | Implemented           | **Implemented**           | User report dialog; admin inbox with independent report outcomes + content actions (`…016`).                 |
| Follow / activity feed     | Implemented           | Not Implemented | Implemented           | **Implemented** (web)     | `user_follows` + `/feed` following activity; place detail/profile FollowButton.                              |
| Notifications              | Implemented           | Not Implemented | Implemented           | **Implemented** (web)     | In-app bell + `/notifications`; prefs in settings; follower + followed-activity types.                       |
| Org / brand associations   | Not Implemented       | Not Implemented | Not Implemented       | **Not Implemented**       | BrandMark is product branding only.                                                                          |
| Settings / privacy         | Implemented           | Partial         | Implemented           | **Partially Implemented** | Web full settings. Mobile: locale + export/delete account; no blocked-users UI yet.                          |
| Admin / moderation         | Implemented           | Not Implemented | Foundation Only       | **Implemented** (web)     | Dual statuses; hide/restore/remove; audit history; `profiles.role=admin`. Ban still missing.                  |
| Recommendations            | Partially Implemented | Not Implemented | Implemented           | **Partially Implemented** | `suggested_people` RPC + SuggestedPeople on feed empty state (popularity-based).                             |
| Analytics / observability  | Not Implemented       | Not Implemented | Not Implemented       | **Not Implemented**       | No product analytics SDK found.                                                                              |

---

## 3. Web Application

Primary app: `apps/web`.

### 3.1 Routing and page structure

| Route                                                                          | File                                        | Behavior                                                             |
| ------------------------------------------------------------------------------ | ------------------------------------------- | -------------------------------------------------------------------- |
| `/`                                                                            | `apps/web/app/page.tsx`                     | Map-first `DiscoveryShell` if Mapbox token set; else config message. |
| `/explore`                                                                     | `apps/web/app/explore/page.tsx`             | Redirects to `/`.                                                    |
| `/places/[slug]`                                                               | `apps/web/app/places/[slug]/page.tsx`       | Place detail (loads via `place-detail` / view).                      |
| `/places/new`                                                                  | `apps/web/app/places/new/page.tsx`          | Legacy; redirects to `/` (create is map modal).                      |
| `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password`, `/reset-password` | `apps/web/app/(auth)/*/page.tsx`            | Auth UI with `AuthShell`.                                            |
| `/auth/callback`                                                               | `apps/web/app/auth/callback/route.ts`       | OAuth/code exchange → session.                                       |
| `/profile`, `/saved`, `/contributions`, `/collections`, `/settings`            | `apps/web/app/(account)/*/page.tsx`         | Auth-gated; collections/saved wired; contributions still thin.       |
| `/collections` (public)                                                        | `apps/web/app/collections/…`                | Public collections discovery + detail browse.                        |
| `POST /api/cloudinary/sign`                                                    | `apps/web/app/api/cloudinary/sign/route.ts` | Signed upload params for authenticated users.                        |

Account gate: `apps/web/app/(account)/layout.tsx` redirects unauthenticated users to sign-in with return path.

### 3.2 Discovery experience

**Entry:** `DiscoveryShell` (`apps/web/components/discovery/DiscoveryShell.tsx`) composes navbar, map, toolbar, preview/spot cards, quick-add panel.

**Map:** `DiscoveryMap` (`apps/web/components/maps/DiscoveryMap.tsx`)

- Loads Mapbox style; places GeoJSON source with **clustering** (`cluster: true`, cluster layers + expand-on-click).
- Category marker images via `apps/web/lib/map-category-markers.ts` (brand-framed v3 discs: forest halo + white ring + category fill; lime selected ring).
- Marker GeoJSON via `apps/web/lib/map-places-geojson.ts` (drops non-finite coordinates).
- **Initial paint lifecycle:** sync `applyPlacesData` before awaiting icon registration; `placesSyncGenRef` so the latest marker set wins; retry on `idle`/`style.load` until the GeoJSON feature count matches props (fixes Places invisible until pan/zoom after F5). Do **not** call Mapbox Standard `setConfigProperty('basemap', …)` for POI density — it asynchronously rebuilds the style and wipes runtime sources.
- Camera ownership via `apps/web/lib/map-camera.ts` (`free` < `gps` < `app` < `user`) so late GPS cannot yank collection framing.
- Collection route overlays (straight connectors + optional Directions segments) with theme-aware colors; elevated line paint for Standard/globe draping.
- Hover/hit overlays and user location layers via `apps/web/lib/map-interactions.ts`.
- Temporary pin for empty-map add flow (`MapSpotCard`).

**Data load:** `fetchPlacesInViewport` in `apps/web/lib/places.ts` calls RPC `places_in_viewport` / `places_in_viewport_markers` (PostGIS envelope). Client-side `filterPlaces` applies category/advanced filters.

**Collections discovery (web + mobile):** public browse at `/collections` (`CollectionsDiscoveryView`, `browse_collections` RPC `20260329000025`); account collection detail with map panel + in-app directions. Mobile Expo routes under `apps/mobile/app/collections/`.

**Toolbar:** `DiscoveryToolbar` — popular categories, more categories popover, locality/country filters, clear-all.

**Search:** `SearchField` + Mapbox search helpers from `@hiddengems/api` (`packages/api/src/mapbox/search.ts`).

**Complete:** map browse, cluster, filter, search-to-map, locate, style toggle (`ViewModeToggle` map/list).  
**List mode (redesigned):** independent browse experience in `DiscoveryListView` — not viewport-bound. Uses RPC `browse_places` (`20260329000009` / special-country `20260329000010`). Photo-led `PlaceCard` grid, filter sidebar, global DB search, server sort, offset pagination, URL state (`?view=list&…`).

**Location filters (reference geo, not Places):** Countries/territories come from a bundled ISO 3166-1 English dataset (`apps/web/lib/geo/iso-countries.ts`, generated from `i18n-iso-countries` names; includes AX/FO/GL/PR/HK/etc.). Flags via flagcdn SVG. Regions/cities load from CountriesNow (`/api/geo/regions`, `/api/geo/cities`) with in-memory + HTTP cache — **not** derived from existing Places. Special non-ISO ids: `__unknown__`, `__international__`. UI uses shared `SearchableSelect` / `Select` (no native `<select>`). Provider coverage for admin divisions follows CountriesNow; some territories have no region/city list and degrade gracefully. Map chrome hidden in list mode; map/list toggle preserved.  
**Legacy (not product path):** `apps/web/app/explore/ExploreMap.tsx` + `components/maps/MapCanvas.tsx` — unused because `/explore` redirects to `/`.  
**Search (updated):** Explore search merges `searchCommunityPlaces` (`search_places` RPC) with Mapbox geocoding; UI labels Community vs Map. Migration `20260329000002_search_places.sql` **Needs Verification** until applied. List browse search is separate (`browse_places`) and does not require a minimum query length.

**Incomplete:** offline; map preview like/save hydration (`PlacePreviewCard` does not pass liked/saved server state).

### 3.3 Place creation

**Flow:** User picks map spot or empty area → `MapSpotCard` / preview → `QuickAddPanel` → optional auth gate (`AuthRequiredDialog`) → `createPlaceFromDraft` (`apps/web/lib/places.ts`).

`createPlaceFromDraft`:

1. Ensures `profiles` row exists (client insert fallback if trigger missed).
2. Optionally uploads images (`uploadImageFiles` → `/api/cloudinary/sign` → Cloudinary). External; cannot roll back with DB.
3. Calls `create_place_bundle` RPC (atomic place + category + optional inaugural post + media metadata; moderation forced `pending`).
4. On RPC failure after uploads, error message may include `orphan_media=` public IDs for later cleanup (**no automated Cloudinary delete yet**).

**Duplicate check:** `findNearbyDuplicatesRemote` → PostGIS `find_nearby_places` (radius + optional name); falls back to viewport `findNearbyDuplicates` if RPC unavailable.

**Status:** **Implemented** in web + migration SQL; **Needs Verification** until migration is applied on a linked project.

### 3.4 Place detail and community

**UI:** `PlaceDetailView` (`apps/web/components/place/PlaceDetailView.tsx`) + `PlaceGallery`, cards, attribution.

**Data:** `fetchPlaceDetailBySlug` and social helpers in `apps/web/lib/place-detail.ts`:

- Likes: `likes` table (`place` / `post` target types).
- Saves: `saved_places` + collections via `listUserCollections` / `createCollection` / `setPlaceInCollection`.
- Contributions: `submitContribution` → `posts` (+ media).
- Comments: `fetchPostComments` / `submitComment`.
- Reports: `submitReport` → `reports`.
- Related places: viewport RPC nearby (**Needs Verification** of ranking quality).

**Dialogs:** `SaveCollectionDialog`, `ReportDialog` wired from detail and `PlaceCard`.

**Complete on web detail:** view place, gallery, contribute note/photos, like/save, comment, report, open external maps / static Mapbox image.  
**Place edit (updated):** Owner menu opens `PlaceEditPanel` (`?edit=1`); `updateOwnPlace` / `archiveOwnPlace` in `apps/web/lib/place-edit.ts`. **Needs Verification** against live RLS.

**Incomplete:** post edit/delete UI; nested comment threads (`parent_id` unused in view); moderation outcomes UI; rich video; public author profiles. Social helpers **fail-soft** if social migrations are missing (counts stay 0).

### 3.5 Account area

Shared chrome: `AccountShell` (sub-nav + back to map). Data helpers in `apps/web/lib/account.ts`.

| Page          | Status |
| ------------- | ------ |
| Profile       | **Implemented, Needs Verification** — edit display name, username, bio; loads via `fetchAccountProfile` |
| Saved         | **Implemented** — lists `saved_places` with like/save actions; unsave via collection modal removes from list |
| Contributions | **Implemented, Needs Verification** — owned places + posts with moderation/status pills |
| Collections   | **Implemented** — overview + `/collections/[id]` detail; create/rename/description/public/delete; remove places |
| Settings      | **Implemented, Needs Verification** — language switcher, password update, sign out; account deletion/export still **Not Implemented** |

Saved / Collections / Contributions account pages query live tables; public discovery lives at `/collections` (`browse_collections`).

### 3.6 Authentication and session

**Provider:** `apps/web/components/providers/AuthProvider.tsx`

- Password sign-in/up, remember-me preference helpers (`lib/auth/remember.ts`).
- OAuth Google/GitHub.
- Email verify OTP, recovery OTP, password update, resend verification.
- Profile refresh from `profiles`.
- Auth return context in `sessionStorage` for post-login resume (add-place / save intents).

**UI:** `AuthShell`, `PasswordFields` (shared password rules from `@hiddengems/core`), `SocialAuthButtons`, field helpers.

**Server:** `lib/supabase/server.ts` + browser client; callback route exchanges code safely with `safeRedirectPath`.  
**Middleware:** `apps/web/middleware.ts` → `lib/supabase/middleware.ts` refreshes session cookies on non-static paths; it does **not** enforce auth on routes (account protection is client-side in `(account)/layout.tsx` only).  
**Unused:** `components/auth/AuthDialog.tsx` is not imported by any live page (**Foundation Only** / dead code).

**Status:** **Implemented** in code; **Needs Verification** against configured Supabase Auth (email templates, OAuth redirect URLs, OTP length).

### 3.7 API routes and integrations

Only application API route found: `POST /api/cloudinary/sign` (auth required; returns signature). All other data access is **direct Supabase client** from the browser under RLS.

---

## 4. Mobile Application

App: `apps/mobile` (Expo Router).  
**Phase 0 audit:** `docs/MOBILE_AUDIT_PHASE0.md` + tracker `docs/MOBILE_PHASE_TRACKER.md`.

### 4.1 Navigation / design system

- `app/_layout.tsx` — JetBrains Mono + Tiny5, `AppProviders` (gesture + sheet + toast + confirm + auth), root Stack.
- `app/(tabs)/*` — Explore / Discover / Saved / Profile + Create FAB (`AppTabBar` → auth gate → create routes).
- Explore — full-bleed map, search/filter sheets, viewport markers/clusters.
- Auth — `app/(auth)/sign-in|sign-up|forgot-password`; SecureStore session.
- Create — `app/create/place|post|collection`; signed Cloudinary via web API + Bearer (`api-client` / `EXPO_PUBLIC_API_BASE_URL`).
- Saved — places / saved collections / own collections; create collection CTA.
- Account — `/settings` locale + export/delete (web `/api/account/*` + Bearer).
- Social — `/feed`, `/notifications`, `/users/[username]` follow; profile links.
- Collections — browse + detail; owner itinerary days (add / assign places / delete / share export).
- Place detail — `/places/[slug]` like/save/directions/share/contributions.
- UI kit: `components/ui/*`, sheets, `docs/MOBILE_DESIGN_SYSTEM.md`.

### 4.2 Map

`components/maps/MapCanvas.tsx`:

- Dynamic import of `@rnmapbox/maps`.
- Style cycling, `followUserLocation`, place layers / clusters / preview when native Mapbox is present.
- Expo Go lacks native Mapbox — needs dev build / EAS (`eas.json` present; **EAS project ID still placeholder**).

### 4.3 Blockers / not on mobile yet

- Device/native Mapbox screenshots (Phase 10) — blocked on EAS project ID + physical/simulator build.
- OAuth social login on mobile.
- Push notifications (in-app notifications only).
- Requires `EXPO_PUBLIC_API_BASE_URL` pointing at the web origin for uploads and account APIs.

**Overall mobile status:** Phases **0–9 Implemented — Awaiting Verification** (code + `tsc`). Phases **10–11 Blocked** on EAS/dev-build/device verification.

---

## 5. Shared Packages

| Package                     | Responsibility                                                          | Consumers                                                       | Notes                                                   |
| --------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------- |
| `@hiddengems/types`         | Domain/API TypeScript types                                             | web, mobile, api                                                | Includes map style IDs, coordinates, etc.               |
| `@hiddengems/schemas`       | Zod (`place.ts`, `post.ts`, `media.ts`, `env.ts`, `geo.ts`)             | packages/tests; web usage **Needs Verification** for every form | Has `place.test.ts`                                     |
| `@hiddengems/api`           | Supabase client factory, Mapbox provider/search, Cloudinary URL helpers | web heavily; mobile Mapbox config                               | Cloudinary upload guidance: signed only                 |
| `@hiddengems/core`          | Password rules, geo helpers                                             | web auth/password UI; tests                                     | `password.ts`, `geo.ts`                                 |
| `@hiddengems/categories`    | Category catalog, colors, icons metadata                                | web                                                             | Extra categories migration aligns DB seeds              |
| `@hiddengems/design-tokens` | Colors, typography, CSS variables, theme                                | web CSS import; mobile theme mapping                            | Web fonts loaded separately in `apps/web/lib/fonts.ts`  |
| `@hiddengems/i18n`          | Locales en/vi/fi/sv + audit script                                      | web, mobile                                                     | Must rebuild `dist` for consumers; turbo `^build` helps |
| `@hiddengems/config`        | Shared ESLint/TS config                                                 | tooling                                                         | —                                                       |

**Duplication:** Map interaction, place CRUD, Cloudinary signing live in **web** (`apps/web/lib/*`), not in shared packages. Mobile does not reuse those flows.

---

## 6. Database and Backend Implementation

### 6.1 Migration history

| Migration                                       | Purpose                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| `20260326000001_enable_extensions.sql`          | Extensions (PostGIS, citext, etc.)                                   |
| `20260326000002_initial_schema.sql`             | Core tables, triggers, `places_in_viewport`                          |
| `20260326000003_rls_policies.sql`               | Baseline RLS                                                         |
| `20260327000001_profile_from_user_metadata.sql` | Richer `handle_new_user` from metadata                               |
| `20260327000002_extra_place_categories.sql`     | Additional categories                                                |
| `20260328000001_table_grants.sql`               | Grants + `profiles_insert_own`                                       |
| `20260328000002_places_updated_by.sql`          | `places.updated_by`                                                  |
| `20260328000003_place_social.sql`               | likes, saved_places, collections, comments; reports target `comment` |
| `20260329000004_social_upsert_rls.sql`          | UPDATE grants + RLS for likes/saved_places/collection_places upserts |
| `20260329000001_security_visibility_and_rpcs.sql` | Approved-only public reads; freeze moderation columns; tighten media inserts; `find_nearby_places`; `create_place_bundle`; viewport filter |
| `20260329000009_browse_places.sql` | `browse_places` + `browse_place_facets` for List View global search/filter/sort/pagination |
| `20260329000010_browse_special_country.sql` | Special location ids (`__unknown__`, `__international__`) in `browse_places` |

`supabase/bootstrap.sql` is a monolithic apply path that **drifts** from the full migration chain: it **omits** social tables from `20260328000003_place_social.sql`, keeps the older `reports.target_type` check (no `'comment'`), and grants differ (e.g. less `service_role` coverage). **Do not use bootstrap alone for prod/local parity** — apply all eight migrations. `supabase/functions` has **no** Edge Functions directory/content in-repo (docs historically mention them for moderation). Seed: `supabase/seed.sql` (categories; also referenced from `config.toml`).

### 6.2 Core tables (relationships)

```mermaid
erDiagram
  profiles ||--o{ places : created_by
  profiles ||--o{ posts : author_id
  profiles ||--o{ media : created_by
  profiles ||--o{ reports : reporter_id
  profiles ||--o{ likes : user_id
  profiles ||--o{ saved_places : user_id
  profiles ||--o{ collections : owner_id
  places ||--o{ place_categories : place_id
  categories ||--o{ place_categories : category_id
  places ||--o{ posts : place_id
  places ||--o{ saved_places : place_id
  places ||--o{ collection_places : place_id
  collections ||--o{ collection_places : collection_id
  posts ||--o{ comments : post_id
  comments ||--o{ comments : parent_id
  places {
    geography location
    place_status status
    moderation_status moderation_status
  }
  posts {
    post_status status
    post_visibility visibility
  }
  media {
    media_owner_type owner_type
    uuid owner_id
  }
```

**Important columns:**

- `places.location` — `geography(Point,4326)` + GiST index.
- `places.status` — `draft | published | archived | hidden`.
- `places.moderation_status` — `pending | approved | flagged | rejected`.
  - Product labels: **Published**=`approved`, **Hidden**=`flagged`, **Deleted**=`rejected` (soft). Independent from report status.
- `posts.visibility` — includes `followers` (follows system now implemented).
- `media` — Cloudinary metadata only; binaries not in Postgres.
- `reports` — `open | reviewing | resolved | dismissed`. Reporter select/insert only; admin updates via service role.
- `moderation_audit_log` — immutable admin actions; `public_reason` (owner-visible) vs `internal_note` (admin-only); service_role only.
- `notifications` — social + moderation types (`report_reviewed_*`, `content_hidden|removed|restored`); `payload` public-safe only; dedupe on `(recipient_id, type, source_event_id)`.

### Report vs content lifecycle (web admin)

| Concern | States | Notes |
| --- | --- | --- |
| Report | open → reviewing → resolved / dismissed | Resolve/Dismiss require `message_to_reporter`; independent per report |
| Content | approved ↔ flagged (hidden); rejected = deleted | Hide/Restore require `message_to_owner`; do not auto-change reports |
| Notifications | reporter on resolve/dismiss; owner on hide/restore | Payload carries admin `message` only — never reporter identity |
| New reports | blocked when target is flagged/rejected | DB trigger + `submitReport` guard; existing reports kept |

No moderation history UI and no internal notes (by design). Public discovery requires `moderation_status = approved` for non-owners.

### 6.3 RPC and triggers

- `public.places_in_viewport(min_lng, min_lat, max_lng, max_lat, result_limit)` — published places intersecting envelope; moderation in (`approved`,`pending`); limit capped 200.
- `handle_new_user` — security definer; creates profile on `auth.users` insert.
- `set_updated_at` — profiles, places, posts, collections, comments.

### 6.4 Application → database flows (web)

| User action   | Client entry                            | Tables / RPC                                                  |
| ------------- | --------------------------------------- | ------------------------------------------------------------- |
| Pan map       | `fetchPlacesInViewport`                 | `places_in_viewport`                                          |
| Create place  | `createPlaceFromDraft`                  | `profiles?`, `places`, `place_categories`, `posts?`, `media?` |
| Open place    | `fetchPlaceDetailBySlug`                | `places`, categories, media, posts, likes aggregates          |
| Like / unlike | `togglePlaceLike` / `togglePostLike`    | `likes`                                                       |
| Save          | `toggleSavedPlace` / collection helpers | `saved_places`, `collections`, `collection_places`            |
| Contribute    | `submitContribution`                    | `posts`, `media`                                              |
| Comment       | `submitComment`                         | `comments`                                                    |
| Report        | `submitReport`                          | `reports`                                                     |

### 6.5 Grants and RLS (summary)

RLS enabled on core and social tables. Patterns:

- Public read of published places requires `moderation_status = approved` (owners still see own pending/flagged).
- Authenticated insert/update/delete own rows for places/posts/media where policies say so.
- Likes publicly selectable; insert/delete own.
- Saved places private to owner.
- Collections: owner or `is_public`.
- Comments visible when parent post is visible and comment is approved.
- Reports: insert own; select own only. Admin moderation uses `profiles.role = admin` + service-role APIs.

**Needs Verification:** whether any remote/local environment was bootstrapped from `bootstrap.sql` without later migrations (social features would fail-soft or error); whether `service_role` is ever used from web (should not be — `.env.example` keeps it commented).

---

## 7. Security and Data Integrity

### 7.1 Confirmed strengths

- Client uses publishable key; service role not required for documented flows (`AGENTS.md` rule 1).
- Cloudinary signing is server-side and auth-gated (`apps/web/app/api/cloudinary/sign/route.ts`).
- Client upload validates MIME + 8MB (`apps/web/lib/cloudinary-upload.ts`).
- Auth redirect paths sanitized (`safeRedirectPath`).
- Password complexity enforced in shared core + UI.
- RLS present on user data tables.

### 7.2 Confirmed gaps / risks

| Issue                                      | Severity     | Detail                                                                                                                                                                                                                                                 |
| ------------------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No admin/moderation pathway                | High         | Reports: `reports_select_own` only; no staff UI/Edge Function.                                                                                                                                                                                         |
| Owners can set moderation/status fields    | Mitigated (code) | Migration adds BEFORE UPDATE triggers blocking client `moderation_status` changes unless `service_role`. **Needs Verification** after `db push`. |
| Pending places publicly listed             | Mitigated (code) | Select policies + `places_in_viewport` require `moderation_status = 'approved'` for non-owners. **Needs Verification** after apply. |
| Weak `media_insert_own`                    | Mitigated (code) | Insert requires ownership of referenced place/post (or own user media). **Needs Verification** after apply. |
| `owner_type = 'user'` media world-readable | Medium       | `media_select_publicish` treats user-owned media as publicly selectable.                                                                                                                                                                               |
| Likes lack target integrity                | Medium       | Polymorphic `target_id` has **no FK** and no visibility check on insert.                                                                                                                                                                               |
| `followers` visibility without follows     | Medium       | Enum value exists; RLS effectively author-only for non-public published posts.                                                                                                                                                                         |
| Client-supplied Cloudinary `folder`        | Mitigated    | Sign route forces folder under `hiddengems/{uid}/...` via `constrainCloudinaryFolder` (unit-tested). |
| Unsigned preset still in `.env.example`    | Mitigated    | Removed from `.env.example`; signed upload keys documented as server-only. |
| Partial write failure                      | Mitigated (DB) | `create_place_bundle` atomic for DB rows; Cloudinary orphans still possible if RPC fails after upload. |
| `bootstrap.sql` vs migrations              | High (ops)   | Bootstrap without social migrations yields broken likes/saves/comments at runtime.                                                                                                                                                                     |
| Account pages / deletion                   | Medium       | No account deletion, export, or privacy controls; no profile DELETE RLS path.                                                                                                                                                                          |
| Rate limiting                              | High (abuse) | No app-level rate limits on sign, upload sign, or writes.                                                                                                                                                                                              |
| Client-only account auth gate              | Medium       | Middleware refreshes cookies only; `(account)` relies on client redirect.                                                                                                                                                                              |
| Mobile unauthenticated surface             | Low–Medium   | Map only today; future feature ports must not skip auth/RLS patterns.                                                                                                                                                                                  |

### 7.3 Potential risks needing verification

- OAuth provider misconfiguration / open redirects (mitigated by `safeRedirectPath`, still env-dependent).
- Whether production disables any unsigned Cloudinary preset.
- Whether RLS policies allow reading another user’s draft via slug guessing (**Needs Verification** against `places_select_published` and detail fetch filters).
- Email template OTP security (templates under `docs/emails/` if present for operators).

### 7.4 Not implemented security features

- Admin RBAC, audit log, CAPTCHA, device session management UI, field-level encryption, automated malware scanning for uploads.

---

## 8. Media and External Services

### 8.1 Cloudinary

- **Upload (web):** assert file → `POST /api/cloudinary/sign` → direct upload to Cloudinary → persist `media` row with `cloudinary_public_id` + URL.
- **Package:** `packages/api/src/cloudinary/upload.ts` delivery/thumbnail helpers; warns against unrestricted unsigned uploads.
- **Unsupported in practice:** video upload pipeline (DB allows `media_kind = video`; sign accepts `resourceType: video` but web upload helper is image-oriented).
- **Cleanup:** no deletion webhook or orphan cleanup job found.

### 8.2 Mapbox

- Web GL JS map, search, static map URLs for detail.
- Shared style config: `packages/api/src/mapbox/provider.ts`.
- Mobile native SDK when available.

### 8.3 Supabase

- Auth + DB only from this repo’s app code; no custom Edge Functions deployed in-repo.

---

## 9. Testing and CI/CD

### 9.1 Automated tests (package-level Vitest)

| File                                       | Covers                 |
| ------------------------------------------ | ---------------------- |
| `packages/core/src/password.test.ts`       | Password rules         |
| `packages/core/src/geo.test.ts`            | Geo helpers            |
| `packages/schemas/src/place.test.ts`       | Place schema           |
| `packages/api/src/mapbox/provider.test.ts` | Mapbox provider config |
| `packages/i18n/src/resources.test.ts`      | i18n resources         |
| `packages/design-tokens/src/index.test.ts` | Token exports          |

**Not found:** web component tests, Playwright/Cypress E2E, mobile tests, RLS/pgTAP tests, upload integration tests.

### 9.2 CI

`.github/workflows/ci.yml` on `main` PRs/pushes: `pnpm install`, build packages, typecheck, lint, test, `pnpm build:web` with placeholder public env vars.

### 9.3 Deploy config

- README targets: Vercel (web), EAS (mobile).
- `apps/mobile/eas.json` present.
- No IaC for Supabase beyond CLI scripts in root `package.json` (`db:link`, `db:push`).

---

## 10. Known Issues and Technical Debt

1. **Account stubs vs social schema** — Severity: **High** — Affected: saved/collections/contributions UX — Files: `apps/web/app/(account)/*` — DB ready; UI not wired — Users cannot manage saves/collections outside place dialogs — **Resolution:** build list pages on `place-detail`/`places` query helpers.
2. **Mobile product gap** — Severity: **High** — Mobile map foundation only — Blocks cross-platform MVP — **Resolution:** share data layer patterns from web libs or extract to packages; add auth.
3. **No moderation operations** — Severity: **High** — `reports` + moderation enums unused operationally — Toxic content stays visible when pending — **Resolution:** staff role + policies + admin UI or Supabase dashboard SOP.
4. **Cloudinary orphans after failed create** — Severity: **Medium** — Upload-then-RPC; failed RPC leaves assets — **Resolution:** cleanup job / delete API using `orphan_media=` hints.
5. **Phase 0 migration not applied remotely** — Severity: **High (ops)** — `supabase link` missing in this environment — **Resolution:** `pnpm db:link` then `supabase db push --remote --yes`.
6. **Font/token drift web vs mobile** — Severity: **Low** — Web JetBrains Mono; mobile Manrope — Brand inconsistency — **Resolution:** align mobile fonts with `design-tokens` / `DESIGN.MD` (mobile deferred).
7. **Duplicate RPC unverified live** — Severity: **Low–Medium** — Code wired; needs DB apply + create-flow test.
8. **Followers visibility dead enum** — Severity: **Low** — Confuses future RLS — **Resolution:** remove value or implement follows.
9. **Empty docs security/auth guides** — Severity: **Medium** (process) — `SECURITY.md` / `AUTH_SETUP.MD` missing at inspection — Onboarding risk — **Resolution:** restore operator docs.
10. **i18n dist coupling** — Severity: **Low** — Locale JSON edits need package build — Mitigated by turbo `dev` `^build` — Still easy to forget in isolation.

---

## 11. Missing Implementations and Development Roadmap

### P0 — Critical

| Task                                                   | Why                                                        | Depends on                    | Extend                                              | Surface                        | Done when                                                                                         |
| ------------------------------------------------------ | ---------------------------------------------------------- | ----------------------------- | --------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------- |
| Wire Saved / Collections / Contributions account pages | Schema + dialogs exist; users have nowhere to manage lists | Auth, `place-detail` helpers  | `apps/web/app/(account)/*`, `lib/place-detail.ts`   | Web                            | Pages list real data with empty/error states                                                      |
| Moderation minimum viable path                         | Reports otherwise useless; pending content public          | RLS staff role or service SOP | `reports`, places/posts moderation columns          | Backend (+ optional Web admin) | Staff can list open reports and hide content                                                      |
| Harden Cloudinary signing                              | Folder injection / unsigned preset confusion               | Sign route                    | `api/cloudinary/sign`, `.env.example`               | Web                            | **Done in code** — folder forced; unsigned preset removed from example |
| Freeze moderation columns in RLS                       | Owners must not self-approve content                       | Current update policies       | `20260329000001_…` triggers                         | Backend                        | **Done in migration** — apply + verify |
| Tighten `media_insert_own`                             | Prevent attaching media to arbitrary owners                | Media RLS                     | `20260329000001_…`                                  | Backend                        | **Done in migration** — apply + verify |
| Align bootstrap with social migrations                 | Local/bootstrap drift breaks social features               | Social migration              | `supabase/bootstrap.sql`                            | Backend                        | Bootstrap includes likes/saves/collections/comments + comment report target                       |
| Verify place create under RLS on fresh project         | Profile/grant edge cases historically fragile              | Migrations applied            | `createPlaceFromDraft`, grants migration            | Web/Backend                    | Automated or scripted create succeeds for new user                                                |

### P1 — Core Product

| Task                           | Why                                   | Depends on                      | Extend                      | Surface     | Done when                                    |
| ------------------------------ | ------------------------------------- | ------------------------------- | --------------------------- | ----------- | -------------------------------------------- |
| Profile edit                   | Username/display/avatar/bio           | profiles RLS update             | account profile page        | Web         | User can update and see changes              |
| Place edit/delete by owner     | Ownership policies exist unused in UI | Auth                            | place detail                | Web         | Owner can edit core fields; `updated_by` set |
| Server-side near-duplicate RPC | Better data quality                   | PostGIS                         | `find_nearby_places` + web  | Backend/Web | **Done in code** — apply migration + verify  |
| Mobile auth + place browse     | Deferred (web-first)                  | —                               | `apps/mobile`               | Mobile      | Out of scope for current Web MVP             |
| Transactional create RPC       | Integrity                             | Design careful grants           | `create_place_bundle`       | Backend/Web | **Done in code** — apply migration + verify  |

### P2 — Community & Intelligence

| Task                                            | Why               | Depends on       | Extend                          | Surface     | Done when                               |
| ----------------------------------------------- | ----------------- | ---------------- | ------------------------------- | ----------- | --------------------------------------- |
| Follows + feed or remove `followers` visibility | Schema honesty    | —                | migrations + UI or enum cleanup | Backend/Web | Either works end-to-end or enum removed |
| Notifications                                   | Retention         | follows/comments | new tables + delivery           | All         | User receives in-app events             |
| Public profiles                                 | Social discovery  | profiles         | `/u/[username]`                 | Web         | Public page of contributions            |
| Recommendations                                 | Discovery quality | engagement data  | ranking service or SQL          | Backend/Web | Non-trivial ranking beyond newest       |

### P3 — Scale & Growth

| Task                             | Why                                  | Depends on                 | Extend            | Surface     | Done when                      |
| -------------------------------- | ------------------------------------ | -------------------------- | ----------------- | ----------- | ------------------------------ |
| Search index (typesense/pg_trgm) | Mapbox search ≠ place catalog search | places corpus              | new service or DB | Backend/Web | Query places by text at scale  |
| Media cleanup jobs               | Orphans cost money                   | Cloudinary webhooks        | Edge Function     | Backend     | Deleted DB rows remove assets  |
| Observability                    | Operate MVP                          | —                          | logging/APM       | All         | Errors visible in staging      |
| E2E tests                        | Regressions                          | stable env                 | Playwright        | Web         | Critical flows green in CI     |
| Rate limiting                    | Abuse                                | edge middleware / Supabase | web API + auth    | Web/Backend | Limits documented and enforced |

---

## 12. Architecture Gaps and Future Technical Decisions

| Topic                 | Current                           | Future consideration                                                                                     |
| --------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| API surface           | Direct Supabase from clients      | Optional BFF for complex writes, signing, rate limits — only if RLS-alone becomes insufficient           |
| Search                | Mapbox geocoding + client filters | Dedicated place search index when catalog grows                                                          |
| Async jobs            | None                              | Edge Functions or queue for moderation, media, emails                                                    |
| Notifications         | None                              | Push (mobile) + in-app; needs event model                                                                |
| Caching               | Browser/Mapbox only               | CDN + short TTL for viewport tiles/RPC if hot                                                            |
| Map scale             | `places_in_viewport` limit 200    | Tile-based or denser clustering strategy; avoid unbounded selects                                        |
| Python/FastAPI        | Absent                            | Only introduce for ML ranking/media if product requires — not needed for current CRUD                    |
| Analytics             | Absent                            | Privacy-first product analytics after MVP stability                                                      |
| Mobile/web contracts  | Shared types; divergent libs      | Extract `createPlace` / viewport fetch into `@hiddengems/api` or new package before mobile feature build |
| Connection management | Supabase hosted                   | Monitor auth+DB quotas; no custom pool in-repo                                                           |

Do not invent microservices for current scope; keep Supabase + thin Next route(s) until P0/P1 pressure demands more.

---

## 13. Implementation Reference and File Index

### Web — product flows

| Path                                               | Responsibility                                   |
| -------------------------------------------------- | ------------------------------------------------ |
| `apps/web/app/page.tsx`                            | Homepage → DiscoveryShell                        |
| `apps/web/components/discovery/DiscoveryShell.tsx` | Map discovery orchestration, create, auth return |
| `apps/web/components/maps/DiscoveryMap.tsx`        | Mapbox map, clusters, selection                  |
| `apps/web/components/maps/DiscoveryToolbar.tsx`    | Categories/filters chips                         |
| `apps/web/components/maps/QuickAddPanel.tsx`       | Place create form                                |
| `apps/web/components/maps/PlacePreviewCard.tsx`    | Map popup preview                                |
| `apps/web/components/maps/MapSpotCard.tsx`         | Empty-spot CTA                                   |
| `apps/web/components/place/PlaceDetailView.tsx`    | Place detail UX                                  |
| `apps/web/components/place/PlaceCard.tsx`          | Reusable place card                              |
| `apps/web/lib/places.ts`                           | Viewport fetch, create, duplicates, previews     |
| `apps/web/lib/place-detail.ts`                     | Detail fetch + social mutations                  |
| `apps/web/lib/cloudinary-upload.ts`                | Browser upload helper                            |
| `apps/web/lib/map-interactions.ts`                 | Geolocate, hover, hit layers                     |
| `apps/web/lib/map-category-markers.ts`             | Category marker icons                            |
| `apps/web/components/providers/AuthProvider.tsx`   | Session and auth API                             |
| `apps/web/app/api/cloudinary/sign/route.ts`        | Signed uploads                                   |
| `apps/web/app/auth/callback/route.ts`              | OAuth/code exchange                              |
| `apps/web/components/ui/icon-label.ts`             | Shared icon+label flex layout                    |
| `apps/web/lib/fonts.ts`                            | JetBrains Mono + Tiny5                           |

### Mobile

| Path                                        | Responsibility           |
| ------------------------------------------- | ------------------------ |
| `apps/mobile/app/_layout.tsx`               | Root providers/fonts     |
| `apps/mobile/app/index.tsx`                 | Home chrome              |
| `apps/mobile/components/maps/MapCanvas.tsx` | Native Mapbox foundation |

### Packages / backend

| Path                               | Responsibility         |
| ---------------------------------- | ---------------------- |
| `packages/api/src/mapbox/*`        | Map styles + search    |
| `packages/api/src/cloudinary/*`    | Delivery URL helpers   |
| `packages/categories/src/index.ts` | Category catalog       |
| `packages/core/src/password.ts`    | Password policy        |
| `packages/i18n/src/locales/*`      | Translations           |
| `packages/design-tokens/src/*`     | Design system tokens   |
| `supabase/migrations/*`            | Schema + RLS evolution |
| `supabase/seed.sql`                | Seed data              |
| `.github/workflows/ci.yml`         | CI pipeline            |

---

## Document maintenance

Update this file when:

- A feature moves status (e.g. account Saved page becomes Implemented).
- Migrations add tables/policies.
- Mobile gains real product flows.
- Security posture changes (admin roles, rate limits).

Prefer evidence (paths + behavior) over aspirations. When unsure of runtime behavior, keep **Needs Verification** rather than upgrading status.
